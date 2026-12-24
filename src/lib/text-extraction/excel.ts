import ExcelJS from 'exceljs'

const MAX_EXTRACTED_CHARS = 100_000
const TRUNCATION_NOTE = '\n\n[ตัดข้อความส่วนที่เหลือเนื่องจากยาวเกินไป]'

export async function extractExcelText(buffer: Buffer): Promise<string> {
  const workbook = new ExcelJS.Workbook()
  // exceljs's own nested @types/node (pulled in transitively via its
  // fast-csv dependency) resolves to a different, older `Buffer` type than
  // the root project's — TypeScript sees these as structurally
  // incompatible even though they're the same class at runtime. Cast
  // across that duplicate-types boundary rather than chasing the
  // dependency tree (see the Phase 3 plan's Task 1 ledger ruling).
  await workbook.xlsx.load(buffer as unknown as Parameters<typeof workbook.xlsx.load>[0])

  const lines: string[] = []

  workbook.eachSheet((worksheet) => {
    worksheet.eachRow((row) => {
      row.eachCell({ includeEmpty: false }, (cell) => {
        // cell.value is the raw model (a formula/result object, a
        // rich-text run array, a hyperlink object, ...) — stringifying it
        // directly produces "[object Object]" for anything but a plain
        // scalar. cell.text is exceljs's own rendered display string and
        // handles all of those cases correctly.
        if (cell.value === null || cell.value === undefined || cell.text === '') return
        lines.push(`[${worksheet.name}!${cell.address}] ${cell.text}`)
      })
    })
  })

  const text = lines.join('\n')

  if (text.length > MAX_EXTRACTED_CHARS) {
    return text.slice(0, MAX_EXTRACTED_CHARS) + TRUNCATION_NOTE
  }

  return text
}
