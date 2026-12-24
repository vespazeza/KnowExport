'use server'

import type { ItemStatus, ItemType } from '@prisma/client'
import { getServerSession } from 'next-auth'
import { revalidatePath } from 'next/cache'
import { authOptions } from '@/lib/auth'
import { recordAudit } from '@/lib/audit'
import { getStorage } from '@/lib/storage'
import {
  TopicNotFoundError,
  deleteItem,
  getFileAssetForItem,
  searchItems,
  updateItem,
  type ItemRow,
} from '@/lib/items'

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

export type UpdateItemInput = { title: string; topicId: string; agency: string; announcedAt: string }
export type UpdateItemResult = { ok: true } | { ok: false; error: string }

export async function updateItemAction(id: string, input: UpdateItemInput): Promise<UpdateItemResult> {
  const session = await getServerSession(authOptions)
  if (session?.user?.role !== 'ADMIN') {
    return { ok: false, error: 'ไม่มีสิทธิ์ดำเนินการ' }
  }

  const title = input.title.trim()
  if (!title) return { ok: false, error: 'กรุณาระบุชื่อเรื่อง' }

  try {
    await updateItem(id, {
      title,
      topicId: input.topicId,
      agency: input.agency.trim() || undefined,
      announcedAt: input.announcedAt ? new Date(input.announcedAt) : undefined,
    })
  } catch (error) {
    if (error instanceof TopicNotFoundError) {
      return { ok: false, error: 'ไม่พบประเภทข้อมูลที่เลือก กรุณาเลือกใหม่' }
    }
    throw error
  }

  // Same stale-session shape as the delete action above.
  try {
    await recordAudit({ userId: session.user.id, action: 'แก้ไขข้อมูล', itemId: id })
  } catch (error) {
    console.error('recordAudit failed after a successful item update:', error)
  }

  revalidatePath('/')
  return { ok: true }
}

export type FileViewUrlResult = { ok: true; url: string } | { ok: false; error: string }

export async function getFileViewUrlAction(itemId: string): Promise<FileViewUrlResult> {
  const session = await getServerSession(authOptions)
  if (!session) {
    return { ok: false, error: 'กรุณาเข้าสู่ระบบใหม่' }
  }

  const fileAsset = await getFileAssetForItem(itemId)
  if (!fileAsset) {
    return { ok: false, error: 'ไม่พบไฟล์ของรายการนี้' }
  }

  const url = await getStorage().getSignedUrl(fileAsset.storageKey, 300)
  return { ok: true, url }
}
