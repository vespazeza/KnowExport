import { act, render, screen } from '@testing-library/react'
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

  test('enables submit when the browser autofills fields without firing React onChange', () => {
    // Same hydration-timing race as the register form: browser autofill on
    // page load can set an input's DOM value before React attaches its
    // listeners, so no input/change event ever reaches onChange and the
    // controlled state stays empty even though the field looks filled.
    render(<LoginPage />)
    const nativeSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')!.set!

    for (const label of ['อีเมล', 'รหัสผ่าน']) {
      const input = screen.getByLabelText(label) as HTMLInputElement
      nativeSetter.call(input, 'autofilled')
      const event = new Event('animationstart', { bubbles: true })
      Object.defineProperty(event, 'animationName', { value: 'onAutoFillStart' })
      act(() => {
        input.dispatchEvent(event)
      })
    }

    expect(screen.getByRole('button', { name: 'เข้าสู่ระบบ' })).not.toBeDisabled()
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

  test('pre-fills the email from localStorage when previously remembered', () => {
    localStorage.setItem('knowexport:rememberedEmail', 'remembered@x.com')
    render(<LoginPage />)
    expect(screen.getByLabelText('อีเมล')).toHaveValue('remembered@x.com')
    expect(screen.getByLabelText('จำอีเมลไว้ในเครื่องนี้')).toBeChecked()
    localStorage.clear()
  })

  test('remembers the email in localStorage on successful login when checked', async () => {
    vi.mocked(signIn).mockResolvedValueOnce({ error: null, ok: true, status: 200, url: null })
    render(<LoginPage />)
    await userEvent.type(screen.getByLabelText('อีเมล'), 'a@x.com')
    await userEvent.type(screen.getByLabelText('รหัสผ่าน'), 'secret')
    await userEvent.click(screen.getByLabelText('จำอีเมลไว้ในเครื่องนี้'))
    await userEvent.click(screen.getByRole('button', { name: 'เข้าสู่ระบบ' }))
    expect(localStorage.getItem('knowexport:rememberedEmail')).toBe('a@x.com')
    localStorage.clear()
  })

  test('clears any remembered email on successful login when left unchecked', async () => {
    localStorage.setItem('knowexport:rememberedEmail', 'old@x.com')
    vi.mocked(signIn).mockResolvedValueOnce({ error: null, ok: true, status: 200, url: null })
    render(<LoginPage />)
    await userEvent.clear(screen.getByLabelText('อีเมล'))
    await userEvent.type(screen.getByLabelText('อีเมล'), 'a@x.com')
    await userEvent.type(screen.getByLabelText('รหัสผ่าน'), 'secret')
    await userEvent.click(screen.getByLabelText('จำอีเมลไว้ในเครื่องนี้')) // uncheck the pre-filled "remembered" state
    await userEvent.click(screen.getByRole('button', { name: 'เข้าสู่ระบบ' }))
    expect(localStorage.getItem('knowexport:rememberedEmail')).toBeNull()
  })

  test('still renders the form when localStorage access throws', () => {
    const spy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(() => render(<LoginPage />)).not.toThrow()
    expect(screen.getByLabelText('อีเมล')).toHaveValue('')
    spy.mockRestore()
  })
})
