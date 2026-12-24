'use server'

import type { ItemStatus, ItemType } from '@prisma/client'
import { getServerSession } from 'next-auth'
import { revalidatePath } from 'next/cache'
import { authOptions } from '@/lib/auth'
import { recordAudit } from '@/lib/audit'
import { deleteItem, searchItems, type ItemRow } from '@/lib/items'

export async function searchItemsAction(filters: {
  q?: string
  topicId?: string
  type?: ItemType
  status?: ItemStatus
  page?: number
}): Promise<{ rows: ItemRow[]; total: number }> {
  return searchItems(filters)
}

export type DeleteItemResult = { ok: true } | { ok: false; error: string }

export async function deleteItemAction(id: string): Promise<DeleteItemResult> {
  const session = await getServerSession(authOptions)
  if (session?.user?.role !== 'ADMIN') {
    return { ok: false, error: 'ไม่มีสิทธิ์ดำเนินการ' }
  }

  await deleteItem(id)

  // Same stale-session shape as settings/actions.ts: the delete itself
  // already committed, so an audit-insert failure must not turn a
  // successful delete into a reported one.
  try {
    await recordAudit({ userId: session.user.id, action: 'ลบข้อมูล', itemId: id })
  } catch (error) {
    console.error('recordAudit failed after a successful item delete:', error)
  }

  revalidatePath('/')
  return { ok: true }
}
