import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, test, vi, beforeEach } from 'vitest'
import SettingsTopics from '@/components/SettingsTopics'
import { updateTopic } from '@/app/(app)/settings/actions'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }))

vi.mock('@/app/(app)/settings/actions', () => ({
  createTopic: vi.fn(),
  updateTopic: vi.fn(),
  deleteTopic: vi.fn(),
  setTopicActive: vi.fn(),
}))

const topics = [{ id: 't1', name: 'หัวข้อ 1', description: null, active: true, count: 0 }]

describe('SettingsTopics', () => {
  beforeEach(() => {
    vi.mocked(updateTopic).mockReset()
  })

  test('re-enables Save after updateTopic rejects, instead of leaving it stuck', async () => {
    vi.mocked(updateTopic).mockRejectedValueOnce(new Error('FK violation'))
    render(<SettingsTopics topics={topics} />)

    await userEvent.click(screen.getByRole('button', { name: 'แก้ไข' }))
    await userEvent.click(screen.getByRole('button', { name: 'บันทึก' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/เกิดข้อผิดพลาด/)
    expect(screen.getByRole('button', { name: 'บันทึก' })).not.toBeDisabled()
  })
})
