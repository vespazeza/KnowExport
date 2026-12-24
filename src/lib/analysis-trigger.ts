import { prisma } from '@/lib/prisma'
import { analyzeItem } from '@/lib/ai/analyze'

export async function startAnalysis(itemId: string): Promise<void> {
  const claimed = await prisma.item.updateMany({
    where: { id: itemId, status: { in: ['PENDING_ANALYSIS', 'ANALYSIS_FAILED'] } },
    data: { status: 'ANALYZING', analysisError: null },
  })
  if (claimed.count === 0) return

  await analyzeItem(itemId)
}

export const retryAnalysis = startAnalysis
