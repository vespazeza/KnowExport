import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { afterAll, beforeEach, describe, expect, test } from 'vitest'
import { runSeed } from '../../prisma/seed'

const prisma = new PrismaClient({ adapter: new PrismaPg(process.env.DATABASE_URL!) })

beforeEach(async () => {
  await prisma.auditLog.deleteMany()
  await prisma.item.deleteMany()
  await prisma.user.deleteMany()
  await prisma.topic.deleteMany()
})

afterAll(async () => {
  await prisma.$disconnect()
})

describe('schema', () => {
  test('topics seed is idempotent and has 6 rows', async () => {
    await runSeed(prisma)
    await runSeed(prisma)
    expect(await prisma.topic.count()).toBe(6)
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
