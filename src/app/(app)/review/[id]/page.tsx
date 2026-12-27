import { notFound } from 'next/navigation'
import { connection } from 'next/server'
import { prisma } from '@/lib/prisma'
import AnalyzingState from '@/components/AnalyzingState'
import ReviewView from '@/components/ReviewView'

// Live DB read behind the already-dynamic auth layout — opt out of the
// static-shell attempt the same way src/app/(app)/add/page.tsx does.
export const instant = false

export default async function ReviewItemPage({ params }: { params: Promise<{ id: string }> }) {
  await connection()
  const { id } = await params

  const item = await prisma.item.findUnique({
    where: { id },
    include: {
      summaries: { orderBy: { createdAt: 'desc' }, take: 1, include: { points: true } },
      files: true,
    },
  })

  if (!item) notFound()

  if (item.status === 'PENDING_ANALYSIS' || item.status === 'ANALYZING') {
    return <AnalyzingState itemId={item.id} />
  }

  if (item.status === 'ANALYSIS_FAILED') {
    return <AnalyzingState itemId={item.id} isFailed analysisError={item.analysisError} />
  }

  const summary = item.summaries[0]
  const fileAsset = item.files[0]

  const [topics, suggestedTopic] = await Promise.all([
    prisma.topic.findMany({ where: { active: true }, select: { id: true, name: true }, orderBy: { name: 'asc' } }),
    item.suggestedTopicId
      ? prisma.topic.findUnique({ where: { id: item.suggestedTopicId }, select: { id: true, name: true } })
      : null,
  ])

  return (
    <ReviewView
      item={{
        id: item.id,
        regNo: item.regNo,
        title: item.title,
        status: item.status === 'REVIEWED' ? 'REVIEWED' : 'PENDING_REVIEW',
        analysisError: item.analysisError,
      }}
      extractedText={fileAsset?.extractedText ?? ''}
      topics={topics}
      currentTopicId={item.topicId}
      suggestedTopic={suggestedTopic}
      summary={{ id: summary?.id ?? '', shortText: summary?.shortText ?? '', notFound: summary?.notFound ?? [] }}
      points={(summary?.points ?? []).map((p) => ({
        id: p.id,
        heading: p.heading,
        text: p.text,
        clauseRef: p.clauseRef,
        sourceQuote: p.sourceQuote,
        verifiedAt: p.verifiedAt,
      }))}
    />
  )
}
