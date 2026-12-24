import { AnthropicClient } from './anthropic-client'
import { FakeAIClient } from './fake-client'
import type { AIClient } from './types'

export type { AIClient, AIAnalysisInput } from './types'

export function getAIClient(): AIClient {
  if (process.env.AI_DRIVER === 'anthropic') {
    return new AnthropicClient()
  }

  return new FakeAIClient()
}
