import { fileTypeFromBuffer } from 'file-type'
import type { ItemType } from '@prisma/client'

const MIME_TO_ITEM_TYPE: Record<string, ItemType> = {
  'application/pdf': 'PDF',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'WORD',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'EXCEL',
}

// Legacy .doc/.xls share one CFB (Compound File Binary) magic signature —
// file-type reports both as `application/x-cfb`. Disambiguate by looking
// for the distinguishing top-level stream name CFB directory entries store
// as UTF-16LE. This is a substring scan, not a structural OLE parse: good
// enough to tell "Word" from "Excel" from "neither", not a full parser.
function disambiguateCfb(buffer: Buffer): { itemType: ItemType; mime: string } | null {
  const text = buffer.toString('utf16le')
  if (text.includes('WordDocument')) return { itemType: 'WORD', mime: 'application/msword' }
  if (text.includes('Workbook') || text.includes('Book')) {
    return { itemType: 'EXCEL', mime: 'application/vnd.ms-excel' }
  }
  return null
}

export async function detectFileType(
  buffer: Buffer
): Promise<{ itemType: ItemType; mime: string } | null> {
  if (buffer.length === 0) return null

  const detected = await fileTypeFromBuffer(buffer)
  if (!detected) return null

  if (detected.mime === 'application/x-cfb') {
    return disambiguateCfb(buffer)
  }

  const itemType = MIME_TO_ITEM_TYPE[detected.mime]
  return itemType ? { itemType, mime: detected.mime } : null
}
