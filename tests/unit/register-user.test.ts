import bcrypt from 'bcryptjs'
import { describe, expect, test } from 'vitest'
import { registerSchema, registerUser } from '@/lib/register'

describe('registerSchema', () => {
  test('rejects an email that does not end in @gmail.com', () => {
    const result = registerSchema.safeParse({
      name: 'ทดสอบ', email: 'a@hotmail.com', password: 'password1', confirmPassword: 'password1',
    })
    expect(result.success).toBe(false)
  })

  test('rejects a password shorter than 8 characters', () => {
    const result = registerSchema.safeParse({
      name: 'ทดสอบ', email: 'a@gmail.com', password: 'short', confirmPassword: 'short',
    })
    expect(result.success).toBe(false)
  })

  test('rejects mismatched confirmPassword', () => {
    const result = registerSchema.safeParse({
      name: 'ทดสอบ', email: 'a@gmail.com', password: 'password1', confirmPassword: 'password2',
    })
    expect(result.success).toBe(false)
  })

  test('accepts a valid gmail.com registration', () => {
    const result = registerSchema.safeParse({
      name: 'ทดสอบ', email: 'A@Gmail.com', password: 'password1', confirmPassword: 'password1',
    })
    expect(result.success).toBe(true)
  })
})

function fakePrisma(existing: { email: string } | null) {
  const created: any[] = []
  return {
    db: {
      user: {
        findUnique: async ({ where: { email } }: { where: { email: string } }) =>
          existing && existing.email === email ? existing : null,
        create: async ({ data }: { data: any }) => {
          const user = { id: 'new-user-id', ...data }
          created.push(user)
          return user
        },
      },
    } as any,
    created,
  }
}

describe('registerUser', () => {
  test('creates a STAFF user with a bcrypt-hashed password', async () => {
    const { db, created } = fakePrisma(null)
    const result = await registerUser(db, { name: 'ทดสอบ', email: 'a@gmail.com', password: 'password1' })
    expect(result).toEqual({ ok: true, userId: 'new-user-id' })
    expect(created[0].role).toBe('STAFF')
    expect(created[0].passwordHash).not.toBe('password1')
    expect(await bcrypt.compare('password1', created[0].passwordHash)).toBe(true)
  })

  test('returns EMAIL_TAKEN when the email already exists', async () => {
    const { db } = fakePrisma({ email: 'a@gmail.com' })
    const result = await registerUser(db, { name: 'ทดสอบ', email: 'a@gmail.com', password: 'password1' })
    expect(result).toEqual({ ok: false, error: 'EMAIL_TAKEN' })
  })

  test('returns EMAIL_TAKEN (not a thrown error) when two registrations race past the pre-check', async () => {
    const { db } = fakePrisma(null)
    db.user.create = async () => {
      throw Object.assign(new Error('Unique constraint failed'), { code: 'P2002' })
    }
    const result = await registerUser(db, { name: 'ทดสอบ', email: 'a@gmail.com', password: 'password1' })
    expect(result).toEqual({ ok: false, error: 'EMAIL_TAKEN' })
  })
})
