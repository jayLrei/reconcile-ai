import { test, expect, type Page } from '@playwright/test'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const url = pathToFileURL(resolve('dist/index.html')).href
const btn = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
test('AI review demo supports evidence, rejection, reassignment, and undo', async ({ page }) => {
  await page.goto(url + '?lang=en')
  await btn(page, 'Try AI review on a recurring bill').click()
  const toggle = btn(page, 'AI review order')
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.reviewTitle h2')).toHaveText('Linden')
  await expect(page.locator('.paired')).toContainText('FEB-07')
  await toggle.click()
  await expect(page.locator('.reviewTitle h2')).toHaveText('Oak & Reed')
  await toggle.click()
  await page.locator('.advice summary').click()
  await expect(page.locator('.advice p')).toContainText('JAN-07')
  await btn(page, 'Reject').click()
  await page.getByRole('searchbox').fill('JAN-07')
  await btn(page, 'Link manually').click()
  await page.locator('.choices button').filter({ hasText: 'P7' }).click()
  await btn(page, 'Confirm link').click()
  await expect(page.getByText('1 of 8 invoices linked')).toBeVisible()
  await btn(page, 'Undo').click()
  await btn(page, 'Undo').click()
  await page.getByRole('searchbox').clear()
  await expect(page.locator('.reviewTitle h2')).toHaveText('Linden')
  await expect(page.getByText('0 of 8 invoices linked')).toBeVisible()
})
test('a real worker import uses the same ordering and switches back to source order', async ({
  page,
}) => {
  await page.goto(url + '?lang=en')
  await btn(page, 'Compare files').click()
  for (const [label, records] of [
    [
      'Invoices',
      'Oak,B-1,50,2026-01-01\nJune,B-2,65,2026-01-01\nLinden,JAN-07,1800,2026-01-01\nLinden,FEB-07,1800,2026-02-01',
    ],
    ['Payments', 'Oak,B-1,50,2026-01-04\nJune,B-2,65,2026-01-04\nLinden,,1800,2026-02-05'],
  ]) {
    await page
      .getByLabel(label, { exact: true })
      .setInputFiles({
        name: label + '.csv',
        mimeType: 'text/csv',
        buffer: Buffer.from('Customer,Reference,Amount,Date\n' + records),
      })
  }
  await btn(page, 'Reconcile').click()
  await expect(page.locator('.reviewTitle h2')).toHaveText('Linden')
  await expect(page.locator('.advice')).toHaveCount(0)
  await btn(page, 'AI review order').click()
  await expect(page.locator('.reviewTitle h2')).toHaveText('Oak')
  await expect(page.getByText('0 of 4 invoices linked')).toBeVisible()
})
test('mobile Korean budgets, stress conditions and separate matching scores', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto(url + '?lang=ko&case=review')
  const check = async (value: string) => {
    await expect(page.getByRole('table').locator('tr.winner')).toContainText(value)
    expect(
      await page.getByRole('dialog').evaluate((d) => d.scrollWidth - d.clientWidth),
    ).toBeLessThanOrEqual(1)
  }
  await check('64.7%')
  await btn(page, '10%').click()
  await check('45.7%')
  await btn(page, '40%').click()
  await check('83.9%')
  await btn(page, '20%').click()
  await btn(page, '날짜 제외').click()
  await check('62.1%')
  await btn(page, '참조번호 제외').click()
  await check('47.7%')
  await btn(page, '거래 연결').click()
  await btn(page, '원본').click()
  await check('0.743')
})
