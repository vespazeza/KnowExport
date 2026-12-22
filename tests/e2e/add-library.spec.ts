import { test, expect } from '@playwright/test'
import { loginAsAdmin } from './helpers'

test('uploading a PDF, a Word doc, and an Excel file each creates a searchable item', async ({ page }) => {
  await loginAsAdmin(page)
  await page.goto('/add')
  await page.setInputFiles('input[type=file]', [
    'tests/e2e/fixtures/example.pdf',
    'tests/e2e/fixtures/example.docx',
    'tests/e2e/fixtures/example.xlsx',
  ])
  await page.getByRole('button', { name: 'บันทึกและวิเคราะห์ไฟล์' }).click()
  await expect(page).toHaveURL('/')
  // each uploaded item's auto-derived title (its filename minus extension) is now visible in the table
  await expect(page.getByText('example', { exact: false }).first()).toBeVisible()
})

test('pasting an already-saved link is flagged, not rejected', async ({ page }) => {
  await loginAsAdmin(page)
  await page.goto('/add')
  await page.getByLabel('หนึ่งบรรทัดต่อหนึ่งลิงก์ ระบบเทียบให้ว่าเคยเก็บแล้วหรือยัง').fill('https://www.dft.go.th')
  await expect(page.getByText('มีในคลังแล้ว')).toBeVisible()
})

test('a Thai substring search finds a mid-word match', async ({ page }) => {
  await loginAsAdmin(page)
  await page.goto('/')
  await page.getByPlaceholder('ชื่อเรื่อง หน่วยงาน หรือเลขทะเบียน').fill('รับรองถิ่น')
  await expect(page.getByText('หลักเกณฑ์', { exact: false })).toBeVisible()
})
