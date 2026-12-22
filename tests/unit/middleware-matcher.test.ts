import { describe, expect, test } from 'vitest'
import { isProtectedPath } from '@/middleware'

describe('isProtectedPath', () => {
  test('protects deep dynamic routes, not just top-level links', () => {
    expect(isProtectedPath('/review/123')).toBe(true)
    expect(isProtectedPath('/publish/999')).toBe(true)
    expect(isProtectedPath('/add')).toBe(true)
    expect(isProtectedPath('/history')).toBe(true)
    expect(isProtectedPath('/')).toBe(true)
  })

  test('excludes login and NextAuth API routes only', () => {
    expect(isProtectedPath('/login')).toBe(false)
    expect(isProtectedPath('/api/auth')).toBe(false)
    expect(isProtectedPath('/api/auth/signin')).toBe(false)
    expect(isProtectedPath('/loginless')).toBe(true) // prefix match must not over-exclude
    expect(isProtectedPath('/api/authors')).toBe(true) // same bug, under /api/auth
  })

  test('excludes /register the same way it excludes /login', () => {
    expect(isProtectedPath('/register')).toBe(false)
    expect(isProtectedPath('/registerable')).toBe(true) // prefix match must not over-exclude
  })
})
