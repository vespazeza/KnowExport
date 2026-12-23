import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, test, vi, beforeEach } from 'vitest'
import LibraryView from '@/components/LibraryView'
import { searchItemsAction } from '@/app/(app)/search-action'
import type { ItemRow } from '@/lib/items'

vi.mock('@/app/(app)/search-action', () => ({
  searchItemsAction: vi.fn(),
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
      />
    )

    await userEvent.type(screen.getByLabelText('ค้นในคลัง'), 'x')
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/โหลดข้อมูลไม่สำเร็จ/))
  })
})
