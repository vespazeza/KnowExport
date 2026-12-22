import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { signIn } from 'next-auth/react'
import { describe, expect, test, vi, beforeEach } from 'vitest'
import LoginPage from '@/app/(auth)/login/page'

vi.mock('next-auth/react', () => ({
  signIn: vi.fn(),
}))

const { push, useSearchParamsMock } = vi.hoisted(() => ({
  push: vi.fn(),
  useSearchParamsMock: vi.fn(() => new URLSearchParams()),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push }),
  useSearchParams: () => useSearchParamsMock(),
}))

describe('LoginPage', () => {
  beforeEach(() => {
    vi.mocked(signIn).mockReset()
    push.mockReset()
    useSearchParamsMock.mockReturnValue(new URLSearchParams())
  })

  test('shows the identical generic error for wrong password and unknown email', async () => {
    vi.mocked(signIn).mockResolvedValueOnce({ error: 'CredentialsSignin', ok: false, status: 401, url: null })
    render(<LoginPage />)
    await userEvent.type(screen.getByLabelText('อีเมล'), 'a@x.com')
    await userEvent.type(screen.getByLabelText('รหัสผ่าน'), 'wrong')
    await userEvent.click(screen.getByRole('button', { name: 'เข้าสู่ระบบ' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('อีเมลหรือรหัสผ่านไม่ถูกต้อง')
  })

  test('submit is disabled until both fields are filled', () => {
    render(<LoginPage />)
    expect(screen.getByRole('button', { name: 'เข้าสู่ระบบ' })).toBeDisabled()
  })

  test('redirects to a same-origin callbackUrl on success', async () => {
    useSearchParamsMock.mockReturnValue(new URLSearchParams('callbackUrl=/history'))
    vi.mocked(signIn).mockResolvedValueOnce({ error: null, ok: true, status: 200, url: null })
    render(<LoginPage />)
    await userEvent.type(screen.getByLabelText('อีเมล'), 'a@x.com')
    await userEvent.type(screen.getByLabelText('รหัสผ่าน'), 'secret')
    await userEvent.click(screen.getByRole('button', { name: 'เข้าสู่ระบบ' }))
    expect(push).toHaveBeenCalledWith('/history')
  })

  test('refuses an external callbackUrl (open-redirect guard)', async () => {
    useSearchParamsMock.mockReturnValue(new URLSearchParams('callbackUrl=https://evil.example/'))
    vi.mocked(signIn).mockResolvedValueOnce({ error: null, ok: true, status: 200, url: null })
    render(<LoginPage />)
    await userEvent.type(screen.getByLabelText('อีเมล'), 'a@x.com')
    await userEvent.type(screen.getByLabelText('รหัสผ่าน'), 'secret')
    await userEvent.click(screen.getByRole('button', { name: 'เข้าสู่ระบบ' }))
    expect(push).toHaveBeenCalledWith('/')
  })

  test('refuses a protocol-relative callbackUrl (//evil.example)', async () => {
    useSearchParamsMock.mockReturnValue(new URLSearchParams('callbackUrl=//evil.example'))
    vi.mocked(signIn).mockResolvedValueOnce({ error: null, ok: true, status: 200, url: null })
    render(<LoginPage />)
    await userEvent.type(screen.getByLabelText('อีเมล'), 'a@x.com')
    await userEvent.type(screen.getByLabelText('รหัสผ่าน'), 'secret')
    await userEvent.click(screen.getByRole('button', { name: 'เข้าสู่ระบบ' }))
    expect(push).toHaveBeenCalledWith('/')
  })
})
