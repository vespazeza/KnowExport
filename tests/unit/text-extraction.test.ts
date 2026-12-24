import { describe, expect, test } from 'vitest'
import ExcelJS from 'exceljs'
import { extractExcelText } from '@/lib/text-extraction/excel'
import { extractWordText } from '@/lib/text-extraction/word'

describe('extractExcelText', () => {
  test('preserves sheet name and cell reference inline', async () => {
    const wb = new ExcelJS.Workbook()
    const sheet = wb.addWorksheet('อัตราค่าธรรมเนียม')
    sheet.getCell('B2').value = 'สินค้าเกษตร'
    const buffer = Buffer.from(await wb.xlsx.writeBuffer())
    const text = await extractExcelText(buffer)
    expect(text).toContain('[อัตราค่าธรรมเนียม!B2]')
    expect(text).toContain('สินค้าเกษตร')
  })

  test('renders formula results and rich text as real text, not [object Object]', async () => {
    const wb = new ExcelJS.Workbook()
    const sheet = wb.addWorksheet('S')
    sheet.getCell('A1').value = { formula: 'SUM(1,2)', result: 500 }
    sheet.getCell('A2').value = { richText: [{ text: 'ค่าธรรมเนียม ' }, { text: '500 บาท' }] }
    const buffer = Buffer.from(await wb.xlsx.writeBuffer())
    const text = await extractExcelText(buffer)
    expect(text).toContain('500')
    expect(text).toContain('ค่าธรรมเนียม 500 บาท')
    expect(text).not.toContain('[object Object]')
  })

  test('truncates past the character cap with a visible note', async () => {
    const wb = new ExcelJS.Workbook()
    const sheet = wb.addWorksheet('S')
    for (let i = 1; i <= 5000; i++) sheet.getCell(`A${i}`).value = 'x'.repeat(30)
    const buffer = Buffer.from(await wb.xlsx.writeBuffer())
    const text = await extractExcelText(buffer)
    expect(text).toContain('ตัดข้อความส่วนที่เหลือ')
    expect(text.length).toBeLessThan(150_000)
  })
})

describe('extractWordText', () => {
  test('rejects a non-docx buffer with a clear error, not a crash', async () => {
    await expect(extractWordText(Buffer.from('not a docx'))).rejects.toThrow()
  })
})
