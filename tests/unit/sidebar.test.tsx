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

  test('always shows the settings link — topic management has no role restriction', () => {
    render(<Sidebar activePath="/" />)
    expect(screen.getByRole('link', { name: 'ตั้งค่า' })).toBeInTheDocument()
  })
})
