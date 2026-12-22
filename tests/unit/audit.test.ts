import { describe, expect, test, vi } from 'vitest'
import { recordAudit } from '@/lib/audit'

describe('recordAudit', () => {
  test('redacts password/token/secret-like keys before insert', async () => {
    const create = vi.fn()
    await recordAudit(
      { userId: 'u1', action: 'login', detail: { password: 'hunter2', note: 'ok', apiToken: 'abc' } },
      { auditLog: { create } } as any
    )
    const written = create.mock.calls[0][0].data
    expect(JSON.stringify(written.detail)).not.toContain('hunter2')
    expect(JSON.stringify(written.detail)).not.toContain('abc')
    expect(written.detail.note).toBe('ok')
  })
})
