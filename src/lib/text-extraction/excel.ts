import ExcelJS from 'exceljs'

const MAX_EXTRACTED_CHARS = 100_000
const TRUNCATION_NOTE = '\n\n[ตัดข้อความส่วนที่เหลือเนื่องจากยาวเกินไป]'

export async function extractExcelText(buffer: Buffer): Promise<string> {
  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.load(buffer)

  const lines: string[] = []

  workbook.eachSheet((worksheet) => {
    worksheet.eachRow((row) => {
      row.eachCell({ includeEmpty: false }, (cell) => {
        if (cell.value === null || cell.value === undefined || cell.value === '') return
        lines.push(`[${worksheet.name}!${cell.address}] ${cell.value}`)
      })
    })
  })

  const text = lines.join('\n')

  if (text.length > MAX_EXTRACTED_CHARS) {
    return text.slice(0, MAX_EXTRACTED_CHARS) + TRUNCATION_NOTE
  }

  return text
}
