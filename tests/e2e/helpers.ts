import type { Page } from '@playwright/test'

export async function loginAsAdmin(page: Page): Promise<void> {
  await page.goto('/login')
  await page.getByLabel('อีเมล', { exact: true }).fill(process.env.ADMIN_EMAIL!)
  await page.getByLabel('รหัสผ่าน', { exact: true }).fill(process.env.ADMIN_SEED_PASSWORD!)
  await page.getByRole('button', { name: 'เข้าสู่ระบบ' }).click()
  await page.waitForURL('/')
}
