import { test, expect, type Page } from '@playwright/test'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { readFile } from 'node:fs/promises'
const url = pathToFileURL(resolve('dist/index.html')).href
const btn = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
test.beforeEach(async ({ page }) => {
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) throw Error('Unexpected network request: ' + r.url())
  })
  await page.goto(url)
  await expect(page.getByText('36 of 48 invoices')).toBeVisible()
})
test('local approval, undo and CSV export', async ({ page }) => {
  await btn(page, 'Approve match').click()
  await expect(page.getByText('37 of 48 invoices')).toBeVisible()
  await btn(page, 'Activity').click()
  await btn(page, 'Undo last').click()
  await btn(page, 'Workspace').click()
  await expect(page.getByText('36 of 48 invoices')).toBeVisible()
  await btn(page, 'Export').click()
  const file = page.waitForEvent('download')
  await btn(page, 'Download CSV').click()
  const csv = await readFile(await (await file).path(), 'utf8')
  expect(csv).toContain('Orbit Studio LLC')
  expect(csv).toContain('4700.00,150.00')
  expect(csv.trim().split('\n')).toHaveLength(49)
})
test('reject, reassign and undo without losing an orphan', async ({ page }) => {
  await btn(page, 'Reject').click()
  await btn(page, 'Inspect Focalpoint').click()
  await page.getByRole('combobox').selectOption('P1')
  await btn(page, 'Confirm link').click()
  await expect(page.getByText('37 of 48 invoices')).toBeVisible()
  await btn(page, 'Activity').click()
  await btn(page, 'Undo last').click()
  await btn(page, 'Undo last').click()
  await btn(page, 'Workspace').click()
  await expect(page.getByText('1–8 of 48 records')).toBeVisible()
})
test('load xlsx and csv, use search and check mapping', async ({ page }) => {
  await btn(page, 'New reconciliation').click()
  await page.getByLabel('Invoices', { exact: true }).setInputFiles('examples/sample-invoices.xlsx')
  await page.getByLabel('Payments', { exact: true }).setInputFiles('examples/sample-payments.csv')
  await expect(page.getByText('48 rows')).toBeVisible()
  await expect(page.getByText('44 rows')).toBeVisible()
  await btn(page, 'Reconcile').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByText('36 of 48 invoices')).toBeVisible()
  await page.getByPlaceholder('Search').fill('INV-1045')
  await expect(page.getByText('1–1 of 1 records')).toBeVisible()
})
test('one labeled invoice page and Korean payment CSV', async ({ page }) => {
  const maker = await page.context().newPage()
  await maker.setContent(
    '<h2>November</h2><p>Customer: Field Works</p><p>Reference: FW-101</p><p>Date: 2026-11-24</p><p>Amount: 12500</p>',
  )
  const pdf = await maker.pdf()
  await maker.close()
  await btn(page, 'New reconciliation').click()
  await page
    .getByLabel('Invoices', { exact: true })
    .setInputFiles({ name: 'invoice.pdf', mimeType: 'application/pdf', buffer: pdf })
  await page
    .getByLabel('Payments', { exact: true })
    .setInputFiles({
      name: 'payments.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from('입금자,송장번호,입금액\nField Works,FW-101,12500'),
    })
  await page.getByLabel('Currency', { exact: true }).selectOption('KRW')
  await expect(page.getByText('1 row', { exact: true })).toHaveCount(2)
  await btn(page, 'Reconcile').click()
  await expect(page.getByText('1 of 1 invoice')).toBeVisible()
  await expect(btn(page, 'Inspect Field Works')).toBeVisible()
})
test('mobile drawer and dark mode', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await btn(page, 'Dark mode').click()
  await btn(page, 'Inspect Orbit Studio').click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await btn(page, 'Next record').click()
  await expect(page.getByText('Exact match')).toBeVisible()
  await btn(page, 'Close details').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(390)
})

test('import a text table and handle a changed column mapping', async ({ page }) => {
  const maker = await page.context().newPage()
  await maker.setContent(
    '<style>table{width:100%;table-layout:fixed}th,td{text-align:left}</style><table><tr><th>Customer</th><th>Reference</th><th>Amount</th></tr><tr><td>Field Works</td><td>X-73</td><td>150</td></tr><tr><td>Test Studio</td><td>X-74</td><td>200</td></tr></table>',
  )
  const pdf = await maker.pdf()
  await maker.close()
  await btn(page, 'New reconciliation').click()
  await page
    .getByLabel('Invoices', { exact: true })
    .setInputFiles({ name: 'sample.pdf', mimeType: 'application/pdf', buffer: pdf })
  await page
    .getByLabel('Payments', { exact: true })
    .setInputFiles({
      name: 'payments.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from('Payer,Reference,LocalValue\nField Works,X-73,150'),
    })
  await expect(page.getByText('2 rows')).toBeVisible()
  await page.getByLabel('Payments amount', { exact: true }).selectOption('2')
  await btn(page, 'Reconcile').click()
  await expect(page.getByText('1 of 2 invoices')).toBeVisible()
  await expect(btn(page, 'Inspect Test Studio')).toBeVisible()
})
