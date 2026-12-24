import { render, screen } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import Sidebar from '@/components/Sidebar'

describe('Sidebar', () => {
  test.each([
    ['/', 'คลังข้อมูล'],
    ['/add', 'เพิ่มข้อมูล'],
    ['/review/123', 'ตรวจสรุป'],
    ['/develop', 'สิ่งที่ต้องพัฒนา'],
    ['/publish/999', 'สื่อประชาสัมพันธ์'],
    ['/history', 'ประวัติ'],
  ])('marks %s active on the %s link', (path, label) => {
    render(<Sidebar activePath={path} />)
    expect(screen.getByRole('link', { name: label })).toHaveAttribute('aria-current', 'page')
  })

  test('renders a provided logo above the nav links', () => {
    render(<Sidebar activePath="/" logo={<div data-testid="logo-slot">logo</div>} />)
    expect(screen.getByTestId('logo-slot')).toBeInTheDocument()
  })

  test('shows the settings link for an ADMIN but not for other roles', () => {
    render(<Sidebar activePath="/" role="ADMIN" />)
    expect(screen.getByRole('link', { name: 'ตั้งค่า' })).toBeInTheDocument()
  })

  test.each(['STAFF', 'REVIEWER'] as const)('hides the settings link for role %s', (role) => {
    render(<Sidebar activePath="/" role={role} />)
    expect(screen.queryByRole('link', { name: 'ตั้งค่า' })).not.toBeInTheDocument()
  })

  test('hides the settings link when no role is given', () => {
    render(<Sidebar activePath="/" />)
    expect(screen.queryByRole('link', { name: 'ตั้งค่า' })).not.toBeInTheDocument()
  })
})
