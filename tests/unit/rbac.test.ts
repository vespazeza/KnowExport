import { describe, expect, test } from 'vitest'
import { canAccess } from '@/lib/rbac'

describe('canAccess', () => {
  test('admin can access anything', () => {
    expect(canAccess('ADMIN', ['STAFF'])).toBe(true)
  })

  test('staff cannot access a reviewer-only action', () => {
    expect(canAccess('STAFF', ['REVIEWER', 'ADMIN'])).toBe(false)
  })

  test('reviewer matches when explicitly allowed', () => {
    expect(canAccess('REVIEWER', ['REVIEWER', 'ADMIN'])).toBe(true)
  })
})
