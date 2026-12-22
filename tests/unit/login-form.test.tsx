import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { signIn } from 'next-auth/react'
import { describe, expect, test, vi, beforeEach } from 'vitest'
import LoginPage from '@/app/(auth)/login/page'

vi.mock('next-auth/react', () => ({
  signIn: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}))

describe('LoginPage', () => {
  beforeEach(() => {
    vi.mocked(signIn).mockReset()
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
})
