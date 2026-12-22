import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { recordAudit } from '@/lib/audit'
import { registerSchema, registerUser } from '@/lib/register'

export async function POST(request: Request) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'ข้อมูลไม่ถูกต้อง' }, { status: 400 })
  }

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

  try {
    await recordAudit({ userId: result.userId, action: 'สมัครสมาชิก' })
  } catch (e) {
    // The user row is already committed — a failed audit write is this
    // system's problem to investigate, not a reason to fail the signup.
    console.error('recordAudit failed after registration', e)
  }

  return NextResponse.json({ ok: true }, { status: 201 })
}
