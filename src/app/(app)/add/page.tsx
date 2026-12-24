import { connection } from 'next/server'
import { prisma } from '@/lib/prisma'
import AddForm from '@/components/AddForm'

// Topic list is a live DB read behind the already-dynamic auth layout —
// opt out of the static-shell attempt the same way the (app) layout does.
export const instant = false

export default async function AddPage() {
  // Same fix as the (app) layout: without an explicit await connection()
  // here, Cache Components tries to prerender this page's own Prisma call
  // as part of building the route's static shell, and flags the dynamic
  // value that call touches internally (timestamps/ids) as "unstable" —
  // the parent layout's connection() does not cover this page's own IO.
  await connection()
  const topics = await prisma.topic.findMany({
    where: { active: true },
    select: { id: true, name: true },
    orderBy: { name: 'asc' },
  })
  return <AddForm topics={topics} />
}
