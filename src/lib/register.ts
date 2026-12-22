import { z } from 'zod'
import bcrypt from 'bcryptjs'
import type { PrismaClient } from '@prisma/client'

export const ALLOWED_EMAIL_DOMAIN = '@gmail.com'

export const registerSchema = z
  .object({
    name: z.string().trim().min(1, 'กรุณากรอกชื่อ-นามสกุล'),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email('อีเมลไม่ถูกต้อง')
      .refine((email) => email.endsWith(ALLOWED_EMAIL_DOMAIN), {
        message: `อนุญาตเฉพาะอีเมลที่ลงท้ายด้วย ${ALLOWED_EMAIL_DOMAIN}`,
      }),
    password: z.string().min(8, 'รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'รหัสผ่านไม่ตรงกัน',
    path: ['confirmPassword'],
  })

export type RegisterInput = z.infer<typeof registerSchema>

export type RegisterResult = { ok: true; userId: string } | { ok: false; error: 'EMAIL_TAKEN' }

export async function registerUser(
  db: Pick<PrismaClient, 'user'>,
  input: Pick<RegisterInput, 'name' | 'email' | 'password'>
): Promise<RegisterResult> {
  const existing = await db.user.findUnique({ where: { email: input.email } })
  if (existing) return { ok: false, error: 'EMAIL_TAKEN' }

  const passwordHash = await bcrypt.hash(input.password, 10)
  try {
    const user = await db.user.create({
      data: { name: input.name, email: input.email, passwordHash, role: 'STAFF' },
    })
    return { ok: true, userId: user.id }
  } catch (e) {
    // Two requests can both pass the findUnique check above before either
    // creates the row; the loser hits the DB's unique constraint instead.
    if ((e as { code?: string }).code === 'P2002') return { ok: false, error: 'EMAIL_TAKEN' }
    throw e
  }
}
