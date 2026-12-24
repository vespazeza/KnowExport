import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, test, vi, beforeEach } from 'vitest'
import LibraryView from '@/components/LibraryView'
import { deleteItemAction, getFileViewUrlAction, searchItemsAction, updateItemAction } from '@/app/(app)/search-action'
import type { ItemRow } from '@/lib/items'

vi.mock('@/app/(app)/search-action', () => ({
  searchItemsAction: vi.fn(),
  deleteItemAction: vi.fn(),
  updateItemAction: vi.fn(),
  getFileViewUrlAction: vi.fn(),
}))

function row(id: string, title: string, overrides: Partial<ItemRow> = {}): ItemRow {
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
    ...overrides,
  } as unknown as ItemRow
}

describe('LibraryView', () => {
  beforeEach(() => {
    // Every test runs with real timers, so the component's own mount-time
    // debounced search fires for real ~300ms in. A default that resolves
    // would race with and clobber any row state a test mutates locally
    // (e.g. after an edit), so the default here never resolves at all —
    // tests that actually care about search results override it themselves.
    vi.mocked(searchItemsAction).mockReset().mockImplementation(() => new Promise(() => {}))
    vi.mocked(deleteItemAction).mockReset()
    vi.mocked(updateItemAction).mockReset()
    vi.mocked(getFileViewUrlAction).mockReset()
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
        canManage={false}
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
        canManage={false}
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
        canManage={false}
      />
    )

    const select = screen.getByLabelText('ประเภทข้อมูล') as HTMLSelectElement
    await userEvent.selectOptions(select, 't2')

    expect(select.value).toBe('t2')
    await waitFor(() =>
      expect(vi.mocked(searchItemsAction)).toHaveBeenCalledWith(expect.objectContaining({ topicId: 't2' }))
    )
  })

  test('hides the edit/delete buttons when canManage is false', () => {
    render(
      <LibraryView
        topics={[{ id: 't1', name: 'หัวข้อ 1', count: 1 }]}
        initialRows={[row('1', 'รายการแรก')]}
        initialTotal={1}
        pendingReview={null}
        pendingAnalysis={null}
        latestMedia={null}
        canManage={false}
      />
    )
    expect(screen.queryByRole('button', { name: /ลบ/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /แก้ไข/ })).not.toBeInTheDocument()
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
        canManage={true}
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
        canManage={true}
      />
    )

    await userEvent.click(screen.getByRole('button', { name: 'ลบ รายการแรก' }))

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('ไม่มีสิทธิ์ดำเนินการ'))
    expect(screen.getByText('รายการแรก')).toBeInTheDocument()

    confirmSpy.mockRestore()
  })

  test('edits a row: switches to inputs, saves, and reflects the new values without a reload', async () => {
    vi.mocked(updateItemAction).mockResolvedValue({ ok: true })

    render(
      <LibraryView
        topics={[
          { id: 't1', name: 'หัวข้อ 1', count: 1 },
          { id: 't2', name: 'หัวข้อ 2', count: 0 },
        ]}
        initialRows={[row('1', 'รายการแรก')]}
        initialTotal={1}
        pendingReview={null}
        pendingAnalysis={null}
        latestMedia={null}
        canManage={true}
      />
    )

    await userEvent.click(screen.getByRole('button', { name: 'แก้ไข รายการแรก' }))

    const titleInput = screen.getByLabelText('แก้ชื่อเรื่อง รายการแรก')
    await userEvent.clear(titleInput)
    await userEvent.type(titleInput, 'ชื่อใหม่')
    await userEvent.selectOptions(screen.getByLabelText('แก้ประเภทข้อมูล รายการแรก'), 't2')

    await userEvent.click(screen.getByRole('button', { name: 'บันทึก' }))

    expect(updateItemAction).toHaveBeenCalledWith('1', expect.objectContaining({ title: 'ชื่อใหม่', topicId: 't2' }))
    await waitFor(() => expect(screen.getByText('ชื่อใหม่')).toBeInTheDocument())
    expect(screen.getByText('หัวข้อ 2')).toBeInTheDocument()
  })

  test('cancels an edit without saving', async () => {
    render(
      <LibraryView
        topics={[{ id: 't1', name: 'หัวข้อ 1', count: 1 }]}
        initialRows={[row('1', 'รายการแรก')]}
        initialTotal={1}
        pendingReview={null}
        pendingAnalysis={null}
        latestMedia={null}
        canManage={true}
      />
    )

    await userEvent.click(screen.getByRole('button', { name: 'แก้ไข รายการแรก' }))
    await userEvent.click(screen.getByRole('button', { name: 'ยกเลิก' }))

    expect(updateItemAction).not.toHaveBeenCalled()
    expect(screen.getByText('รายการแรก')).toBeInTheDocument()
  })

  test('shows a "ดูไฟล์" button for file items, opening the signed URL in a new tab', async () => {
    vi.mocked(getFileViewUrlAction).mockResolvedValue({ ok: true, url: 'https://files.example.com/signed' })
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null)

    render(
      <LibraryView
        topics={[{ id: 't1', name: 'หัวข้อ 1', count: 1 }]}
        initialRows={[row('1', 'ไฟล์ประกาศ', { type: 'PDF', url: null, status: 'PENDING_ANALYSIS' })]}
        initialTotal={1}
        pendingReview={null}
        pendingAnalysis={null}
        latestMedia={null}
        canManage={false}
      />
    )

    await userEvent.click(screen.getByRole('button', { name: 'ดูไฟล์ ไฟล์ประกาศ' }))

    await waitFor(() => expect(getFileViewUrlAction).toHaveBeenCalledWith('1'))
    expect(openSpy).toHaveBeenCalledWith('https://files.example.com/signed', '_blank', 'noopener,noreferrer')

    openSpy.mockRestore()
  })

  test('does not show "ดูไฟล์" for link items', () => {
    render(
      <LibraryView
        topics={[{ id: 't1', name: 'หัวข้อ 1', count: 1 }]}
        initialRows={[row('1', 'รายการแรก')]}
        initialTotal={1}
        pendingReview={null}
        pendingAnalysis={null}
        latestMedia={null}
        canManage={false}
      />
    )
    expect(screen.queryByRole('button', { name: /ดูไฟล์/ })).not.toBeInTheDocument()
  })
})
