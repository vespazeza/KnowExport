import { getServerSession } from 'next-auth'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import SettingsTopics from '@/components/SettingsTopics'

export const instant = false

export default async function SettingsPage() {
  await connection()
  const session = await getServerSession(authOptions)
  if (session?.user?.role !== 'ADMIN') {
    redirect('/')
  }

  const [topicsRaw, counts] = await Promise.all([
    prisma.topic.findMany({ orderBy: { name: 'asc' } }),
    prisma.item.groupBy({ by: ['topicId'], _count: { _all: true } }),
  ])
  const countByTopic = new Map(counts.map((c) => [c.topicId, c._count._all]))
  const topics = topicsRaw.map((t) => ({
    id: t.id,
    name: t.name,
    description: t.description,
    active: t.active,
    count: countByTopic.get(t.id) ?? 0,
  }))

  return <SettingsTopics topics={topics} />
}
