import { assertPublicHost } from '@/lib/url-safety'

const MAX_BODY_BYTES = 64 * 1024
const MAX_REDIRECTS = 5
const FETCH_TIMEOUT_MS = 5000

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  '#39': "'",
  apos: "'",
}

function decodeEntities(text: string): string {
  return text.replace(/&(#\d+|#x[0-9a-f]+|[a-z0-9]+);/gi, (match, entity: string) => {
    if (entity.startsWith('#x')) {
      return String.fromCodePoint(parseInt(entity.slice(2), 16))
    }
    if (entity.startsWith('#')) {
      return String.fromCodePoint(parseInt(entity.slice(1), 10))
    }
    return NAMED_ENTITIES[entity.toLowerCase()] ?? match
  })
}

function extractTitle(html: string): string | null {
  const match = /<title[^>]*>([^<]*)<\/title>/i.exec(html)
  if (!match) return null
  const title = decodeEntities(match[1]).trim()
  return title.length > 0 ? title : null
}

async function fetchChecked(url: URL): Promise<Response> {
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error(`unsupported protocol: ${url.protocol}`)
  }
  await assertPublicHost(url.hostname)
  return fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) })
}

export async function fetchLinkTitle(rawUrl: string): Promise<string | null> {
  try {
    let url = new URL(rawUrl)

    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const response = await fetchChecked(url)

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('Location')
        if (!location) return null
        url = new URL(location, url)
        continue
      }

      if (!response.ok) return null

      const reader = response.body?.getReader()
      if (!reader) {
        const text = await response.text()
        return extractTitle(text.slice(0, MAX_BODY_BYTES))
      }

      const chunks: Uint8Array[] = []
      let received = 0
      while (received < MAX_BODY_BYTES) {
        const { done, value } = await reader.read()
        if (done) break
        chunks.push(value)
        received += value.length
      }
      await reader.cancel().catch(() => {})
      const html = Buffer.concat(chunks.map((c) => Buffer.from(c))).toString('utf8')
      return extractTitle(html)
    }

    return null
  } catch {
    return null
  }
}
