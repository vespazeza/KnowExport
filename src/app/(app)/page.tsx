import { getServerSession } from 'next-auth'
import { connection } from 'next/server'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { searchItems } from '@/lib/items'
import LibraryView from '@/components/LibraryView'

// Live dashboard data behind an already-dynamic auth layout — not a
// candidate for a static prerendered shell, so opt out the same way the
// (app) layout does instead of wrapping every query in Suspense.
export const instant = false

export default async function LibraryPage() {
  await connection()
  const session = await getServerSession(authOptions)
  const [topicsRaw, counts, pendingReview, pendingAnalysis, latestMedia, initial] = await Promise.all([
    prisma.topic.findMany({ select: { id: true, name: true }, orderBy: { name: 'asc' } }),
    prisma.item.groupBy({ by: ['topicId'], _count: { _all: true } }),
    prisma.item.findFirst({ where: { status: 'PENDING_REVIEW' }, orderBy: { createdAt: 'desc' } }),
    prisma.item.findFirst({ where: { status: 'PENDING_ANALYSIS' }, orderBy: { createdAt: 'desc' } }),
    prisma.media.findFirst({ orderBy: { publishedAt: 'desc' }, include: { item: true } }),
    searchItems({}),
  ])

  const countByTopic = new Map(counts.map((c) => [c.topicId, c._count._all]))
  const topics = topicsRaw.map((t) => ({ ...t, count: countByTopic.get(t.id) ?? 0 }))

  return (
    <LibraryView
      topics={topics}
      initialRows={initial.rows}
      initialTotal={initial.total}
      pendingReview={pendingReview ? { id: pendingReview.id, title: pendingReview.title } : null}
      pendingAnalysis={pendingAnalysis ? { id: pendingAnalysis.id, title: pendingAnalysis.title } : null}
      latestMedia={latestMedia ? { itemId: latestMedia.itemId, title: latestMedia.item.title } : null}
      canManage={session?.user?.role === 'ADMIN'}
    />
  )
}
