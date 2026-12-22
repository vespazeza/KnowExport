import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { recordAudit } from '@/lib/audit'
import { registerSchema, registerUser } from '@/lib/register'

export async function POST(request: Request) {
  const body = await request.json()
  const parsed = registerSchema.safeParse(body)

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'ข้อมูลไม่ถูกต้อง' },
      { status: 400 }
    )
  }

  const result = await registerUser(prisma, parsed.data)

  if (!result.ok) {
    return NextResponse.json({ error: 'อีเมลนี้ถูกใช้สมัครแล้ว' }, { status: 409 })
  }

  await recordAudit({ userId: result.userId, action: 'สมัครสมาชิก' })

  return NextResponse.json({ ok: true }, { status: 201 })
}
