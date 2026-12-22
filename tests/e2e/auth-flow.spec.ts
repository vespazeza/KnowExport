import { test, expect } from '@playwright/test'
import { loginAsAdmin } from './helpers'

test('unauthenticated visits to any protected path redirect to /login', async ({ page }) => {
  await page.goto('/review/999')
  await expect(page).toHaveURL(/\/login/)
})

test('logging in with the seeded admin reaches the shell', async ({ page }) => {
  await loginAsAdmin(page)
  await expect(page.getByRole('heading', { name: 'วันนี้ค้นเรื่องส่งออกอะไรดี' })).toBeVisible()
})
