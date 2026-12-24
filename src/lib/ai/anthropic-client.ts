import Anthropic from '@anthropic-ai/sdk'
import type { AIAnalysisInput, AIClient } from './types'

export class AnthropicClient implements AIClient {
  private client: Anthropic

  constructor() {
    this.client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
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
        : [{ type: 'text', text: prompt + input.text }]

    const response = await this.client.messages.create({
      model: process.env.ANTHROPIC_MODEL!,
      max_tokens: 8192,
      messages: [{ role: 'user', content }],
    })

    const textBlock = response.content.find((block) => block.type === 'text')
    return textBlock?.text ?? ''
  }
}
