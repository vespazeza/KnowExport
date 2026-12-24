import { describe, expect, test, beforeEach, vi } from 'vitest'
import { prisma } from '@/lib/prisma'
import { runSeed } from '../../prisma/seed'
import { resetDb } from '../helpers/reset-db'
import AddPage from '@/app/(app)/add/page'

// AddPage calls `await connection()` (see its own comment) so Cache
// Components treats its Prisma read as per-request instead of trying to
// prerender it — but connection() throws outside a real Next.js request
// store, which this direct function call isn't. Stub it, same way other
// tests here stub next/cache's revalidatePath.
vi.mock('next/server', () => ({ connection: vi.fn().mockResolvedValue(undefined) }))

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
