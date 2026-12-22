import { test, expect } from '@playwright/test'

test('unauthenticated visits to any protected path redirect to /login', async ({ page }) => {
  await page.goto('/review/999')
  await expect(page).toHaveURL(/\/login/)
})

test('logging in with the seeded admin reaches the shell', async ({ page }) => {
  await page.goto('/login')
  await page.getByLabel('อีเมล').fill(process.env.ADMIN_EMAIL!)
  await page.getByLabel('รหัสผ่าน').fill(process.env.ADMIN_SEED_PASSWORD!)
  await page.getByRole('button', { name: 'เข้าสู่ระบบ' }).click()
  await expect(page.getByRole('heading', { name: 'คลังข้อมูล' })).toBeVisible()
})
