'use server'

import { getServerSession } from 'next-auth'
import { revalidatePath } from 'next/cache'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { startAnalysis, retryAnalysis } from '@/lib/analysis-trigger'

export { startAnalysis, retryAnalysis }

export async function updateSummary(summaryId: string, shortText: string): Promise<void> {
  await prisma.summary.update({ where: { id: summaryId }, data: { shortText } })
}

export async function togglePointVerified(pointId: string, verified: boolean): Promise<void> {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) throw new Error('ต้องเข้าสู่ระบบก่อน')

  const point = await prisma.summaryPoint.update({
    where: { id: pointId },
    data: verified ? { verifiedById: session.user.id, verifiedAt: new Date() } : { verifiedById: null, verifiedAt: null },
  })

  const allPoints = await prisma.summaryPoint.findMany({ where: { summaryId: point.summaryId } })
  const summary = await prisma.summary.findUniqueOrThrow({ where: { id: point.summaryId } })
  const allVerified = allPoints.length > 0 && allPoints.every((p) => p.verifiedAt !== null)

  await prisma.item.update({
    where: { id: summary.itemId },
    data: { status: allVerified ? 'REVIEWED' : 'PENDING_REVIEW' },
  })

  revalidatePath(`/review/${summary.itemId}`)
}
