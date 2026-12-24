import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, test, vi, beforeEach } from 'vitest'
import AddForm from '@/components/AddForm'
import { checkLinks, submitAdd } from '@/app/(app)/add/actions'

const { push } = vi.hoisted(() => ({ push: vi.fn() }))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push }),
}))

vi.mock('@/app/(app)/add/actions', () => ({
  checkLinks: vi.fn().mockResolvedValue([]),
  submitAdd: vi.fn(),
}))

const topics = [{ id: 't1', name: 'หัวข้อ 1' }]

describe('AddForm', () => {
  beforeEach(() => {
    push.mockReset()
    vi.mocked(checkLinks).mockReset().mockResolvedValue([])
    vi.mocked(submitAdd).mockReset()
  })

  test('re-enables the submit buttons after submitAdd rejects, instead of leaving them stuck', async () => {
    vi.mocked(submitAdd).mockRejectedValueOnce(new Error('network down'))
    render(<AddForm topics={topics} />)

    const button = screen.getAllByRole('button', { name: 'บันทึกอย่างเดียว' })[0]
    await userEvent.click(button)

    expect(await screen.findByRole('alert')).toHaveTextContent(/เกิดข้อผิดพลาด/)
    expect(button).not.toBeDisabled()
  })

  test('shows what was just saved below the form, instead of navigating away', async () => {
    vi.mocked(submitAdd).mockResolvedValueOnce({
      ok: true,
      createdCount: 1,
      items: [{ regNo: 'KB-2569-0001', title: 'ตัวอย่างลิงก์', type: 'LINK', topicName: 'หัวข้อ 1' }],
    })
    render(<AddForm topics={topics} />)

    const button = screen.getAllByRole('button', { name: 'บันทึกอย่างเดียว' })[0]
    await userEvent.click(button)

    expect(await screen.findByText('ตัวอย่างลิงก์')).toBeInTheDocument()
    expect(screen.getByText(/KB-2569-0001/)).toBeInTheDocument()
    expect(push).not.toHaveBeenCalled()
  })

  test('does not crash with an unhandled rejection when the debounced link check fails', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    vi.mocked(checkLinks).mockRejectedValueOnce(new Error('network down'))
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    render(<AddForm topics={topics} />)

    await user.type(screen.getByLabelText('หนึ่งบรรทัดต่อหนึ่งรายการ ใส่ลิงก์หรือข้อความอื่นก็ได้ ระบบเทียบให้ว่าเคยเก็บแล้วหรือยัง'), 'https://example.com')
    await vi.advanceTimersByTimeAsync(400)
    vi.useRealTimers()
  })
})
