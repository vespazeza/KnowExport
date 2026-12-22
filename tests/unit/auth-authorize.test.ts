import bcrypt from 'bcryptjs'
import { describe, expect, test, vi } from 'vitest'
import { authorizeCredentials } from '@/lib/auth'

type FakeUser = { email: string; passwordHash: string; role: 'STAFF' | 'REVIEWER' | 'ADMIN' }

function fakePrisma(user: FakeUser | null) {
  return {
    user: {
      findUnique: async ({ where: { email } }: { where: { email: string } }) =>
        user && user.email === email
          ? { id: 'u1', name: 'ทดสอบ', email: user.email, passwordHash: user.passwordHash, role: user.role }
          : null,
    },
  } as any
}

describe('authorizeCredentials', () => {
  test('correct credentials return the user with role', async () => {
    const prisma = fakePrisma({ email: 'a@x.com', passwordHash: await bcrypt.hash('secret', 10), role: 'STAFF' })
    const user = await authorizeCredentials(prisma, 'a@x.com', 'secret')
    expect(user).toMatchObject({ email: 'a@x.com', role: 'STAFF' })
  })

  test('wrong password and unknown email return the identical null result', async () => {
    const prisma = fakePrisma({ email: 'a@x.com', passwordHash: await bcrypt.hash('secret', 10), role: 'STAFF' })
    expect(await authorizeCredentials(prisma, 'a@x.com', 'nope')).toBeNull()
    expect(await authorizeCredentials(prisma, 'nobody@x.com', 'nope')).toBeNull()
  })

  test('matches a stored email regardless of the case typed at login', async () => {
    const prisma = fakePrisma({ email: 'a@gmail.com', passwordHash: await bcrypt.hash('secret', 10), role: 'STAFF' })
    const user = await authorizeCredentials(prisma, 'A@Gmail.com', 'secret')
    expect(user).toMatchObject({ email: 'a@gmail.com', role: 'STAFF' })
  })

  test('never throws or logs the raw password', async () => {
    const logSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const prisma = fakePrisma(null)
    await authorizeCredentials(prisma, 'nobody@x.com', 'super-secret-password')
    for (const call of logSpy.mock.calls.flat()) expect(String(call)).not.toContain('super-secret-password')
    logSpy.mockRestore()
  })
})
