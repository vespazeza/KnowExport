import { prisma } from '@/lib/prisma'
import AddForm from '@/components/AddForm'

export default async function AddPage() {
  const topics = await prisma.topic.findMany({ select: { id: true, name: true }, orderBy: { name: 'asc' } })
  return <AddForm topics={topics} />
}
