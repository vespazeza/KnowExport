import type { AIAnalysisInput, AIClient } from './types'

const PDF_PLACEHOLDER_TEXT =
  'เอกสาร PDF ตัวอย่างสำหรับไดรเวอร์จำลอง (fake driver ไม่อ่านไฟล์ PDF จริง) เนื้อหานี้ใช้สำหรับทดสอบเท่านั้น'

export class FakeAIClient implements AIClient {
  async analyze(input: AIAnalysisInput): Promise<string> {
    const fullText = input.kind === 'pdf' ? PDF_PLACEHOLDER_TEXT : input.text
    const sourceQuote = fullText.slice(0, 40)

    return JSON.stringify({
      short_text: 'สรุปตัวอย่างจากไดรเวอร์จำลอง (fake driver)',
      points: [
        {
          heading: 'หัวข้อตัวอย่าง',
          text: 'เนื้อหาตัวอย่างจากไดรเวอร์จำลอง',
          clause_ref: 'ข้อ 1',
          source_quote: sourceQuote,
        },
      ],
      not_found: [],
      full_text: fullText,
      suggested_topic: null,
    })
  }
}
