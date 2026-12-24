import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, test, vi, beforeEach } from 'vitest'
import LibraryView from '@/components/LibraryView'
import { deleteItemAction, searchItemsAction } from '@/app/(app)/search-action'
import type { ItemRow } from '@/lib/items'

vi.mock('@/app/(app)/search-action', () => ({
  searchItemsAction: vi.fn(),
  deleteItemAction: vi.fn(),
}))

function row(id: string, title: string): ItemRow {
  return {
    id,
    regNo: `KB-2568-000${id}`,
    type: 'LINK',
    title,
    url: `https://example.com/${id}`,
    agency: null,
    topicId: 't1',
    announcedAt: null,
    createdAt: new Date('2026-01-01'),
    replacesItemId: null,
    status: 'LINK_SAVED',
    createdById: 'u1',
    topic: { id: 't1', name: 'หัวข้อ 1' },
  } as unknown as ItemRow
}

describe('LibraryView', () => {
  beforeEach(() => {
    vi.mocked(searchItemsAction).mockReset()
    vi.mocked(deleteItemAction).mockReset()
  })

  test('loads the next page and appends rows, via a load-more control wired to the page parameter', async () => {
    // Keyed on the `page` argument, not call order: the component's own
    // mount-time debounced fetch (page 1) races the button-click's fetch
    // (page 2) under real timers, so a `mockResolvedValueOnce` queue would
    // flakily hand the page-2 response to whichever fetch happens to run
    // first.
    vi.mocked(searchItemsAction).mockImplementation(async (filters) =>
      filters.page === 2
        ? { rows: [row('2', 'รายการที่สอง')], total: 2 }
        : { rows: [row('1', 'รายการแรก')], total: 2 }
    )
    render(
      <LibraryView
        topics={[{ id: 't1', name: 'หัวข้อ 1', count: 2 }]}
        initialRows={[row('1', 'รายการแรก')]}
        initialTotal={2}
        pendingReview={null}
        pendingAnalysis={null}
        latestMedia={null}
        canDelete={false}
      />
    )

    const loadMore = screen.getByRole('button', { name: 'โหลดเพิ่ม' })
    await userEvent.click(loadMore)

    expect(await screen.findByText('รายการที่สอง')).toBeInTheDocument()
    expect(screen.getByText('รายการแรก')).toBeInTheDocument()
    expect(vi.mocked(searchItemsAction)).toHaveBeenCalledWith(expect.objectContaining({ page: 2 }))
    expect(screen.queryByRole('button', { name: 'โหลดเพิ่ม' })).not.toBeInTheDocument()
  })

  test('shows a clear error instead of crashing when the search action rejects', async () => {
    vi.mocked(searchItemsAction).mockRejectedValueOnce(new Error('db down'))
    render(
      <LibraryView
        topics={[{ id: 't1', name: 'หัวข้อ 1', count: 1 }]}
        initialRows={[row('1', 'รายการแรก')]}
        initialTotal={1}
        pendingReview={null}
        pendingAnalysis={null}
        latestMedia={null}
        canDelete={false}
      />
    )

    await userEvent.type(screen.getByLabelText('ค้นในคลัง'), 'x')
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/โหลดข้อมูลไม่สำเร็จ/))
  })

  test('filters by topic via a dropdown, not a row of toggle buttons', async () => {
    vi.mocked(searchItemsAction).mockResolvedValue({ rows: [row('1', 'รายการแรก')], total: 1 })
    render(
      <LibraryView
        topics={[
          { id: 't1', name: 'หัวข้อ 1', count: 1 },
          { id: 't2', name: 'หัวข้อ 2', count: 3 },
        ]}
        initialRows={[row('1', 'รายการแรก')]}
        initialTotal={1}
        pendingReview={null}
        pendingAnalysis={null}
        latestMedia={null}
        canDelete={false}
      />
    )

    const select = screen.getByLabelText('ประเภทข้อมูล') as HTMLSelectElement
    await userEvent.selectOptions(select, 't2')

    expect(select.value).toBe('t2')
    await waitFor(() =>
      expect(vi.mocked(searchItemsAction)).toHaveBeenCalledWith(expect.objectContaining({ topicId: 't2' }))
    )
  })

  test('hides the delete button when canDelete is false', () => {
    render(
      <LibraryView
        topics={[{ id: 't1', name: 'หัวข้อ 1', count: 1 }]}
        initialRows={[row('1', 'รายการแรก')]}
        initialTotal={1}
        pendingReview={null}
        pendingAnalysis={null}
        latestMedia={null}
        canDelete={false}
      />
    )
    expect(screen.queryByRole('button', { name: /ลบ/ })).not.toBeInTheDocument()
  })

  test('deletes a row after confirming, and does not call the action if the user cancels the confirm', async () => {
    vi.mocked(deleteItemAction).mockResolvedValue({ ok: true })
    const confirmSpy = vi.spyOn(window, 'confirm')
    confirmSpy.mockReturnValueOnce(false).mockReturnValueOnce(true)

    render(
      <LibraryView
        topics={[{ id: 't1', name: 'หัวข้อ 1', count: 1 }]}
        initialRows={[row('1', 'รายการแรก')]}
        initialTotal={1}
        pendingReview={null}
        pendingAnalysis={null}
        latestMedia={null}
        canDelete={true}
      />
    )

    const deleteButton = screen.getByRole('button', { name: 'ลบ รายการแรก' })
    await userEvent.click(deleteButton)
    expect(deleteItemAction).not.toHaveBeenCalled()
    expect(screen.getByText('รายการแรก')).toBeInTheDocument()

    await userEvent.click(deleteButton)
    expect(deleteItemAction).toHaveBeenCalledWith('1')
    await waitFor(() => expect(screen.queryByText('รายการแรก')).not.toBeInTheDocument())

    confirmSpy.mockRestore()
  })

  test('shows an error and keeps the row when the delete action fails', async () => {
    vi.mocked(deleteItemAction).mockResolvedValue({ ok: false, error: 'ไม่มีสิทธิ์ดำเนินการ' })
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true)

    render(
      <LibraryView
        topics={[{ id: 't1', name: 'หัวข้อ 1', count: 1 }]}
        initialRows={[row('1', 'รายการแรก')]}
        initialTotal={1}
        pendingReview={null}
        pendingAnalysis={null}
        latestMedia={null}
        canDelete={true}
      />
    )

    await userEvent.click(screen.getByRole('button', { name: 'ลบ รายการแรก' }))

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('ไม่มีสิทธิ์ดำเนินการ'))
    expect(screen.getByText('รายการแรก')).toBeInTheDocument()

    confirmSpy.mockRestore()
  })
})
