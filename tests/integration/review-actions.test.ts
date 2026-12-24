import { beforeEach, describe, expect, test, vi } from 'vitest'
import { getServerSession } from 'next-auth'
import { prisma } from '@/lib/prisma'
import { runSeed } from '../../prisma/seed'
import { resetDb } from '../helpers/reset-db'
import { createLinkItem } from '@/lib/items'
import { togglePointVerified } from '@/app/(app)/review/[id]/actions'

vi.mock('next-auth', () => ({ getServerSession: vi.fn() }))
vi.mock('@/lib/auth', () => ({ authOptions: {} }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))

beforeEach(async () => {
  await resetDb(prisma)
  await runSeed(prisma)
})

async function makeReviewedItemWithOnePoint(status: 'PENDING_REVIEW' | 'PUBLISHED' = 'PENDING_REVIEW') {
  const topic = await prisma.topic.findFirstOrThrow()
  const admin = await prisma.user.findFirstOrThrow()
  const item = await createLinkItem({ title: 't', topicId: topic.id, createdById: admin.id, url: 'https://example.com/review-actions' })
  await prisma.item.update({ where: { id: item.id }, data: { status } })
  const summary = await prisma.summary.create({
    data: { itemId: item.id, shortText: 's', notFound: [], model: 'fake' },
  })
  const point = await prisma.summaryPoint.create({
    data: { summaryId: summary.id, heading: 'h', text: 't', clauseRef: 'ข้อ 1', sourceQuote: 'q' },
  })
  return { item, summary, point, admin }
}

describe('togglePointVerified', () => {
  test('rejects a STAFF session — only a reviewer (or admin) may verify', async () => {
    const { point, admin } = await makeReviewedItemWithOnePoint()
    vi.mocked(getServerSession).mockResolvedValue({ user: { id: admin.id, role: 'STAFF' } } as any)

    await expect(togglePointVerified(point.id, true)).rejects.toThrow(/สิทธิ/)

    const unchanged = await prisma.summaryPoint.findUniqueOrThrow({ where: { id: point.id } })
    expect(unchanged.verifiedAt).toBeNull()
  })

  test('a REVIEWER can verify, and it writes an audit entry', async () => {
    const { item, point, admin } = await makeReviewedItemWithOnePoint()
    vi.mocked(getServerSession).mockResolvedValue({ user: { id: admin.id, role: 'REVIEWER' } } as any)

    await togglePointVerified(point.id, true)

    const updated = await prisma.summaryPoint.findUniqueOrThrow({ where: { id: point.id } })
    expect(updated.verifiedAt).not.toBeNull()
    expect(updated.verifiedById).toBe(admin.id)

    const entries = await prisma.auditLog.findMany({ where: { itemId: item.id } })
    expect(entries.some((e) => e.action.includes('ยืนยัน'))).toBe(true)
  })

  test('never overwrites a PUBLISHED item back to PENDING_REVIEW/REVIEWED', async () => {
    const { item, point, admin } = await makeReviewedItemWithOnePoint('PUBLISHED')
    vi.mocked(getServerSession).mockResolvedValue({ user: { id: admin.id, role: 'ADMIN' } } as any)

    await togglePointVerified(point.id, true)

    const unchanged = await prisma.item.findUniqueOrThrow({ where: { id: item.id } })
    expect(unchanged.status).toBe('PUBLISHED')
  })
})
