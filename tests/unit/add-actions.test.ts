import { beforeEach, describe, expect, test } from 'vitest'
import { prisma } from '@/lib/prisma'
import { runSeed } from '../../prisma/seed'
import { createLinkItem } from '@/lib/items'
import { checkLinks, submitAdd } from '@/app/(app)/add/actions'

beforeEach(async () => {
  await prisma.auditLog.deleteMany()
  await prisma.item.deleteMany()
  await prisma.user.deleteMany()
  await prisma.topic.deleteMany()
  await runSeed(prisma)
})

describe('checkLinks', () => {
  test('reports an invalid line and a valid new line', async () => {
    const results = await checkLinks('not a url\nhttps://example.com/new-page')
    expect(results[0]).toMatchObject({ ok: false })
    expect(results[1]).toMatchObject({ ok: true, host: 'example.com/new-page' })
  })

  test('flags a URL already in the archive, without rejecting it', async () => {
    const topic = await prisma.topic.findFirstOrThrow()
    const user = await prisma.user.findFirstOrThrow()
    await createLinkItem({ url: 'https://example.com/existing', title: 't', topicId: topic.id, createdById: user.id })

    const results = await checkLinks('https://example.com/existing')
    expect(results[0]).toMatchObject({ ok: true, note: expect.stringContaining('มีในคลังแล้ว') })
  })
})

describe('submitAdd', () => {
  test('rejects a submission with neither a link nor a file', async () => {
    const fd = new FormData()
    fd.set('topicId', 'some-topic-id')
    const result = await submitAdd(fd)
    expect(result).toMatchObject({ ok: false })
  })
})
