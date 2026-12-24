import { test, expect } from '@playwright/test'
import { loginAsAdmin } from './helpers'

test('uploading and analyzing a file reaches a reviewable, verifiable summary', async ({ page }) => {
  await loginAsAdmin(page)
  await page.goto('/add')
  await page.setInputFiles('#files', 'tests/e2e/fixtures/example.docx')
  await page.getByRole('button', { name: 'บันทึกและวิเคราะห์ไฟล์' }).click()
  await page.waitForURL(/\/review\//)
  await expect(page.getByText(/กำลังวิเคราะห์|ตรวจสรุปก่อนนำไปใช้/).first()).toBeVisible()
  await expect(page.getByRole('heading', { name: 'ตรวจสรุปก่อนนำไปใช้' })).toBeVisible({ timeout: 15_000 })
  await page.getByRole('checkbox').first().check()
  await expect(page.getByRole('link', { name: 'สร้างสื่อประชาสัมพันธ์' })).toBeVisible()
})
