import { afterEach, describe, expect, test, vi } from 'vitest'
import { fetchLinkTitle } from '@/lib/link-metadata'

describe('fetchLinkTitle', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  test('extracts the <title> from a successful response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        redirected: false,
        url: 'https://example.com/',
        text: () => Promise.resolve('<html><head><title>ตัวอย่างชื่อหน้า</title></head></html>'),
      })
    )
    expect(await fetchLinkTitle('https://example.com')).toBe('ตัวอย่างชื่อหน้า')
  })

  test('returns null, never throws, when the target resolves to an internal address', async () => {
    await expect(fetchLinkTitle('http://127.0.0.1/admin')).resolves.toBeNull()
  })

  test('returns null when fetch itself fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network error')))
    expect(await fetchLinkTitle('https://example.com')).toBeNull()
  })

  test('bounds each fetch with a timeout signal, so a hanging server cannot stall the request forever', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      redirected: false,
      url: 'https://example.com/',
      text: () => Promise.resolve('<title>t</title>'),
    })
    vi.stubGlobal('fetch', mockFetch)
    await fetchLinkTitle('https://example.com')
    expect(mockFetch).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ signal: expect.any(AbortSignal) }))
  })

  test('returns null when a public-looking URL redirects to an internal address', async () => {
    // First hop: example.com (public) responds with a redirect to a private target.
    // If the implementation ever lets the platform `fetch` auto-follow redirects,
    // or only re-checks the *final* URL's hostname, this test is the one that catches it.
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce({
        ok: false,
        status: 302,
        redirected: false,
        url: 'https://example.com/',
        headers: new Headers({ Location: 'http://169.254.169.254/latest/meta-data/' }),
      })
    )
    expect(await fetchLinkTitle('https://example.com/redirect-me')).toBeNull()
  })
})
