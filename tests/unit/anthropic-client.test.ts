import { describe, expect, test, vi } from 'vitest'
import { AnthropicClient } from '@/lib/ai/anthropic-client'

describe('AnthropicClient', () => {
  test('wraps document text in boundary markers for a text input', async () => {
    const create = vi.fn().mockResolvedValue({ content: [{ type: 'text', text: '{}' }], stop_reason: 'end_turn' })
    const client = new AnthropicClient({ messages: { create } } as any)

    await client.analyze({ kind: 'text', text: 'เนื้อหาเอกสาร' }, 'คำสั่ง')

    const sentText = create.mock.calls[0][0].messages[0].content[0].text
    expect(sentText).toContain('<<<เริ่มต้นเอกสาร>>>')
    expect(sentText).toContain('<<<จบเอกสาร>>>')
    expect(sentText.indexOf('<<<เริ่มต้นเอกสาร>>>')).toBeLessThan(sentText.indexOf('เนื้อหาเอกสาร'))
  })

  test('throws a clear error when the model is cut off by max_tokens', async () => {
    const create = vi.fn().mockResolvedValue({ content: [{ type: 'text', text: '{"short_text"' }], stop_reason: 'max_tokens' })
    const client = new AnthropicClient({ messages: { create } } as any)

    await expect(client.analyze({ kind: 'text', text: 'x' }, 'p')).rejects.toThrow(/ยาวเกินกว่า/)
  })
})
