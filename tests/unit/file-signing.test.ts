import { afterEach, describe, expect, test, vi } from 'vitest'
import { getFileSigningSecret } from '@/lib/file-signing'

describe('getFileSigningSecret', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  test('returns the configured secret', () => {
    vi.stubEnv('FILE_SIGNING_SECRET', 'a-real-secret')
    expect(getFileSigningSecret()).toBe('a-real-secret')
  })

  test('throws loudly instead of silently signing with an empty key when unset', () => {
    vi.stubEnv('FILE_SIGNING_SECRET', '')
    expect(() => getFileSigningSecret()).toThrow(/FILE_SIGNING_SECRET/)
  })
})
