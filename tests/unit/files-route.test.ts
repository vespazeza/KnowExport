import { createHmac } from 'node:crypto'
import { getServerSession } from 'next-auth'
import { describe, expect, test, vi, beforeEach } from 'vitest'
import { GET } from '@/app/api/files/[...key]/route'

vi.mock('next-auth', () => ({ getServerSession: vi.fn() }))
vi.mock('@/lib/auth', () => ({ authOptions: {} }))

const { getObjectMock } = vi.hoisted(() => ({ getObjectMock: vi.fn() }))
vi.mock('@/lib/storage', () => ({ getStorage: () => ({ getObject: getObjectMock }) }))

const { findFirstMock } = vi.hoisted(() => ({ findFirstMock: vi.fn() }))
vi.mock('@/lib/prisma', () => ({ prisma: { fileAsset: { findFirst: findFirstMock } } }))

function validSig(key: string, exp: number): string {
  return createHmac('sha256', process.env.FILE_SIGNING_SECRET ?? '')
    .update(`${key}:${exp}`)
    .digest('hex')
}

describe('GET /api/files/[...key]', () => {
  beforeEach(() => {
    vi.mocked(getServerSession).mockReset()
    getObjectMock.mockReset()
    findFirstMock.mockReset()
    findFirstMock.mockResolvedValue({ mime: 'text/plain', filename: 'b.txt' })
    getObjectMock.mockResolvedValue(Buffer.from('hello'))
  })

  test('rejects a request with no session, even with a valid signature', async () => {
    vi.mocked(getServerSession).mockResolvedValue(null)
    const exp = 9999999999
    const res = await GET(new Request(`http://x/api/files/a/b.txt?exp=${exp}&sig=${validSig('a/b.txt', exp)}`))
    expect(res.status).toBe(401)
  })

  test('rejects an expired signature', async () => {
    vi.mocked(getServerSession).mockResolvedValue({ user: { id: 'u1' } } as any)
    const expired = Math.floor(Date.now() / 1000) - 10
    const res = await GET(new Request(`http://x/api/files/a/b.txt?exp=${expired}&sig=${validSig('a/b.txt', expired)}`))
    expect(res.status).toBe(403)
  })

  test('rejects a tampered signature', async () => {
    vi.mocked(getServerSession).mockResolvedValue({ user: { id: 'u1' } } as any)
    const exp = Math.floor(Date.now() / 1000) + 60
    const res = await GET(new Request(`http://x/api/files/a/b.txt?exp=${exp}&sig=deadbeef`))
    expect(res.status).toBe(403)
  })

  test('serves the file when the session is valid and the signature checks out', async () => {
    vi.mocked(getServerSession).mockResolvedValue({ user: { id: 'u1' } } as any)
    const exp = Math.floor(Date.now() / 1000) + 60
    const res = await GET(new Request(`http://x/api/files/a/b.txt?exp=${exp}&sig=${validSig('a/b.txt', exp)}`))
    expect(res.status).toBe(200)
  })

  test('serves a PDF inline so it opens in the browser instead of downloading', async () => {
    findFirstMock.mockResolvedValue({ mime: 'application/pdf', filename: 'doc.pdf' })
    vi.mocked(getServerSession).mockResolvedValue({ user: { id: 'u1' } } as any)
    const exp = Math.floor(Date.now() / 1000) + 60
    const res = await GET(new Request(`http://x/api/files/a/doc.pdf?exp=${exp}&sig=${validSig('a/doc.pdf', exp)}`))
    expect(res.headers.get('content-disposition')).toMatch(/^inline;/)
  })

  test('still downloads non-PDF files as an attachment', async () => {
    findFirstMock.mockResolvedValue({ mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', filename: 'doc.docx' })
    vi.mocked(getServerSession).mockResolvedValue({ user: { id: 'u1' } } as any)
    const exp = Math.floor(Date.now() / 1000) + 60
    const res = await GET(new Request(`http://x/api/files/a/doc.docx?exp=${exp}&sig=${validSig('a/doc.docx', exp)}`))
    expect(res.headers.get('content-disposition')).toMatch(/^attachment;/)
  })
})
