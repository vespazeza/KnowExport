import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, test, vi, beforeEach } from 'vitest'
import RegisterPage from '@/app/(auth)/register/page'

const { push } = vi.hoisted(() => ({ push: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }))

describe('RegisterPage', () => {
  beforeEach(() => {
    push.mockReset()
    vi.stubGlobal('fetch', vi.fn())
  })

  async function fillValidForm() {
    await userEvent.type(screen.getByLabelText('ชื่อ-นามสกุล'), 'ทดสอบ ระบบ')
    await userEvent.type(screen.getByLabelText('อีเมล'), 'a@gmail.com')
    await userEvent.type(screen.getByLabelText('รหัสผ่าน'), 'password1')
    await userEvent.type(screen.getByLabelText('ยืนยันรหัสผ่าน'), 'password1')
  }

  test('submit is disabled until all fields are filled', () => {
    render(<RegisterPage />)
    expect(screen.getByRole('button', { name: 'สมัครสมาชิก' })).toBeDisabled()
  })

  test('redirects to /login?registered=1 on success', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 201 }))
    render(<RegisterPage />)
    await fillValidForm()
    await userEvent.click(screen.getByRole('button', { name: 'สมัครสมาชิก' }))
    expect(push).toHaveBeenCalledWith('/login?registered=1')
  })

  test('shows the server error message when the email is already registered', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ error: 'อีเมลนี้ถูกใช้สมัครแล้ว' }), { status: 409 })
    )
    render(<RegisterPage />)
    await fillValidForm()
    await userEvent.click(screen.getByRole('button', { name: 'สมัครสมาชิก' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('อีเมลนี้ถูกใช้สมัครแล้ว')
    expect(push).not.toHaveBeenCalled()
  })

  test('recovers with a fallback error when the network request itself fails', async () => {
    vi.mocked(fetch).mockRejectedValueOnce(new Error('network down'))
    render(<RegisterPage />)
    await fillValidForm()
    await userEvent.click(screen.getByRole('button', { name: 'สมัครสมาชิก' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('เกิดข้อผิดพลาด กรุณาลองใหม่')
    expect(screen.getByRole('button', { name: 'สมัครสมาชิก' })).not.toBeDisabled()
  })

  test('recovers with a fallback error when the error response body is not JSON', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(new Response('internal error', { status: 500 }))
    render(<RegisterPage />)
    await fillValidForm()
    await userEvent.click(screen.getByRole('button', { name: 'สมัครสมาชิก' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('เกิดข้อผิดพลาด กรุณาลองใหม่')
    expect(screen.getByRole('button', { name: 'สมัครสมาชิก' })).not.toBeDisabled()
  })
})
