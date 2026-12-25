'use server'

import { Prisma } from '@prisma/client'
import { getServerSession } from 'next-auth'
import { revalidatePath } from 'next/cache'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { recordAudit } from '@/lib/audit'

export type ActionResult = { ok: true } | { ok: false; error: string }

// Topic management isn't restricted to any particular role — any signed-in
// user reaching this far already passed the (app) layout's auth gate, so
// this only needs to read the user id for the audit trail, not re-check it.
async function requireAuth(): Promise<{ ok: true; userId: string } | { ok: false; error: string }> {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    return { ok: false, error: 'กรุณาเข้าสู่ระบบใหม่' }
  }
  return { ok: true, userId: session.user.id }
}

function isUniqueNameConflict(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002'
}

// The topic mutation above this call already committed — a failure here
// (e.g. a stale session whose userId no longer exists, after the dev DB
// gets reset out from under a live login) must not turn an already-
// successful save into a reported failure. Log it for visibility and
// move on instead of throwing.
async function auditSafely(...args: Parameters<typeof recordAudit>): Promise<void> {
  try {
    await recordAudit(...args)
  } catch (error) {
    console.error('recordAudit failed after a successful topic mutation:', error)
  }
}

export async function createTopic(nameRaw: string, descriptionRaw: string = ''): Promise<ActionResult> {
  const auth = await requireAuth()
  if (!auth.ok) return auth

  const name = nameRaw.trim()
  if (!name) return { ok: false, error: 'กรุณาระบุชื่อประเภทข้อมูล' }
  const description = descriptionRaw.trim() || null

  let topic
  try {
    topic = await prisma.topic.create({ data: { name, description } })
  } catch (error) {
    if (isUniqueNameConflict(error)) return { ok: false, error: 'มีชื่อนี้อยู่แล้ว' }
    throw error
  }

  await auditSafely({ userId: auth.userId, action: 'เพิ่มประเภทข้อมูล', detail: { topicId: topic.id, name } })
  revalidatePath('/settings')
  revalidatePath('/add')
  return { ok: true }
}

export async function updateTopic(id: string, nameRaw: string, descriptionRaw: string = ''): Promise<ActionResult> {
  const auth = await requireAuth()
  if (!auth.ok) return auth

  const name = nameRaw.trim()
  if (!name) return { ok: false, error: 'กรุณาระบุชื่อประเภทข้อมูล' }
  const description = descriptionRaw.trim() || null

  try {
    await prisma.topic.update({ where: { id }, data: { name, description } })
  } catch (error) {
    if (isUniqueNameConflict(error)) return { ok: false, error: 'มีชื่อนี้อยู่แล้ว' }
    throw error
  }

  await auditSafely({ userId: auth.userId, action: 'แก้ไขประเภทข้อมูล', detail: { topicId: id, name } })
  revalidatePath('/settings')
  revalidatePath('/add')
  return { ok: true }
}

export async function deleteTopic(id: string): Promise<ActionResult> {
  const auth = await requireAuth()
  if (!auth.ok) return auth

  const itemCount = await prisma.item.count({ where: { topicId: id } })
  if (itemCount > 0) {
    return { ok: false, error: `มีรายการผูกอยู่ ${itemCount} รายการ ลบไม่ได้ กรุณาปิดการใช้งานแทน` }
  }

  await prisma.topic.delete({ where: { id } })
  await auditSafely({ userId: auth.userId, action: 'ลบประเภทข้อมูล', detail: { topicId: id } })
  revalidatePath('/settings')
  revalidatePath('/add')
  return { ok: true }
}

export async function setTopicActive(id: string, active: boolean): Promise<ActionResult> {
  const auth = await requireAuth()
  if (!auth.ok) return auth

  await prisma.topic.update({ where: { id }, data: { active } })
  await auditSafely({
    userId: auth.userId,
    action: active ? 'เปิดการใช้งานประเภทข้อมูล' : 'ปิดการใช้งานประเภทข้อมูล',
    detail: { topicId: id },
  })
  revalidatePath('/settings')
  revalidatePath('/add')
  return { ok: true }
}
