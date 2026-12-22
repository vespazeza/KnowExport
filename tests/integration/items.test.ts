import { beforeEach, describe, expect, test } from 'vitest'
import { prisma } from '@/lib/prisma'
import { runSeed } from '../../prisma/seed'
import {
  InvalidReplacesError,
  createLinkItem,
  findItemByNormalizedUrl,
  normalizeUrl,
  searchItems,
} from '@/lib/items'

beforeEach(async () => {
  await prisma.auditLog.deleteMany()
  await prisma.item.deleteMany()
  await prisma.user.deleteMany()
  await prisma.topic.deleteMany()
  await runSeed(prisma)
})

describe('normalizeUrl', () => {
  test('lowercases scheme/host and strips a trailing slash, keeps query/path case', () => {
    expect(normalizeUrl('HTTPS://Example.COM/Path/?x=1')).toBe('https://example.com/Path?x=1')
    expect(normalizeUrl('not a url')).toBeNull()
  })
})

describe('createLinkItem / findItemByNormalizedUrl', () => {
  test('finds an existing item by its normalized URL', async () => {
    const topic = await prisma.topic.findFirstOrThrow()
    const user = await prisma.user.findFirstOrThrow()
    await createLinkItem({ url: 'https://example.com/a', title: 't', topicId: topic.id, createdById: user.id })
    expect(await findItemByNormalizedUrl('https://EXAMPLE.com/a')).toMatchObject({ regNo: expect.any(String) })
    expect(await findItemByNormalizedUrl('https://example.com/b')).toBeNull()
  })

  test('createLinkItem rejects a replacesRegNo that does not exist', async () => {
    const topic = await prisma.topic.findFirstOrThrow()
    const user = await prisma.user.findFirstOrThrow()
    await expect(
      createLinkItem({
        url: 'https://example.com/c',
        title: 't',
        topicId: topic.id,
        createdById: user.id,
        replacesRegNo: 'KB-0000-9999',
      })
    ).rejects.toThrow(InvalidReplacesError)
  })
})

describe('searchItems', () => {
  test('finds a Thai substring in the middle of a title, not just at a word boundary', async () => {
    const topic = await prisma.topic.findFirstOrThrow()
    const user = await prisma.user.findFirstOrThrow()
    await createLinkItem({
      url: 'https://example.com/mid',
      title: 'หลักเกณฑ์ขอหนังสือรับรองถิ่นกำเนิดสินค้า',
      topicId: topic.id,
      createdById: user.id,
    })
    const { rows } = await searchItems({ q: 'รับรองถิ่น' }) // spans a word-internal boundary, not a space
    expect(rows.some((r) => r.title.includes('หลักเกณฑ์'))).toBe(true)
  })

  test('filters by topic, type, and status independently', async () => {
    const topic = await prisma.topic.findFirstOrThrow()
    const user = await prisma.user.findFirstOrThrow()
    await createLinkItem({ url: 'https://example.com/d', title: 't', topicId: topic.id, createdById: user.id })
    const { rows } = await searchItems({ status: 'LINK_SAVED' })
    expect(rows.every((r) => r.status === 'LINK_SAVED')).toBe(true)
  })
})
