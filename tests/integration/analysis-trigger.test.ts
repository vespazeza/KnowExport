import { beforeEach, describe, expect, test, vi } from 'vitest'
import { prisma } from '@/lib/prisma'
import { runSeed } from '../../prisma/seed'
import { resetDb } from '../helpers/reset-db'
import { createFileItem } from '@/lib/items'
import { startAnalysis, retryAnalysis } from '@/lib/analysis-trigger'

const { analyzeItemMock } = vi.hoisted(() => ({ analyzeItemMock: vi.fn() }))
vi.mock('@/lib/ai/analyze', () => ({ analyzeItem: analyzeItemMock }))

beforeEach(async () => {
  await resetDb(prisma)
  await runSeed(prisma)
  analyzeItemMock.mockReset()
  analyzeItemMock.mockImplementation(async (id: string) => {
    await prisma.item.update({ where: { id }, data: { status: 'PENDING_REVIEW' } })
  })
})

async function makePendingAnalysisItem() {
  const topic = await prisma.topic.findFirstOrThrow()
  const user = await prisma.user.findFirstOrThrow()
  return createFileItem({
    title: 't',
    topicId: topic.id,
    createdById: user.id,
    file: { buffer: Buffer.from('x'), filename: 'f.docx', itemType: 'WORD', mime: 'application/vnd' },
  })
}

describe('startAnalysis', () => {
  test('moves a PENDING_ANALYSIS item through ANALYZING and calls analyzeItem exactly once', async () => {
    const item = await makePendingAnalysisItem()
    await startAnalysis(item.id)
    expect(analyzeItemMock).toHaveBeenCalledTimes(1)
  })

  test('does nothing for an item that is not PENDING_ANALYSIS or ANALYSIS_FAILED', async () => {
    const item = await makePendingAnalysisItem()
    await prisma.item.update({ where: { id: item.id }, data: { status: 'PENDING_REVIEW' } })
    await startAnalysis(item.id)
    expect(analyzeItemMock).not.toHaveBeenCalled()
  })

  test('two concurrent calls on the same item only trigger one real analysis', async () => {
    const item = await makePendingAnalysisItem()
    await Promise.all([startAnalysis(item.id), startAnalysis(item.id)])
    expect(analyzeItemMock).toHaveBeenCalledTimes(1)
  })
})

describe('retryAnalysis', () => {
  test('re-triggers analysis only from ANALYSIS_FAILED', async () => {
    const item = await makePendingAnalysisItem()
    await prisma.item.update({ where: { id: item.id }, data: { status: 'ANALYSIS_FAILED', analysisError: 'เดิม' } })
    await retryAnalysis(item.id)
    expect(analyzeItemMock).toHaveBeenCalledTimes(1)
  })
})
