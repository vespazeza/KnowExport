// @vitest-environment node
import { describe, expect, test } from 'vitest'
import { prisma } from '@/lib/prisma'
import { runSeed } from '../../prisma/seed'
import { resetDb } from '../helpers/reset-db'
import { GET } from '@/app/api/health/route'

describe('GET /api/health', () => {
  test('reports ok when the database is reachable', async () => {
    await resetDb(prisma)
    await runSeed(prisma)

    const response = await GET()

    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ ok: true })
  })
})
