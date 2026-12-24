// @vitest-environment node
//
// Same realm note as tests/unit/add-actions.test.ts.
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { getServerSession } from 'next-auth'
import { prisma } from '@/lib/prisma'
import { runSeed } from '../../prisma/seed'
import { resetDb } from '../helpers/reset-db'
import { createLinkItem } from '@/lib/items'
import { deleteItemAction } from '@/app/(app)/search-action'

vi.mock('next-auth', () => ({ getServerSession: vi.fn() }))
vi.mock('@/lib/auth', () => ({ authOptions: {} }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))

beforeEach(async () => {
  await resetDb(prisma)
  await runSeed(prisma)
})

describe('deleteItemAction', () => {
  test('rejects a non-ADMIN session and leaves the item in place', async () => {
    const topic = await prisma.topic.findFirstOrThrow()
    const user = await prisma.user.findFirstOrThrow()
    const item = await createLinkItem({ url: 'https://example.com/keep', title: 't', topicId: topic.id, createdById: user.id })
    vi.mocked(getServerSession).mockResolvedValue({ user: { id: user.id, role: 'STAFF' } } as any)

    const result = await deleteItemAction(item.id)

    expect(result).toMatchObject({ ok: false })
    expect(await prisma.item.findUnique({ where: { id: item.id } })).not.toBeNull()
  })

  test('deletes the item for an ADMIN session', async () => {
    const topic = await prisma.topic.findFirstOrThrow()
    const user = await prisma.user.findFirstOrThrow()
    const item = await createLinkItem({ url: 'https://example.com/gone', title: 't', topicId: topic.id, createdById: user.id })
    vi.mocked(getServerSession).mockResolvedValue({ user: { id: user.id, role: 'ADMIN' } } as any)

    const result = await deleteItemAction(item.id)

    expect(result).toMatchObject({ ok: true })
    expect(await prisma.item.findUnique({ where: { id: item.id } })).toBeNull()
  })

  test('still reports success when the audit log insert fails (e.g. a stale session userId)', async () => {
    const topic = await prisma.topic.findFirstOrThrow()
    const admin = await prisma.user.findFirstOrThrow()
    const item = await createLinkItem({ url: 'https://example.com/stale-session', title: 't', topicId: topic.id, createdById: admin.id })
    vi.mocked(getServerSession).mockResolvedValue({ user: { id: 'does-not-exist', role: 'ADMIN' } } as any)

    const result = await deleteItemAction(item.id)

    expect(result).toMatchObject({ ok: true })
    expect(await prisma.item.findUnique({ where: { id: item.id } })).toBeNull()
  })
})
