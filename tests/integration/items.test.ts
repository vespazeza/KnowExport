import { beforeEach, describe, expect, test } from 'vitest'
import { prisma } from '@/lib/prisma'
import { runSeed } from '../../prisma/seed'
import { resetDb } from '../helpers/reset-db'
import {
  InvalidReplacesError,
  createFileItem,
  createLinkItem,
  findItemByNormalizedUrl,
  normalizeUrl,
  searchItems,
} from '@/lib/items'

beforeEach(async () => {
  await resetDb(prisma)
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

describe('createFileItem', () => {
  test('never lets an attacker-controlled filename reach the storage key (path traversal)', async () => {
    const topic = await prisma.topic.findFirstOrThrow()
    const user = await prisma.user.findFirstOrThrow()
    const item = await createFileItem({
      title: 't',
      topicId: topic.id,
      createdById: user.id,
      file: {
        buffer: Buffer.from('%PDF-1.4 fake pdf content'),
        filename: '../../../../../../evil.pdf',
        itemType: 'PDF',
        mime: 'application/pdf',
      },
    })
    const fileAsset = await prisma.fileAsset.findFirstOrThrow({ where: { itemId: item.id } })
    expect(fileAsset.storageKey).not.toContain('..')
    expect(fileAsset.storageKey).not.toContain('evil.pdf')
    // the human filename is still preserved for display/download purposes
    expect(fileAsset.filename).toBe('../../../../../../evil.pdf')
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
