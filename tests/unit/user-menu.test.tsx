import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { signOut } from 'next-auth/react'
import { describe, expect, test, vi, beforeEach } from 'vitest'
import UserMenu from '@/components/UserMenu'

vi.mock('next-auth/react', () => ({
  signOut: vi.fn(),
}))

describe('UserMenu', () => {
  beforeEach(() => {
    vi.mocked(signOut).mockReset()
  })

  test('shows the signed-in user name and Thai role label', () => {
    render(<UserMenu name="นภา" role="ADMIN" />)
    expect(screen.getByText('นภา')).toBeInTheDocument()
    expect(screen.getByText('ผู้ดูแล')).toBeInTheDocument()
  })

  test('signs out to /login when clicked', async () => {
    render(<UserMenu name="นภา" role="STAFF" />)
    await userEvent.click(screen.getByRole('button', { name: 'ออกจากระบบ' }))
    expect(signOut).toHaveBeenCalledWith({ callbackUrl: '/login' })
  })
})
