import { describe, expect, test } from 'vitest'
import { parseAnalysisResponse } from '@/lib/ai/schema'

describe('parseAnalysisResponse', () => {
  test('parses a well-formed response', () => {
    const raw = JSON.stringify({
      short_text: 'สรุปสั้น',
      points: [{ heading: 'หัวข้อ', text: 'เนื้อหา', clause_ref: 'ข้อ 1', source_quote: 'ต้นฉบับ' }],
      not_found: ['ค่าธรรมเนียม'],
      full_text: 'ต้นฉบับเต็ม',
    })
    expect(parseAnalysisResponse(raw)).toMatchObject({ short_text: 'สรุปสั้น' })
  })

  test('throws a clear error, not a raw ZodError, on malformed JSON', () => {
    expect(() => parseAnalysisResponse('not json at all')).toThrow(/ไม่สามารถอ่านผลวิเคราะห์ได้/)
  })

  test('throws a clear error when a required field is missing', () => {
    expect(() => parseAnalysisResponse(JSON.stringify({ short_text: 'x' }))).toThrow(/ไม่สามารถอ่านผลวิเคราะห์ได้/)
  })
})
