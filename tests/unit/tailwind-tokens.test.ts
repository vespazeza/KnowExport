import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, test } from 'vitest'

const css = readFileSync(resolve(__dirname, '../../src/app/globals.css'), 'utf8')

describe('design tokens', () => {
  test('colors match the spec', () => {
    expect(css).toMatch(/--color-primary:\s*#7A1A35/i)
    expect(css).toMatch(/--color-ink:\s*#101828/i)
    expect(css).toMatch(/--color-ink-muted:\s*#4B5768/i)
    expect(css).toMatch(/--color-surface:\s*#F3F5F9/i)
  })

  test('border radii match the spec', () => {
    expect(css).toMatch(/--radius-card:\s*24px/i)
    expect(css).toMatch(/--radius-control:\s*14px/i)
  })

  test('font family is Sarabun with the design fallback stack', () => {
    expect(css).toMatch(/--font-sans:\s*["']?Sarabun["']?,\s*["']?Tahoma["']?,\s*sans-serif/i)
  })

  test('first-party components actually reference the tokens, not just declare them', () => {
    const logo = readFileSync(resolve(__dirname, '../../src/components/Logo.tsx'), 'utf8')
    const sidebar = readFileSync(resolve(__dirname, '../../src/components/Sidebar.tsx'), 'utf8')
    expect(logo).toContain('var(--color-primary)')
    expect(sidebar).toContain('var(--radius-control)')
  })
})
