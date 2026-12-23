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

test('registering a new account then logging in reaches the shell', async ({ page }) => {
  const email = `e2e-${Date.now()}@gmail.com`
  await page.goto('/register')
  await page.getByLabel('ชื่อ-นามสกุล', { exact: true }).fill('E2E Test')
  await page.getByLabel('อีเมล', { exact: true }).fill(email)
  await page.getByLabel('รหัสผ่าน', { exact: true }).fill('password1')
  await page.getByLabel('ยืนยันรหัสผ่าน', { exact: true }).fill('password1')
  await page.getByRole('button', { name: 'สมัครสมาชิก' }).click()
  await expect(page).toHaveURL(/\/login\?registered=1/)

  await page.getByLabel('อีเมล', { exact: true }).fill(email)
  await page.getByLabel('รหัสผ่าน', { exact: true }).fill('password1')
  await page.getByRole('button', { name: 'เข้าสู่ระบบ' }).click()
  await expect(page.getByRole('heading', { name: 'วันนี้ค้นเรื่องส่งออกอะไรดี' })).toBeVisible()
})
