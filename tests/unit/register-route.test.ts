import { describe, expect, test, vi, beforeEach } from 'vitest'
import { POST } from '@/app/api/auth/register/route'

const { recordAuditMock } = vi.hoisted(() => ({ recordAuditMock: vi.fn() }))
vi.mock('@/lib/audit', () => ({ recordAudit: recordAuditMock }))

const { registerUserMock } = vi.hoisted(() => ({ registerUserMock: vi.fn() }))
vi.mock('@/lib/register', async () => {
  const actual = await vi.importActual<typeof import('@/lib/register')>('@/lib/register')
  return { ...actual, registerUser: registerUserMock }
})

function jsonRequest(body: unknown) {
  return new Request('http://localhost/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

describe('POST /api/auth/register', () => {
  beforeEach(() => {
    recordAuditMock.mockReset()
    registerUserMock.mockReset()
  })

  test('rejects invalid input with 400 before touching the database', async () => {
    const response = await POST(jsonRequest({ name: '', email: 'not-gmail@hotmail.com', password: 'x', confirmPassword: 'y' }))
    expect(response.status).toBe(400)
    expect(registerUserMock).not.toHaveBeenCalled()
  })

  test('returns 409 when registerUser reports EMAIL_TAKEN', async () => {
    registerUserMock.mockResolvedValueOnce({ ok: false, error: 'EMAIL_TAKEN' })
    const response = await POST(jsonRequest({ name: 'ทดสอบ', email: 'a@gmail.com', password: 'password1', confirmPassword: 'password1' }))
    expect(response.status).toBe(409)
    expect(recordAuditMock).not.toHaveBeenCalled()
  })

  test('creates the user, audits it, and returns 201', async () => {
    registerUserMock.mockResolvedValueOnce({ ok: true, userId: 'new-user-id' })
    const response = await POST(jsonRequest({ name: 'ทดสอบ', email: 'a@gmail.com', password: 'password1', confirmPassword: 'password1' }))
    expect(response.status).toBe(201)
    expect(recordAuditMock).toHaveBeenCalledWith({ userId: 'new-user-id', action: 'สมัครสมาชิก' })
  })

  test('ignores an injected role field — registerUser is never called with one', async () => {
    registerUserMock.mockResolvedValueOnce({ ok: true, userId: 'new-user-id' })
    await POST(jsonRequest({ name: 'ทดสอบ', email: 'a@gmail.com', password: 'password1', confirmPassword: 'password1', role: 'ADMIN' }))
    expect(registerUserMock).toHaveBeenCalledWith(expect.anything(), expect.not.objectContaining({ role: expect.anything() }))
  })

  test('returns 400 for a malformed JSON body instead of throwing', async () => {
    const response = await POST(new Request('http://localhost/api/auth/register', { method: 'POST', body: 'not json' }))
    expect(response.status).toBe(400)
    expect(registerUserMock).not.toHaveBeenCalled()
  })

  test('still returns 201 when the audit insert fails — the user was already created', async () => {
    registerUserMock.mockResolvedValueOnce({ ok: true, userId: 'new-user-id' })
    recordAuditMock.mockRejectedValueOnce(new Error('audit db down'))
    const response = await POST(jsonRequest({ name: 'ทดสอบ', email: 'a@gmail.com', password: 'password1', confirmPassword: 'password1' }))
    expect(response.status).toBe(201)
  })
})
