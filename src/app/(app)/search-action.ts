'use server'

import type { ItemStatus, ItemType } from '@prisma/client'
import { searchItems, type ItemRow } from '@/lib/items'

export async function searchItemsAction(filters: {
  q?: string
  topicId?: string
  type?: ItemType
  status?: ItemStatus
  page?: number
}): Promise<{ rows: ItemRow[]; total: number }> {
  return searchItems(filters)
}
