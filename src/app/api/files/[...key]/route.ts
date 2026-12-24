import { createHmac, timingSafeEqual } from 'node:crypto'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { getStorage } from '@/lib/storage'
import { prisma } from '@/lib/prisma'
import { getFileSigningSecret } from '@/lib/file-signing'

function expectedSignature(key: string, exp: string): string {
  return createHmac('sha256', getFileSigningSecret())
    .update(`${key}:${exp}`)
    .digest('hex')
}

function signatureMatches(key: string, exp: string, sig: string): boolean {
  const expected = Buffer.from(expectedSignature(key, exp), 'hex')
  const given = Buffer.from(sig, 'hex')
  if (expected.length !== given.length) return false
  return timingSafeEqual(expected, given)
}

export async function GET(request: Request): Promise<Response> {
  const session = await getServerSession(authOptions)
  if (!session) {
    return new Response(null, { status: 401 })
  }

  const url = new URL(request.url)
  const key = decodeURIComponent(url.pathname.replace(/^\/api\/files\//, ''))
  const exp = url.searchParams.get('exp') ?? ''
  const sig = url.searchParams.get('sig') ?? ''

  if (!sig || !signatureMatches(key, exp, sig)) {
    return new Response(null, { status: 403 })
  }

  const now = Math.floor(Date.now() / 1000)
  if (Number(exp) <= now) {
    return new Response(null, { status: 403 })
  }

  const fileAsset = await prisma.fileAsset.findFirst({ where: { storageKey: key } })
  const body = await getStorage().getObject(key)
  const mime = fileAsset?.mime ?? 'application/octet-stream'
  // PDFs render natively in a browser tab — serve those inline so "view
  // file" opens the document instead of triggering a download. Word/Excel
  // have no in-browser viewer, so those still download as before.
  const disposition = mime === 'application/pdf' ? 'inline' : 'attachment'

  return new Response(new Uint8Array(body), {
    status: 200,
    headers: {
      'Content-Type': mime,
      'Content-Disposition': `${disposition}; filename="${fileAsset?.filename ?? 'download'}"`,
    },
  })
}
