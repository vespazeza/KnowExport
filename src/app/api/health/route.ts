import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`
  } catch {
    return NextResponse.json({ ok: false, error: 'database unreachable' }, { status: 503 })
  }

  return NextResponse.json({ ok: true })
}
