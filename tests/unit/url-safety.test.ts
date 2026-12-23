import { describe, expect, test } from 'vitest'
import { assertPublicHost, UnsafeUrlError } from '@/lib/url-safety'

describe('assertPublicHost', () => {
  test.each([
    '127.0.0.1',
    'localhost',
    '10.1.2.3',
    '172.16.0.5',
    '192.168.1.1',
    '169.254.169.254',
    '::1',
    'fd00::1',
    '0.0.0.0',
    '0.1.2.3',
    '::',
    '::ffff:127.0.0.1',
    '::ffff:10.1.2.3',
    '100.64.1.1',
  ])('rejects %s as an internal address', async (host) => {
    await expect(assertPublicHost(host)).rejects.toThrow(UnsafeUrlError)
  })

  test('allows a public address', async () => {
    await expect(assertPublicHost('93.184.216.34')).resolves.toBeUndefined() // example.com's IP, passed directly — no DNS needed for this case
  })
})
