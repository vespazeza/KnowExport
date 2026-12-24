// @vitest-environment node
//
// Some of these tests exercise detectFileType on real Buffers; see the
// identical jsdom-realm note in tests/unit/file-validation.test.ts.
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { getServerSession } from 'next-auth'
import { prisma } from '@/lib/prisma'
import { runSeed } from '../../prisma/seed'
import { resetDb } from '../helpers/reset-db'
import { createLinkItem } from '@/lib/items'
import { checkLinks, submitAdd } from '@/app/(app)/add/actions'

vi.mock('next-auth', () => ({ getServerSession: vi.fn() }))
vi.mock('@/lib/auth', () => ({ authOptions: {} }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))

beforeEach(async () => {
  await resetDb(prisma)
  await runSeed(prisma)
  const admin = await prisma.user.findFirstOrThrow()
  vi.mocked(getServerSession).mockResolvedValue({ user: { id: admin.id } } as any)
})

describe('checkLinks', () => {
  test('accepts a non-URL line as a plain reference alongside a valid new link', async () => {
    const results = await checkLinks('Facebook เพจกรมศุลกากร\nhttps://example.com/new-page')
    expect(results[0]).toMatchObject({ ok: true, host: 'Facebook เพจกรมศุลกากร' })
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

  test('rejects a file over the 50 MB cap even via a direct call, before reading its bytes', async () => {
    const topic = await prisma.topic.findFirstOrThrow()
    const file = new File([Buffer.from('%PDF-1.4')], 'big.pdf', { type: 'application/pdf' })
    Object.defineProperty(file, 'size', { value: 51 * 1024 * 1024 })

    const fd = new FormData()
    fd.set('topicId', topic.id)
    fd.append('files', file)

    const before = await prisma.item.count()
    const result = await submitAdd(fd)
    expect(result).toMatchObject({ ok: false })
    expect(await prisma.item.count()).toBe(before)
  })

  test('rejects the whole submission and creates nothing when any attached file fails content validation', async () => {
    const topic = await prisma.topic.findFirstOrThrow()
    const goodFile = new File([Buffer.from('%PDF-1.4\n%âãÏÓ\n1 0 obj<<>>endobj')], 'good.pdf', {
      type: 'application/pdf',
    })
    const badFile = new File([Buffer.from('MZ\x90\x00\x03\x00\x00\x00')], 'bad.pdf', { type: 'application/pdf' })

    const fd = new FormData()
    fd.set('topicId', topic.id)
    fd.append('files', goodFile)
    fd.append('files', badFile)

    const before = await prisma.item.count()
    const result = await submitAdd(fd)
    expect(result).toMatchObject({ ok: false })
    expect(await prisma.item.count()).toBe(before)
  })

  test('saves a non-URL line as a plain reference item, not a link', async () => {
    const topic = await prisma.topic.findFirstOrThrow()
    const fd = new FormData()
    fd.set('topicId', topic.id)
    fd.set('links', 'Facebook เพจกรมศุลกากร')

    const result = await submitAdd(fd)
    expect(result).toMatchObject({ ok: true, createdCount: 1 })

    const item = await prisma.item.findFirstOrThrow({ where: { title: 'Facebook เพจกรมศุลกากร' } })
    expect(item).toMatchObject({ type: 'LINK', url: null })
  })

  test('returns the first created file item id so the caller can route to its review page', async () => {
    const topic = await prisma.topic.findFirstOrThrow()
    const fd = new FormData()
    fd.set('topicId', topic.id)
    fd.append('files', new File([Buffer.from('%PDF-1.4')], 'a.pdf', { type: 'application/pdf' }))
    const result = await submitAdd(fd)
    expect(result).toMatchObject({ ok: true, firstFileItemId: expect.any(String) })
  })

  test('returns a clear error, not a 500, when the session user no longer exists (e.g. dev DB reset)', async () => {
    const topic = await prisma.topic.findFirstOrThrow()
    vi.mocked(getServerSession).mockResolvedValue({ user: { id: 'does-not-exist' } } as any)

    const fd = new FormData()
    fd.set('topicId', topic.id)
    fd.set('links', 'https://example.com/stale-session-add')

    const before = await prisma.item.count()
    const result = await submitAdd(fd)

    expect(result).toMatchObject({ ok: false, error: 'กรุณาเข้าสู่ระบบใหม่' })
    expect(await prisma.item.count()).toBe(before)
  })

  test('rejects an unknown topicId with a clear error, before creating anything', async () => {
    const fd = new FormData()
    fd.set('topicId', 'not-a-real-topic-id')
    fd.set('links', 'https://example.com/with-bad-topic')

    const before = await prisma.item.count()
    const result = await submitAdd(fd)
    expect(result).toMatchObject({ ok: false })
    expect(await prisma.item.count()).toBe(before)
  })

  test('returns a clear error, not an unhandled exception, when replacesRegNo already has a newer replacement', async () => {
    const topic = await prisma.topic.findFirstOrThrow()
    const admin = await prisma.user.findFirstOrThrow()
    const original = await createLinkItem({
      url: 'https://example.com/original',
      title: 'original',
      topicId: topic.id,
      createdById: admin.id,
    })
    await createLinkItem({
      url: 'https://example.com/already-replaces',
      title: 'already replaces original',
      topicId: topic.id,
      createdById: admin.id,
      replacesRegNo: original.regNo,
    })

    const fd = new FormData()
    fd.set('topicId', topic.id)
    fd.set('links', 'https://example.com/second-attempt')
    fd.set('replacesRegNo', original.regNo)

    const result = await submitAdd(fd)
    expect(result).toMatchObject({ ok: false })
  })
})
