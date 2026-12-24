import { createHash } from 'node:crypto'
import type { Item, ItemStatus, ItemType, Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { generateRegNo } from '@/lib/reg-no'
import { recordAudit } from '@/lib/audit'
import { getStorage } from '@/lib/storage'

export class InvalidReplacesError extends Error {}

const STORAGE_EXTENSION: Record<ItemType, string> = { PDF: 'pdf', WORD: 'docx', EXCEL: 'xlsx', LINK: '' }

export type ItemRow = Item & { topic: { id: string; name: string } }

export function normalizeUrl(raw: string): string | null {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return null
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null

  const path = url.pathname.length > 1 && url.pathname.endsWith('/') ? url.pathname.slice(0, -1) : url.pathname || '/'

  return `${url.protocol}//${url.hostname}${url.port ? `:${url.port}` : ''}${path}${url.search}`
}

export async function findItemByNormalizedUrl(rawUrl: string): Promise<{ id: string; regNo: string } | null> {
  const normalized = normalizeUrl(rawUrl)
  if (!normalized) return null
  return prisma.item.findFirst({ where: { url: normalized }, select: { id: true, regNo: true } })
}

async function resolveReplacesItemId(replacesRegNo: string | undefined): Promise<string | undefined> {
  if (!replacesRegNo) return undefined
  const existing = await prisma.item.findUnique({ where: { regNo: replacesRegNo } })
  if (!existing) throw new InvalidReplacesError(`replacesRegNo not found: ${replacesRegNo}`)
  return existing.id
}

type SharedCreateInput = {
  title: string
  topicId: string
  agency?: string
  announcedAt?: Date
  replacesRegNo?: string
  createdById: string
}

export async function createLinkItem(input: SharedCreateInput & { url?: string }): Promise<Item> {
  let normalizedUrl: string | null = null
  if (input.url !== undefined) {
    normalizedUrl = normalizeUrl(input.url)
    if (!normalizedUrl) throw new Error(`invalid url: ${input.url}`)
  }

  const replacesItemId = await resolveReplacesItemId(input.replacesRegNo)

  const item = await prisma.$transaction(async (tx) => {
    const regNo = await generateRegNo(tx)
    return tx.item.create({
      data: {
        regNo,
        type: 'LINK',
        title: input.title,
        url: normalizedUrl,
        agency: input.agency,
        topicId: input.topicId,
        announcedAt: input.announcedAt,
        replacesItemId,
        status: 'LINK_SAVED',
        createdById: input.createdById,
      },
    })
  })

  await recordAudit({ userId: input.createdById, action: 'เก็บเข้าคลัง (ลิงก์)', itemId: item.id })
  return item
}

export async function createFileItem(
  input: SharedCreateInput & {
    file: { buffer: Buffer; filename: string; itemType: ItemType; mime: string }
  }
): Promise<Item> {
  const replacesItemId = await resolveReplacesItemId(input.replacesRegNo)

  const sha256 = createHash('sha256').update(input.file.buffer).digest('hex')
  // Server-derived key only — never the user-supplied filename. A
  // multipart `filename` is attacker-controlled (browsers never send
  // paths, but a direct call to the Server Action can), and this storage
  // key becomes a filesystem path in the local driver. The human filename
  // is preserved separately on FileAsset.filename for display/download.
  const extension = STORAGE_EXTENSION[input.file.itemType]
  const storageKey = `items/${sha256}${extension ? `.${extension}` : ''}`
  await getStorage().putObject(storageKey, input.file.buffer, input.file.mime)

  const item = await prisma.$transaction(async (tx) => {
    const regNo = await generateRegNo(tx)
    const created = await tx.item.create({
      data: {
        regNo,
        type: input.file.itemType,
        title: input.title,
        agency: input.agency,
        topicId: input.topicId,
        announcedAt: input.announcedAt,
        replacesItemId,
        status: 'PENDING_ANALYSIS',
        createdById: input.createdById,
      },
    })
    await tx.fileAsset.create({
      data: {
        itemId: created.id,
        storageKey,
        filename: input.file.filename,
        mime: input.file.mime,
        size: input.file.buffer.length,
        sha256,
      },
    })
    return created
  })

  await recordAudit({ userId: input.createdById, action: 'เก็บเข้าคลัง (ไฟล์)', itemId: item.id })
  return item
}

export class ItemNotFoundError extends Error {}
export class TopicNotFoundError extends Error {}

export async function updateItem(
  id: string,
  input: { title: string; topicId: string; agency?: string; announcedAt?: Date }
): Promise<Item> {
  const topic = await prisma.topic.findUnique({ where: { id: input.topicId } })
  if (!topic) throw new TopicNotFoundError(`topic not found: ${input.topicId}`)

  return prisma.item.update({
    where: { id },
    data: {
      title: input.title,
      topicId: input.topicId,
      agency: input.agency ?? null,
      announcedAt: input.announcedAt ?? null,
    },
  })
}

export async function getFileAssetForItem(itemId: string): Promise<{ storageKey: string } | null> {
  return prisma.fileAsset.findFirst({ where: { itemId }, select: { storageKey: true } })
}

// FileAsset/Summary/SummaryPoint/Media all carry an ON DELETE RESTRICT FK
// to Item, so they must be removed first and in dependency order; the
// self-referencing replacesItemId is ON DELETE SET NULL, and AuditLog.itemId
// is a bare column with no FK (insert-only audit trail survives the item
// it once pointed at), so neither needs any cleanup here.
export async function deleteItem(id: string): Promise<void> {
  const item = await prisma.item.findUnique({ where: { id }, select: { id: true } })
  if (!item) throw new ItemNotFoundError(`item not found: ${id}`)

  const files = await prisma.fileAsset.findMany({ where: { itemId: id }, select: { storageKey: true } })

  await prisma.$transaction([
    prisma.summaryPoint.deleteMany({ where: { summary: { itemId: id } } }),
    prisma.summary.deleteMany({ where: { itemId: id } }),
    prisma.media.deleteMany({ where: { itemId: id } }),
    prisma.fileAsset.deleteMany({ where: { itemId: id } }),
    prisma.item.delete({ where: { id } }),
  ])

  // Best-effort: the DB is already consistent at this point, so a storage
  // hiccup here leaves an orphaned blob rather than blocking the delete.
  const storage = getStorage()
  for (const file of files) {
    await storage.deleteObject(file.storageKey).catch((error) => {
      console.error(`failed to delete storage object ${file.storageKey} after item delete:`, error)
    })
  }
}

export async function searchItems(filters: {
  q?: string
  topicId?: string
  type?: ItemType
  status?: ItemStatus
  page?: number
}): Promise<{ rows: ItemRow[]; total: number }> {
  const where: Prisma.ItemWhereInput = {}

  if (filters.q) {
    where.OR = [
      { title: { contains: filters.q, mode: 'insensitive' } },
      { agency: { contains: filters.q, mode: 'insensitive' } },
      { regNo: { contains: filters.q, mode: 'insensitive' } },
    ]
  }
  if (filters.topicId) where.topicId = filters.topicId
  if (filters.type) where.type = filters.type
  if (filters.status) where.status = filters.status

  const pageSize = 20
  const page = filters.page && filters.page > 0 ? filters.page : 1

  const [rows, total] = await Promise.all([
    prisma.item.findMany({
      where,
      include: { topic: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'desc' },
      take: pageSize,
      skip: (page - 1) * pageSize,
    }),
    prisma.item.count({ where }),
  ])

  return { rows, total }
}
