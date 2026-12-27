import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { afterAll, beforeEach, describe, expect, test } from 'vitest'
import { runSeed, TOPICS } from '../../prisma/seed'
import { resetDb } from '../helpers/reset-db'

const prisma = new PrismaClient({ adapter: new PrismaPg(process.env.DATABASE_URL!) })

beforeEach(async () => {
  await resetDb(prisma)
})

afterAll(async () => {
  await prisma.$disconnect()
})

describe('schema', () => {
  test('topics seed is idempotent and matches the TOPICS list', async () => {
    await runSeed(prisma)
    await runSeed(prisma)
    expect(await prisma.topic.count()).toBe(TOPICS.length)
  })

  test('reg_no is unique at the database level', async () => {
    await runSeed(prisma)
    const topic = await prisma.topic.findFirstOrThrow()
    const user = await prisma.user.create({
      data: { name: 't', email: 't@x.com', passwordHash: 'x', role: 'STAFF' },
    })
    const base = {
      type: 'LINK' as const,
      title: 't',
      topicId: topic.id,
      status: 'LINK_SAVED' as const,
      createdById: user.id,
    }
    await prisma.item.create({ data: { ...base, regNo: 'KB-2569-0001' } })
    await expect(prisma.item.create({ data: { ...base, regNo: 'KB-2569-0001' } })).rejects.toThrow()
  })
})
