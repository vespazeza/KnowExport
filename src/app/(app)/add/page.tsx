import { prisma } from '@/lib/prisma'
import AddForm from '@/components/AddForm'

// Topic list is a live DB read behind the already-dynamic auth layout —
// opt out of the static-shell attempt the same way the (app) layout does.
export const instant = false

export default async function AddPage() {
  const topics = await prisma.topic.findMany({
    where: { active: true },
    select: { id: true, name: true },
    orderBy: { name: 'asc' },
  })
  return <AddForm topics={topics} />
}
