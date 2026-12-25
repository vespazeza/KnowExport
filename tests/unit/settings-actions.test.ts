// @vitest-environment node
//
// Same realm note as tests/unit/add-actions.test.ts.
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { getServerSession } from 'next-auth'
import { prisma } from '@/lib/prisma'
import { runSeed } from '../../prisma/seed'
import { resetDb } from '../helpers/reset-db'
import { createLinkItem } from '@/lib/items'
import { createTopic, updateTopic, deleteTopic, setTopicActive } from '@/app/(app)/settings/actions'

vi.mock('next-auth', () => ({ getServerSession: vi.fn() }))
vi.mock('@/lib/auth', () => ({ authOptions: {} }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))

beforeEach(async () => {
  await resetDb(prisma)
  await runSeed(prisma)
})

async function signIn(role: string = 'STAFF') {
  const admin = await prisma.user.findFirstOrThrow()
  vi.mocked(getServerSession).mockResolvedValue({ user: { id: admin.id, role } } as any)
  return admin
}

describe('settings actions', () => {
  test('allows a non-ADMIN session — topic management has no role restriction', async () => {
    await signIn('STAFF')
    const result = await createTopic('ทดสอบ')
    expect(result).toMatchObject({ ok: true })
    expect(await prisma.topic.findUnique({ where: { name: 'ทดสอบ' } })).not.toBeNull()
  })

  test('rejects when there is no session at all', async () => {
    vi.mocked(getServerSession).mockResolvedValue(null)
    const result = await createTopic('ทดสอบ2')
    expect(result).toMatchObject({ ok: false })
    expect(await prisma.topic.findUnique({ where: { name: 'ทดสอบ2' } })).toBeNull()
  })

  test('creates a topic that defaults to active, with an optional description', async () => {
    await signIn()
    const result = await createTopic('ประกันสังคม', 'เรื่องที่เกี่ยวกับประกันสังคมของแรงงาน')
    expect(result).toMatchObject({ ok: true })
    const topic = await prisma.topic.findUniqueOrThrow({ where: { name: 'ประกันสังคม' } })
    expect(topic.active).toBe(true)
    expect(topic.description).toBe('เรื่องที่เกี่ยวกับประกันสังคมของแรงงาน')
  })

  test('stores a blank description as null, not an empty string', async () => {
    await signIn()
    await createTopic('ไม่มีคำอธิบาย', '   ')
    const topic = await prisma.topic.findUniqueOrThrow({ where: { name: 'ไม่มีคำอธิบาย' } })
    expect(topic.description).toBeNull()
  })

  test('rejects renaming to a name that already exists', async () => {
    await signIn()
    const a = await prisma.topic.create({ data: { name: 'เอ' } })
    await prisma.topic.create({ data: { name: 'บี' } })
    const result = await updateTopic(a.id, 'บี', '')
    expect(result).toMatchObject({ ok: false })
    expect((await prisma.topic.findUniqueOrThrow({ where: { id: a.id } })).name).toBe('เอ')
  })

  test('updates a topic\'s description', async () => {
    await signIn()
    const topic = await prisma.topic.create({ data: { name: 'ซี' } })
    const result = await updateTopic(topic.id, 'ซี', 'คำอธิบายใหม่')
    expect(result).toMatchObject({ ok: true })
    expect((await prisma.topic.findUniqueOrThrow({ where: { id: topic.id } })).description).toBe('คำอธิบายใหม่')
  })

  test('blocks deleting a topic that still has items, with a clear error', async () => {
    const admin = await signIn()
    const topic = await prisma.topic.findFirstOrThrow()
    await createLinkItem({ url: 'https://example.com/settings-test', title: 't', topicId: topic.id, createdById: admin.id })

    const result = await deleteTopic(topic.id)
    expect(result).toMatchObject({ ok: false })
    expect(await prisma.topic.findUnique({ where: { id: topic.id } })).not.toBeNull()
  })

  test('deletes a topic with no items', async () => {
    await signIn()
    const topic = await prisma.topic.create({ data: { name: 'ไม่มีใครใช้' } })
    const result = await deleteTopic(topic.id)
    expect(result).toMatchObject({ ok: true })
    expect(await prisma.topic.findUnique({ where: { id: topic.id } })).toBeNull()
  })

  test('still reports success when the audit log insert fails (e.g. a stale session userId)', async () => {
    // Auth check passes (a session exists), but this id matches no User row —
    // the same shape of bug as a session surviving a dev-DB reset. The topic
    // mutation itself has nothing to do with this id, so it must still succeed.
    vi.mocked(getServerSession).mockResolvedValue({ user: { id: 'does-not-exist', role: 'STAFF' } } as any)
    const topic = await prisma.topic.create({ data: { name: 'โดนลบคนที่สร้าง' } })

    const result = await updateTopic(topic.id, 'ชื่อใหม่', '')

    expect(result).toMatchObject({ ok: true })
    expect((await prisma.topic.findUniqueOrThrow({ where: { id: topic.id } })).name).toBe('ชื่อใหม่')
  })

  test('setTopicActive(false) hides it without touching its items', async () => {
    const admin = await signIn()
    const topic = await prisma.topic.create({ data: { name: 'หัวข้อมีรายการ' } })
    await createLinkItem({ url: 'https://example.com/settings-test-2', title: 't', topicId: topic.id, createdById: admin.id })

    const result = await setTopicActive(topic.id, false)
    expect(result).toMatchObject({ ok: true })
    expect((await prisma.topic.findUniqueOrThrow({ where: { id: topic.id } })).active).toBe(false)
    expect(await prisma.item.count({ where: { topicId: topic.id } })).toBe(1)
  })
})
