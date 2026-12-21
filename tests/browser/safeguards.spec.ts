import { test, expect, type Page } from '@playwright/test'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const url = pathToFileURL(resolve('dist/index.html')).href + '?lang=en'
const btn = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
test('original and masked results show the full comparison offline on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 })
  await page.goto(url + '&case=evidence')
  const table = page.getByRole('table')
  await expect(table).toContainText('0.743')
  await expect(table).toContainText('0.691')
  await btn(page, 'No dates').click()
  await expect(table).toContainText('0.699')
  await btn(page, 'No references').click()
  await expect(table).toContainText('0.684')
  expect(await page.getByRole('dialog').evaluate((d) => d.scrollWidth - d.clientWidth)).toBe(0)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
})
test('60/40, three parts, two possible sums, and explicit manual override', async ({ page }) => {
  await page.goto(url + '&case=safety')
  await expect(btn(page, 'Review 2 payments')).toBeVisible()
  await expect(page.locator('.paired')).toContainText('$600.00')
  await btn(page, 'Inspect Northwind').click()
  await btn(page, 'Review 3 payments').click()
  await btn(page, 'Confirm allocation').click()
  await expect(page.getByText('1 of 4 invoices linked')).toBeVisible()
  await btn(page, 'Inspect Elm Works').click()
  await expect(page.getByText(/More than one allocation/)).toBeVisible()
  await btn(page, 'Inspect Atlas Co.').click()
  await expect(btn(page, 'Approve match')).toHaveCount(0)
  await btn(page, 'Link manually').click()
  await page.locator('.choices button').filter({ hasText: 'Atlas LLC' }).click()
  await expect(btn(page, 'Confirm link')).toBeDisabled()
  await page.getByRole('checkbox', { name: /verified/ }).check()
  await expect(btn(page, 'Confirm link')).toBeEnabled()
  await page.getByLabel('Search available records').fill('Atlas')
  await page.locator('.choices button').first().click()
  await expect(btn(page, 'Confirm link')).toBeDisabled()
})
test('fresh CSV imports leave even exact links pending', async ({ page }) => {
  await page.goto(url)
  await btn(page, 'Compare files').click()
  for (const label of ['Invoices', 'Payments']) {
    await page.getByLabel(label, { exact: true }).setInputFiles({
      name: label + '.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(
        (label === 'Invoices' ? 'Customer' : 'Payer') + ',Reference,Amount\nPine,INV-44,250',
      ),
    })
  }
  await expect(page.getByRole('checkbox', { name: /Auto-link/ })).not.toBeChecked()
  await btn(page, 'Reconcile').click()
  await expect(page.getByText('0 of 1 invoice linked')).toBeVisible()
  await btn(page, 'Approve match').click()
  await expect(page.getByText('1 of 1 invoice linked')).toBeVisible()
})
