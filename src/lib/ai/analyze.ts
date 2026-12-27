import { prisma } from '@/lib/prisma'
import { getStorage } from '@/lib/storage'
import { getAIClient } from '@/lib/ai'
import { buildPrompt } from '@/lib/ai/prompt'
import { parseAnalysisResponse } from '@/lib/ai/schema'
import { extractWordText } from '@/lib/text-extraction/word'
import { extractExcelText } from '@/lib/text-extraction/excel'
import { recordAudit } from '@/lib/audit'
import type { AIAnalysisInput } from '@/lib/ai/types'

async function auditSafely(...args: Parameters<typeof recordAudit>): Promise<void> {
  try {
    await recordAudit(...args)
  } catch (error) {
    console.error('audit log write failed:', error)
  }
}

const NEEDS_REVIEW_PREFIX = '⚠ ต้องตรวจเป็นพิเศษ: '

export async function analyzeItem(itemId: string): Promise<void> {
  const item = await prisma.item.findUniqueOrThrow({ where: { id: itemId }, include: { files: true } })
  const fileAsset = item.files[0]
  if (!fileAsset || item.type === 'LINK') {
    throw new Error(`analyzeItem: item ${itemId} is not a file item`)
  }
  const itemType = item.type as 'PDF' | 'WORD' | 'EXCEL'

  try {
    const activeTopics = await prisma.topic.findMany({ where: { active: true }, select: { id: true, name: true } })
    const input = await buildAnalysisInput(itemType, fileAsset.storageKey)
    const raw = await getAIClient().analyze(input, buildPrompt(itemType, activeTopics.map((t) => t.name)))
    const parsed = parseAnalysisResponse(raw)
    // Resolve by exact name match against the same active list the prompt
    // offered — anything else (a hallucinated name, a since-renamed topic)
    // is dropped rather than guessed at.
    const suggestedTopicId = activeTopics.find((t) => t.name === parsed.suggested_topic)?.id ?? null

    // The document's own text, for verification and for storage as "the
    // original" — never the model's own full_text claim, which it could
    // paraphrase consistently with a paraphrased source_quote. Only a PDF
    // has no local text (Claude reads the file directly), so it's the one
    // case where the model's transcription is genuinely the only text we
    // have.
    const verificationText = input.kind === 'text' ? input.text : parsed.full_text

    await prisma.$transaction(async (tx) => {
      await tx.fileAsset.update({ where: { id: fileAsset.id }, data: { extractedText: verificationText } })

      const summary = await tx.summary.create({
        data: {
          itemId: item.id,
          shortText: parsed.short_text,
          notFound: parsed.not_found,
          model: process.env.AI_DRIVER === 'anthropic' ? (process.env.ANTHROPIC_MODEL ?? 'anthropic') : 'fake',
        },
      })

      for (const point of parsed.points) {
        const verified = verificationText.includes(point.source_quote)
        await tx.summaryPoint.create({
          data: {
            summaryId: summary.id,
            heading: point.heading,
            text: point.text,
            clauseRef: verified ? point.clause_ref : `${NEEDS_REVIEW_PREFIX}${point.clause_ref}`,
            sourceQuote: point.source_quote,
          },
        })
      }

      await tx.item.update({
        where: { id: item.id },
        data: { status: 'PENDING_REVIEW', analysisError: null, suggestedTopicId },
      })
    })

    await auditSafely({ userId: item.createdById, action: 'วิเคราะห์เอกสารด้วย AI', itemId: item.id })
  } catch (err) {
    // Never log raw/parsed/extracted text — only the item id and error message.
    console.error(`analyzeItem failed for item ${itemId}:`, err instanceof Error ? err.message : err)
    await prisma.item.update({
      where: { id: itemId },
      data: {
        status: 'ANALYSIS_FAILED',
        analysisError: err instanceof Error ? err.message : 'เกิดข้อผิดพลาดที่ไม่ทราบสาเหตุ',
      },
    })
    await auditSafely({ userId: item.createdById, action: 'วิเคราะห์เอกสารด้วย AI ไม่สำเร็จ', itemId: item.id })
  }
}

async function buildAnalysisInput(itemType: 'PDF' | 'WORD' | 'EXCEL', storageKey: string): Promise<AIAnalysisInput> {
  const buffer = await getStorage().getObject(storageKey)

  if (itemType === 'PDF') return { kind: 'pdf', buffer }
  if (itemType === 'WORD') return { kind: 'text', text: await extractWordText(buffer) }
  return { kind: 'text', text: await extractExcelText(buffer) }
}
