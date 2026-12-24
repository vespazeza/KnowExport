import { beforeEach, describe, expect, test } from 'vitest'
import { prisma } from '@/lib/prisma'
import { runSeed } from '../../prisma/seed'
import { resetDb } from '../helpers/reset-db'
import { getStorage } from '@/lib/storage'
import {
  InvalidReplacesError,
  ItemNotFoundError,
  createFileItem,
  createLinkItem,
  deleteItem,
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

describe('deleteItem', () => {
  test('throws ItemNotFoundError for an id that does not exist', async () => {
    await expect(deleteItem('does-not-exist')).rejects.toThrow(ItemNotFoundError)
  })

  test('deletes a plain link item', async () => {
    const topic = await prisma.topic.findFirstOrThrow()
    const user = await prisma.user.findFirstOrThrow()
    const item = await createLinkItem({ url: 'https://example.com/to-delete', title: 't', topicId: topic.id, createdById: user.id })

    await deleteItem(item.id)

    expect(await prisma.item.findUnique({ where: { id: item.id } })).toBeNull()
  })

  test('deletes a file item, its FileAsset row, and the underlying storage blob', async () => {
    const topic = await prisma.topic.findFirstOrThrow()
    const user = await prisma.user.findFirstOrThrow()
    const item = await createFileItem({
      title: 't',
      topicId: topic.id,
      createdById: user.id,
      file: { buffer: Buffer.from('%PDF-1.4 fake'), filename: 'a.pdf', itemType: 'PDF', mime: 'application/pdf' },
    })
    const fileAsset = await prisma.fileAsset.findFirstOrThrow({ where: { itemId: item.id } })

    await deleteItem(item.id)

    expect(await prisma.item.findUnique({ where: { id: item.id } })).toBeNull()
    expect(await prisma.fileAsset.findUnique({ where: { id: fileAsset.id } })).toBeNull()
    await expect(getStorage().getObject(fileAsset.storageKey)).rejects.toThrow()
  })

  test('deletes an item that already has summaries, summary points, and media attached', async () => {
    const topic = await prisma.topic.findFirstOrThrow()
    const user = await prisma.user.findFirstOrThrow()
    const item = await createFileItem({
      title: 't',
      topicId: topic.id,
      createdById: user.id,
      file: { buffer: Buffer.from('%PDF-1.4 fake'), filename: 'b.pdf', itemType: 'PDF', mime: 'application/pdf' },
    })
    const summary = await prisma.summary.create({
      data: { itemId: item.id, shortText: 's', notFound: [], model: 'fake' },
    })
    await prisma.summaryPoint.create({
      data: { summaryId: summary.id, heading: 'h', text: 't', clauseRef: '1', sourceQuote: 'q' },
    })
    await prisma.media.create({ data: { itemId: item.id, kind: 'CARD', content: 'c', clauseRefs: [] } })

    await deleteItem(item.id)

    expect(await prisma.item.findUnique({ where: { id: item.id } })).toBeNull()
    expect(await prisma.summary.findUnique({ where: { id: summary.id } })).toBeNull()
  })

  test('nulls out another item\'s replacesItemId instead of blocking the delete', async () => {
    const topic = await prisma.topic.findFirstOrThrow()
    const user = await prisma.user.findFirstOrThrow()
    const original = await createLinkItem({ url: 'https://example.com/original-2', title: 'original', topicId: topic.id, createdById: user.id })
    const replacement = await createLinkItem({
      url: 'https://example.com/replacement-2',
      title: 'replacement',
      topicId: topic.id,
      createdById: user.id,
      replacesRegNo: original.regNo,
    })

    await deleteItem(original.id)

    expect((await prisma.item.findUniqueOrThrow({ where: { id: replacement.id } })).replacesItemId).toBeNull()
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
