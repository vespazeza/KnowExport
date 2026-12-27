import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import ReviewView from '@/components/ReviewView'
import { updateItemTopic } from '@/app/(app)/review/[id]/actions'

vi.mock('@/app/(app)/review/[id]/actions', () => ({
  updateSummary: vi.fn(),
  updateItemTopic: vi.fn(),
  togglePointVerified: vi.fn(),
  retryAnalysis: vi.fn(),
}))

const baseProps = {
  item: { id: 'i1', regNo: 'KB-2569-0001', title: 'เรื่องทดสอบ', status: 'PENDING_REVIEW' as const, analysisError: null },
  extractedText: 'ข้อ 1 ผู้ส่งออกต้องขึ้นทะเบียนก่อน ข้อ 2 ยื่นผ่านระบบ',
  topics: [
    { id: 't1', name: 'ข่าวสารและประกาศกองทุน' },
    { id: 't2', name: 'เงื่อนไขและกระบวนการเคลม' },
  ],
  currentTopicId: 't1',
  suggestedTopic: null,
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

test('does not show an AI suggestion banner when there is none, or it matches the current topic', () => {
  render(<ReviewView {...baseProps} />)
  expect(screen.queryByText(/AI แนะนำ/)).not.toBeInTheDocument()

  render(<ReviewView {...baseProps} suggestedTopic={{ id: 't1', name: 'ข่าวสารและประกาศกองทุน' }} />)
  expect(screen.queryByText(/AI แนะนำ/)).not.toBeInTheDocument()
})

test('shows an AI suggestion banner that applies the suggested topic on click', async () => {
  vi.mocked(updateItemTopic).mockReset()
  render(<ReviewView {...baseProps} suggestedTopic={{ id: 't2', name: 'เงื่อนไขและกระบวนการเคลม' }} />)

  // Scoped to <strong> — the same name also appears as a <select> <option>.
  expect(screen.getByText('เงื่อนไขและกระบวนการเคลม', { selector: 'strong' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'ใช้คำแนะนำนี้' }))

  expect(updateItemTopic).toHaveBeenCalledWith('i1', 't2')
  expect(screen.getByLabelText('ประเภทข้อมูล')).toHaveValue('t2')
  expect(screen.queryByText(/AI แนะนำ/)).not.toBeInTheDocument()
})

test('changing the topic dropdown directly saves the new topic', async () => {
  vi.mocked(updateItemTopic).mockReset()
  render(<ReviewView {...baseProps} />)

  await userEvent.selectOptions(screen.getByLabelText('ประเภทข้อมูล'), 't2')

  expect(updateItemTopic).toHaveBeenCalledWith('i1', 't2')
})
