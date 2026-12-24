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
  await page.getByRole('button', { name: 'บันทึกอย่างเดียว' }).click()
  // stays on /add and shows what was just saved, rather than navigating away
  await expect(page.getByText('บันทึกสำเร็จ', { exact: false })).toBeVisible()
  await expect(page.getByText('example', { exact: false }).first()).toBeVisible()

  // and it's now in the library too
  await page.goto('/')
  await expect(page.getByText('example', { exact: false }).first()).toBeVisible()
})

test('pasting an already-saved link is flagged, not rejected', async ({ page }) => {
  await loginAsAdmin(page)
  await page.goto('/add')
  await page.getByLabel('หนึ่งบรรทัดต่อหนึ่งรายการ ใส่ลิงก์หรือข้อความอื่นก็ได้ ระบบเทียบให้ว่าเคยเก็บแล้วหรือยัง').fill('https://www.dft.go.th')
  await expect(page.getByText('มีในคลังแล้ว')).toBeVisible()
})

test('a Thai substring search finds a mid-word match', async ({ page }) => {
  await loginAsAdmin(page)
  await page.goto('/')
  await page.getByPlaceholder('ชื่อเรื่อง หน่วยงาน หรือเลขทะเบียน').fill('รับรองถิ่น')
  await expect(page.getByText('หลักเกณฑ์', { exact: false })).toBeVisible()
})
