'use server'

import { Prisma, type ItemType } from '@prisma/client'
import { getServerSession } from 'next-auth'
import { revalidatePath } from 'next/cache'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { detectFileType } from '@/lib/file-validation'
import { fetchLinkTitle } from '@/lib/link-metadata'
import {
  InvalidReplacesError,
  createFileItem,
  createLinkItem,
  findItemByNormalizedUrl,
  normalizeUrl,
} from '@/lib/items'

const MAX_FILE_BYTES = 50 * 1024 * 1024

export type LinkCheckResult = { host: string; ok: boolean; note: string }

function splitLines(raw: string): string[] {
  return raw
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
}

export async function checkLinks(rawLines: string): Promise<LinkCheckResult[]> {
  const results: LinkCheckResult[] = []

  for (const line of splitLines(rawLines)) {
    const normalized = normalizeUrl(line)
    if (!normalized) {
      results.push({ host: line, ok: true, note: 'บันทึกเป็นข้อความอ้างอิง' })
      continue
    }

    const host = normalized.replace(/^https?:\/\//, '')
    const existing = await findItemByNormalizedUrl(normalized)
    results.push(
      existing
        ? { host, ok: true, note: `มีในคลังแล้ว ${existing.regNo}` }
        : { host, ok: true, note: 'ลิงก์ใหม่' }
    )
  }

  return results
}

export type SavedItem = {
  regNo: string
  title: string
  type: ItemType
  topicName: string
  agency?: string
  announcedAt?: string
}

export type SubmitAddResult =
  | { ok: true; createdCount: number; items: SavedItem[]; firstFileItemId: string | null }
  | { ok: false; error: string }

export async function submitAdd(formData: FormData): Promise<SubmitAddResult> {
  const linksRaw = (formData.get('links') as string | null) ?? ''
  const links = splitLines(linksRaw).map((raw) => ({ raw, url: normalizeUrl(raw) }))
  const files = formData.getAll('files').filter((f): f is File => f instanceof File && f.size > 0)

  if (links.length === 0 && files.length === 0) {
    return { ok: false, error: 'กรุณาใส่ลิงก์หรือไฟล์อย่างน้อยหนึ่งรายการ' }
  }

  // Server-side cap: the client pre-filters by size too, but a direct call
  // to this action bypasses that, and the spec's 50MB limit is a hard rule.
  const oversized = files.find((f) => f.size > MAX_FILE_BYTES)
  if (oversized) {
    return { ok: false, error: `ไฟล์ "${oversized.name}" มีขนาดเกิน 50 MB` }
  }

  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    return { ok: false, error: 'กรุณาเข้าสู่ระบบใหม่' }
  }

  const topicId = formData.get('topicId') as string
  const topic = await prisma.topic.findUnique({ where: { id: topicId } })
  if (!topic) {
    return { ok: false, error: 'ไม่พบประเภทข้อมูลที่เลือก กรุณาเลือกใหม่' }
  }

  const agency = (formData.get('agency') as string | null) || undefined
  const announcedAtRaw = formData.get('announcedAt') as string | null
  const announcedAt = announcedAtRaw ? new Date(announcedAtRaw) : undefined
  const replacesRegNo = (formData.get('replacesRegNo') as string | null) || undefined

  // Validate every attached file's real content before creating anything —
  // one bad file must not leave earlier links/files in this same
  // submission already committed to the database.
  const validatedFiles: { file: File; buffer: Buffer; itemType: ItemType; mime: string }[] = []
  for (const file of files) {
    const buffer = Buffer.from(await file.arrayBuffer())
    const detected = await detectFileType(buffer)
    if (!detected) {
      return { ok: false, error: `ไฟล์ "${file.name}" ไม่ใช่ชนิดที่รองรับ (PDF, Word, Excel)` }
    }
    validatedFiles.push({ file, buffer, itemType: detected.itemType, mime: detected.mime })
  }

  const shared = {
    topicId,
    agency,
    announcedAt,
    replacesRegNo,
    createdById: session.user.id,
  }

  const created: SavedItem[] = []
  let firstFileItemId: string | null = null
  const toSavedItem = (item: { regNo: string; title: string; type: ItemType }): SavedItem => ({
    regNo: item.regNo,
    title: item.title,
    type: item.type,
    topicName: topic.name,
    agency,
    announcedAt: announcedAtRaw ?? undefined,
  })

  try {
    for (const link of links) {
      if (link.url) {
        const title = (await fetchLinkTitle(link.url)) ?? link.url
        created.push(toSavedItem(await createLinkItem({ ...shared, url: link.url, title })))
      } else {
        created.push(toSavedItem(await createLinkItem({ ...shared, title: link.raw })))
      }
    }

    for (const { file, buffer, itemType, mime } of validatedFiles) {
      const title = file.name.replace(/\.[^.]+$/, '')
      const fileItem = await createFileItem({
        ...shared,
        title,
        file: { buffer, filename: file.name, itemType, mime },
      })
      if (firstFileItemId === null) firstFileItemId = fileItem.id
      created.push(toSavedItem(fileItem))
    }
  } catch (error) {
    if (error instanceof InvalidReplacesError) {
      return { ok: false, error: 'ไม่พบเลขทะเบียนฉบับเดิมที่ระบุ' }
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return { ok: false, error: 'ฉบับเดิมที่ระบุถูกแทนไปแล้ว ไม่สามารถแทนซ้ำได้' }
    }
    // topicId was already confirmed to exist above, and replacesRegNo is
    // resolved (or left unset) inside createLinkItem before this insert —
    // so a P2003 reaching here can only be the item's own createdById FK,
    // i.e. a session whose user row no longer exists (e.g. the dev DB got
    // reset out from under a live login). Same shape of bug as the
    // settings/search actions' stale-session handling.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
      return { ok: false, error: 'กรุณาเข้าสู่ระบบใหม่' }
    }
    throw error
  }

  revalidatePath('/')
  return { ok: true, createdCount: created.length, items: created, firstFileItemId }
}
