'use server'

import { getServerSession } from 'next-auth'
import { revalidatePath } from 'next/cache'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { canAccess } from '@/lib/rbac'
import { recordAudit } from '@/lib/audit'
import { startAnalysis, retryAnalysis } from '@/lib/analysis-trigger'

export { startAnalysis, retryAnalysis }

async function auditSafely(...args: Parameters<typeof recordAudit>): Promise<void> {
  try {
    await recordAudit(...args)
  } catch (error) {
    console.error('audit log write failed:', error)
  }
}

export async function updateSummary(summaryId: string, shortText: string): Promise<void> {
  await prisma.summary.update({ where: { id: summaryId }, data: { shortText } })
}

export async function updateItemTopic(itemId: string, topicId: string): Promise<void> {
  await prisma.item.update({ where: { id: itemId }, data: { topicId } })
}

export async function togglePointVerified(pointId: string, verified: boolean): Promise<void> {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) throw new Error('ต้องเข้าสู่ระบบก่อน')
  // Spec splits this explicitly: STAFF may add/analyze/edit, only a
  // REVIEWER (or ADMIN) may confirm a point as verified.
  if (!canAccess(session.user.role, ['REVIEWER'])) throw new Error('ไม่มีสิทธิ์ยืนยันสาระสำคัญ')

  const point = await prisma.summaryPoint.update({
    where: { id: pointId },
    data: verified ? { verifiedById: session.user.id, verifiedAt: new Date() } : { verifiedById: null, verifiedAt: null },
  })

  const allPoints = await prisma.summaryPoint.findMany({ where: { summaryId: point.summaryId } })
  const summary = await prisma.summary.findUniqueOrThrow({ where: { id: point.summaryId } })
  const allVerified = allPoints.length > 0 && allPoints.every((p) => p.verifiedAt !== null)

  // Only move between the two statuses this action owns — an item opened
  // via a stale tab after being PUBLISHED (or LINK_SAVED) must not be
  // silently rewritten back to PENDING_REVIEW/REVIEWED by a leftover
  // checkbox click.
  await prisma.item.updateMany({
    where: { id: summary.itemId, status: { in: ['PENDING_REVIEW', 'REVIEWED'] } },
    data: { status: allVerified ? 'REVIEWED' : 'PENDING_REVIEW' },
  })

  await auditSafely({
    userId: session.user.id,
    action: verified ? 'ยืนยันสาระสำคัญ' : 'ยกเลิกการยืนยันสาระสำคัญ',
    itemId: summary.itemId,
    detail: { pointId },
  })

  revalidatePath(`/review/${summary.itemId}`)
}
