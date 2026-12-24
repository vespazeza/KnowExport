import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import ReviewView from '@/components/ReviewView'

vi.mock('@/app/(app)/review/[id]/actions', () => ({
  updateSummary: vi.fn(),
  togglePointVerified: vi.fn(),
  retryAnalysis: vi.fn(),
}))

const baseProps = {
  item: { id: 'i1', regNo: 'KB-2569-0001', title: 'เรื่องทดสอบ', status: 'PENDING_REVIEW' as const, analysisError: null },
  extractedText: 'ข้อ 1 ผู้ส่งออกต้องขึ้นทะเบียนก่อน ข้อ 2 ยื่นผ่านระบบ',
  summary: { id: 's1', shortText: 'สรุป', notFound: ['ค่าธรรมเนียม'] },
  points: [
    { id: 'p1', heading: 'ต้องทำอะไร', text: 'ขึ้นทะเบียนก่อน', clauseRef: 'ข้อ 1', sourceQuote: 'ผู้ส่งออกต้องขึ้นทะเบียนก่อน', verifiedAt: null },
  ],
}

test('highlights the matching source quote when "ดูข้อ" is clicked', async () => {
  render(<ReviewView {...baseProps} />)
  await userEvent.click(screen.getByRole('button', { name: /ดูข้อ 1/ }))
  expect(screen.getByText('ผู้ส่งออกต้องขึ้นทะเบียนก่อน').tagName).toBe('MARK')
})

test('disables create-media until every point is verified', () => {
  render(<ReviewView {...baseProps} />)
  expect(screen.getByRole('button', { name: /ตรวจให้ครบก่อนสร้างสื่อ/ })).toBeDisabled()
})

test('shows a distinct empty state and keeps create-media disabled when there are zero points', () => {
  render(<ReviewView {...baseProps} points={[]} />)
  expect(screen.getByText(/ไม่มีสาระสำคัญ/)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /ตรวจให้ครบก่อนสร้างสื่อ/ })).toBeDisabled()
})
