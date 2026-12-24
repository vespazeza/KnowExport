import { describe, expect, test } from 'vitest'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'

const appDir = resolve(__dirname, '../../src/app/(app)')

describe('app route coverage', () => {
  test('every Sidebar link has an index page, not just a [id] child', () => {
    expect(existsSync(resolve(appDir, 'review/page.tsx'))).toBe(true)
    expect(existsSync(resolve(appDir, 'publish/page.tsx'))).toBe(true)
    expect(existsSync(resolve(appDir, 'develop/page.tsx'))).toBe(true)
    expect(existsSync(resolve(appDir, 'settings/page.tsx'))).toBe(true)
  })
})
