'use server'

import { getServerSession } from 'next-auth'
import { revalidatePath } from 'next/cache'
import { authOptions } from '@/lib/auth'
import { detectFileType } from '@/lib/file-validation'
import { fetchLinkTitle } from '@/lib/link-metadata'
import {
  InvalidReplacesError,
  createFileItem,
  createLinkItem,
  findItemByNormalizedUrl,
  normalizeUrl,
} from '@/lib/items'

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
      results.push({ host: line, ok: false, note: 'ลิงก์ไม่ถูกต้อง' })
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

export type SubmitAddResult = { ok: true; createdCount: number } | { ok: false; error: string }

export async function submitAdd(formData: FormData): Promise<SubmitAddResult> {
  const linksRaw = (formData.get('links') as string | null) ?? ''
  const links = splitLines(linksRaw).map(normalizeUrl).filter((url): url is string => url !== null)
  const files = formData.getAll('files').filter((f): f is File => f instanceof File && f.size > 0)

  if (links.length === 0 && files.length === 0) {
    return { ok: false, error: 'กรุณาใส่ลิงก์หรือไฟล์อย่างน้อยหนึ่งรายการ' }
  }

  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    return { ok: false, error: 'กรุณาเข้าสู่ระบบใหม่' }
  }

  const topicId = formData.get('topicId') as string
  const agency = (formData.get('agency') as string | null) || undefined
  const announcedAtRaw = formData.get('announcedAt') as string | null
  const announcedAt = announcedAtRaw ? new Date(announcedAtRaw) : undefined
  const replacesRegNo = (formData.get('replacesRegNo') as string | null) || undefined

  const shared = {
    topicId,
    agency,
    announcedAt,
    replacesRegNo,
    createdById: session.user.id,
  }

  try {
    for (const url of links) {
      const title = (await fetchLinkTitle(url)) ?? url
      await createLinkItem({ ...shared, url, title })
    }

    for (const file of files) {
      const buffer = Buffer.from(await file.arrayBuffer())
      const detected = await detectFileType(buffer)
      if (!detected) {
        return { ok: false, error: `ไฟล์ "${file.name}" ไม่ใช่ชนิดที่รองรับ (PDF, Word, Excel)` }
      }
      await createFileItem({
        ...shared,
        title: file.name.replace(/\.[^.]+$/, ''),
        file: { buffer, filename: file.name, itemType: detected.itemType, mime: detected.mime },
      })
    }
  } catch (error) {
    if (error instanceof InvalidReplacesError) {
      return { ok: false, error: 'ไม่พบเลขทะเบียนฉบับเดิมที่ระบุ' }
    }
    throw error
  }

  revalidatePath('/')
  return { ok: true, createdCount: links.length + files.length }
}
