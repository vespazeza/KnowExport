// @vitest-environment node
import { describe, expect, test, vi, beforeEach } from 'vitest'

describe('getAIClient', () => {
  beforeEach(() => vi.resetModules())

  test('defaults to the fake client when AI_DRIVER is unset', async () => {
    vi.stubEnv('AI_DRIVER', '')
    const { getAIClient } = await import('@/lib/ai')
    const { FakeAIClient } = await import('@/lib/ai/fake-client')
    expect(getAIClient()).toBeInstanceOf(FakeAIClient)
  })

  test('selects the anthropic client when AI_DRIVER=anthropic', async () => {
    vi.stubEnv('AI_DRIVER', 'anthropic')
    vi.stubEnv('ANTHROPIC_API_KEY', 'test-key')
    const { getAIClient } = await import('@/lib/ai')
    const { AnthropicClient } = await import('@/lib/ai/anthropic-client')
    expect(getAIClient()).toBeInstanceOf(AnthropicClient)
  })
})
