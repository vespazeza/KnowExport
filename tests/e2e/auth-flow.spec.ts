import { test, expect } from '@playwright/test'

test('unauthenticated visits to any protected path redirect to /login', async ({ page }) => {
  await page.goto('/review/999')
  await expect(page).toHaveURL(/\/login/)
})

test('logging in with the seeded admin reaches the shell', async ({ page }) => {
  await page.goto('/login')
  await page.getByLabel('อีเมล', { exact: true }).fill(process.env.ADMIN_EMAIL!)
  await page.getByLabel('รหัสผ่าน', { exact: true }).fill(process.env.ADMIN_SEED_PASSWORD!)
  await page.getByRole('button', { name: 'เข้าสู่ระบบ' }).click()
  await expect(page.getByRole('heading', { name: 'คลังข้อมูล' })).toBeVisible()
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
  await expect(page.getByRole('heading', { name: 'คลังข้อมูล' })).toBeVisible()
})
