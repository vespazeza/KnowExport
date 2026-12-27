import { beforeEach, describe, expect, test, vi } from 'vitest'
import { prisma } from '@/lib/prisma'
import { runSeed } from '../../prisma/seed'
import { resetDb } from '../helpers/reset-db'
import { createFileItem } from '@/lib/items'
import { FakeAIClient } from '@/lib/ai/fake-client'
// @ts-expect-error -- .mjs helper, no type declarations
import { buildMinimalDocx } from '../helpers/zip-fixture.mjs'

const { analyzeMock } = vi.hoisted(() => ({ analyzeMock: vi.fn() }))
vi.mock('@/lib/ai', () => ({ getAIClient: () => ({ analyze: analyzeMock }) }))

const { analyzeItem } = await import('@/lib/ai/analyze')

const DOCUMENT_TEXT =
  'ประกาศฉบับนี้กำหนดให้ผู้ส่งออกสินค้าเกษตรต้องขึ้นทะเบียนก่อนยื่นขอใบอนุญาตทุกครั้ง และต้องชำระค่าธรรมเนียมภายในกำหนดเวลา'
const WORD_FIXTURE: Buffer = buildMinimalDocx(DOCUMENT_TEXT)
const WORD_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

beforeEach(async () => {
  await resetDb(prisma)
  await runSeed(prisma)
  analyzeMock.mockReset()
})

async function makeWordItem() {
  const topic = await prisma.topic.findFirstOrThrow()
  const user = await prisma.user.findFirstOrThrow()
  return createFileItem({
    title: 't',
    topicId: topic.id,
    createdById: user.id,
    file: { buffer: WORD_FIXTURE, filename: 'f.docx', itemType: 'WORD', mime: WORD_MIME },
  })
}

describe('analyzeItem', () => {
  test('a Word file reaches PENDING_REVIEW with a verified point and stored extracted text', async () => {
    analyzeMock.mockImplementation((input: Parameters<FakeAIClient['analyze']>[0], prompt: string) =>
      new FakeAIClient().analyze(input, prompt)
    )

    const item = await makeWordItem()
    await analyzeItem(item.id)

    const updated = await prisma.item.findUniqueOrThrow({
      where: { id: item.id },
      include: { summaries: { include: { points: true } }, files: true },
    })
    expect(updated.status).toBe('PENDING_REVIEW')
    expect(updated.files[0].extractedText).toBeTruthy()
    expect(updated.summaries[0].points[0].text).toBeTruthy()
  })

  test('flags a point whose source_quote cannot be found in the full text, without failing the whole analysis', async () => {
    analyzeMock.mockResolvedValue(
      JSON.stringify({
        short_text: 'สรุป',
        points: [
          {
            heading: 'จุดที่อ้างผิด',
            text: 'เนื้อหา',
            clause_ref: 'ข้อ 1',
            source_quote: 'ข้อความนี้ไม่มีอยู่จริงในเอกสารต้นฉบับแน่นอน',
          },
          {
            heading: 'จุดที่อ้างถูก',
            text: 'เนื้อหา',
            clause_ref: 'ข้อ 2',
            source_quote: DOCUMENT_TEXT.slice(0, 20),
          },
        ],
        not_found: [],
        full_text: DOCUMENT_TEXT,
      })
    )

    const item = await makeWordItem()
    await analyzeItem(item.id)

    const updated = await prisma.item.findUniqueOrThrow({
      where: { id: item.id },
      include: { summaries: { include: { points: true } } },
    })
    const points = updated.summaries[0].points
    const flagged = points.find((p) => p.heading === 'จุดที่อ้างผิด')
    const honest = points.find((p) => p.heading === 'จุดที่อ้างถูก')
    expect(flagged?.clauseRef).toMatch(/^⚠ ต้องตรวจเป็นพิเศษ: /)
    expect(honest?.clauseRef).toBe('ข้อ 2')
  })

  test('verifies source_quote against the real extracted text, not a full_text the model made up, and stores the real text', async () => {
    const fabricatedFullText = 'ข้อความที่โมเดลแต่งขึ้นเอง ไม่ตรงกับเอกสารจริงเลย'
    analyzeMock.mockResolvedValue(
      JSON.stringify({
        short_text: 'สรุป',
        points: [
          {
            heading: 'จุดที่อ้างจาก full_text ปลอม',
            text: 'เนื้อหา',
            clause_ref: 'ข้อ 1',
            // Present in the model's fabricated full_text but NOT in the
            // real document — a real verification must still flag this.
            source_quote: fabricatedFullText.slice(0, 15),
          },
        ],
        not_found: [],
        full_text: fabricatedFullText,
      })
    )

    const item = await makeWordItem()
    await analyzeItem(item.id)

    const updated = await prisma.item.findUniqueOrThrow({
      where: { id: item.id },
      include: { summaries: { include: { points: true } }, files: true },
    })
    // The stored "original" must be the real extracted text (mammoth
    // appends a trailing blank line to the body, hence the trim), never
    // the model's own full_text claim.
    expect(updated.files[0].extractedText?.trim()).toBe(DOCUMENT_TEXT)
    expect(updated.summaries[0].points[0].clauseRef).toMatch(/^⚠ ต้องตรวจเป็นพิเศษ: /)
  })

  test('records an audit entry for a completed analysis, distinct from the upload entry', async () => {
    analyzeMock.mockImplementation((input: Parameters<FakeAIClient['analyze']>[0], prompt: string) =>
      new FakeAIClient().analyze(input, prompt)
    )

    const item = await makeWordItem()
    const beforeCount = await prisma.auditLog.count({ where: { itemId: item.id } })

    await analyzeItem(item.id)

    const entries = await prisma.auditLog.findMany({ where: { itemId: item.id }, orderBy: { createdAt: 'desc' } })
    expect(entries.length).toBe(beforeCount + 1)
    expect(entries[0].action).toContain('วิเคราะห์')
  })

  test('sets ANALYSIS_FAILED with a readable reason when the AI client throws', async () => {
    analyzeMock.mockRejectedValue(new Error('network down'))

    const item = await makeWordItem()
    await analyzeItem(item.id)

    const updated = await prisma.item.findUniqueOrThrow({ where: { id: item.id } })
    expect(updated.status).toBe('ANALYSIS_FAILED')
    expect(updated.analysisError).toBeTruthy()
  })

  test('sets ANALYSIS_FAILED, not a thrown error, when the AI response is malformed JSON', async () => {
    analyzeMock.mockResolvedValue('not json')

    const item = await makeWordItem()
    await expect(analyzeItem(item.id)).resolves.toBeUndefined()
    expect((await prisma.item.findUniqueOrThrow({ where: { id: item.id } })).status).toBe('ANALYSIS_FAILED')
  })

  test('resolves suggested_topic to the matching active topic\'s id', async () => {
    const topic = await prisma.topic.findFirstOrThrow({ where: { active: true } })
    analyzeMock.mockResolvedValue(
      JSON.stringify({
        short_text: 'สรุป',
        points: [],
        not_found: [],
        full_text: DOCUMENT_TEXT,
        suggested_topic: topic.name,
      })
    )

    const item = await makeWordItem()
    await analyzeItem(item.id)

    expect((await prisma.item.findUniqueOrThrow({ where: { id: item.id } })).suggestedTopicId).toBe(topic.id)
  })

  test('leaves suggestedTopicId null when the AI names a topic that does not exist', async () => {
    analyzeMock.mockResolvedValue(
      JSON.stringify({
        short_text: 'สรุป',
        points: [],
        not_found: [],
        full_text: DOCUMENT_TEXT,
        suggested_topic: 'ประเภทที่ไม่มีอยู่จริงที่โมเดลแต่งขึ้นเอง',
      })
    )

    const item = await makeWordItem()
    await analyzeItem(item.id)

    expect((await prisma.item.findUniqueOrThrow({ where: { id: item.id } })).suggestedTopicId).toBeNull()
  })
})
