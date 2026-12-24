import { describe, expect, test, beforeEach } from 'vitest'
import { prisma } from '@/lib/prisma'
import { runSeed } from '../../prisma/seed'
import { resetDb } from '../helpers/reset-db'
import AddPage from '@/app/(app)/add/page'

beforeEach(async () => {
  await resetDb(prisma)
  await runSeed(prisma)
})

describe('AddPage', () => {
  test('only offers active topics', async () => {
    const inactive = await prisma.topic.create({ data: { name: 'ปิดอยู่', active: false } })

    const element = await AddPage()
    const topicIds = (element.props as { topics: { id: string }[] }).topics.map((t) => t.id)

    expect(topicIds).not.toContain(inactive.id)
  })
})
