import { fireEvent, render, screen, waitFor } from '@testing-library/react'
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
      firstFileItemId: null,
    })
    render(<AddForm topics={topics} />)

    const button = screen.getAllByRole('button', { name: 'บันทึกอย่างเดียว' })[0]
    await userEvent.click(button)

    expect(await screen.findByText('ตัวอย่างลิงก์')).toBeInTheDocument()
    expect(screen.getByText(/KB-2569-0001/)).toBeInTheDocument()
    expect(push).not.toHaveBeenCalled()
  })

  test('navigates to the new file item\'s review page when "บันทึกและวิเคราะห์ไฟล์" succeeds', async () => {
    vi.mocked(submitAdd).mockResolvedValueOnce({
      ok: true,
      createdCount: 1,
      items: [{ regNo: 'KB-2569-0002', title: 'a', type: 'PDF', topicName: 'หัวข้อ 1' }],
      firstFileItemId: 'item-1',
    })
    render(<AddForm topics={topics} />)

    const button = screen.getAllByRole('button', { name: 'บันทึกและวิเคราะห์ไฟล์' })[0]
    await userEvent.click(button)

    await waitFor(() => expect(push).toHaveBeenCalledWith('/review/item-1'))
  })

  test('removes a line from the textarea when its "ลบ" button is clicked', async () => {
    vi.mocked(checkLinks).mockImplementation(async (raw) =>
      raw
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
        .map((host) => ({ host, ok: true, note: 'ลิงก์ใหม่' }))
    )
    const user = userEvent.setup()
    render(<AddForm topics={topics} />)

    const textarea = screen.getByLabelText('หนึ่งบรรทัดต่อหนึ่งรายการ ใส่ลิงก์หรือข้อความอื่นก็ได้ ระบบเทียบให้ว่าเคยเก็บแล้วหรือยัง')
    // A single fireEvent.change (vs. char-by-char userEvent.type) sets the
    // final value in one onChange, so exactly one debounced checkLinks call
    // gets scheduled — typing keystroke-by-keystroke under real timers can
    // let more than one in-flight call resolve out of order under load,
    // which is a pre-existing race in the debounce effect, not something
    // this test is meant to exercise.
    fireEvent.change(textarea, { target: { value: 'https://a.example.com\nhttps://b.example.com' } })

    expect(await screen.findByText('https://a.example.com', { selector: 'span' })).toBeInTheDocument()
    expect(screen.getByText('https://b.example.com', { selector: 'span' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'ลบ https://a.example.com' }))

    await waitFor(() => expect(screen.queryByText('https://a.example.com', { selector: 'span' })).not.toBeInTheDocument())
    // Scoped to the preview <span> — once only "https://b.example.com" is
    // left, the textarea's own value also happens to equal that string, so
    // an unscoped getByText would (correctly) complain about matching both.
    expect(screen.getByText('https://b.example.com', { selector: 'span' })).toBeInTheDocument()
    expect(textarea).toHaveValue('https://b.example.com')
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
