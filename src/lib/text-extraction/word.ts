import mammoth from 'mammoth'

const MAX_EXTRACTED_CHARS = 100_000
const TRUNCATION_NOTE = '\n\n[ตัดข้อความส่วนที่เหลือเนื่องจากยาวเกินไป]'

export async function extractWordText(buffer: Buffer): Promise<string> {
  const { value } = await mammoth.extractRawText({ buffer })

  if (value.length > MAX_EXTRACTED_CHARS) {
    return value.slice(0, MAX_EXTRACTED_CHARS) + TRUNCATION_NOTE
  }

  return value
}
