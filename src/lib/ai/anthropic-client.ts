import Anthropic from '@anthropic-ai/sdk'
import type { AIAnalysisInput, AIClient } from './types'

type MessagesClient = Pick<Anthropic, 'messages'>

const DOCUMENT_START = '<<<เริ่มต้นเอกสาร>>>'
const DOCUMENT_END = '<<<จบเอกสาร>>>'

export class AnthropicClient implements AIClient {
  private client: MessagesClient

  constructor(client?: MessagesClient) {
    this.client = client ?? new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
  }

  async analyze(input: AIAnalysisInput, prompt: string): Promise<string> {
    const content: Anthropic.Messages.ContentBlockParam[] =
      input.kind === 'pdf'
        ? [
            {
              type: 'document',
              source: { type: 'base64', media_type: 'application/pdf', data: input.buffer.toString('base64') },
            },
            { type: 'text', text: prompt },
          ]
        : [{ type: 'text', text: `${prompt}\n${DOCUMENT_START}\n${input.text}\n${DOCUMENT_END}` }]

    const response = await this.client.messages.create({
      model: process.env.ANTHROPIC_MODEL!,
      max_tokens: 16_000,
      messages: [{ role: 'user', content }],
    })

    if (response.stop_reason === 'max_tokens') {
      throw new Error('ผลวิเคราะห์ยาวเกินกว่าที่โมเดลตอบได้ในครั้งเดียว')
    }

    const textBlock = response.content.find((block) => block.type === 'text')
    return textBlock?.text ?? ''
  }
}
