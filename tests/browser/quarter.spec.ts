import { test, expect, type Page } from '@playwright/test'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const url = pathToFileURL(resolve('dist/index.html')).href
const btn = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
test('public results separate quarterly, document-date, mixed and monthly records', async ({
  page,
}) => {
  await page.goto(url + '?lang=en')
  await btn(page, 'Public data results').click()
  await expect(page.locator('.rr-ai strong')).toHaveText('99.93%')
  await expect(page.locator('.reportBand')).toContainText('No clear winner')
  await btn(page, 'Separate dates').click()
  await expect(page.locator('.rr-ai span')).toHaveText('1,532 / 1,767')
  await btn(page, 'Grouped payments').click()
  await expect(page.locator('.reportFoot b')).toContainText('80 more')
  await btn(page, 'Monthly').click()
  await expect(page.locator('.rr-ai strong')).toHaveText('87.25%')
  await page.locator('.reportFilters select').selectOption('recent')
  await btn(page, 'Same payment quarter').click()
  await expect(page.locator('.rr-ai span')).toHaveText('240 / 240')
  await btn(page, '10%').click()
  await expect(page.locator('.reportBand')).toHaveCount(0)
  await btn(page, 'Try a sample').click()
  await expect(page.locator('.duel')).toBeVisible()
})
test('Korean public dashboard in dark mode fits a narrow phone at every period', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 })
  await page.goto(url + '?lang=ko&case=quarter')
  await btn(page, '다크 모드').click()
  for (const v of ['holdout', 'development', 'older', 'recent']) {
    await page.locator('.reportFilters select').selectOption(v)
    await btn(page, '청구일·지급일 각각').click()
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    ).toBeLessThanOrEqual(0)
  }
  await expect(page.locator('.rr-ai strong')).toHaveText('92.50%')
})
test('file import selects v7 on a long window, with v6 and the chronological rule available', async ({
  page,
}) => {
  await page.goto(url + '?lang=en')
  await btn(page, 'Compare files').click()
  for (const label of ['Invoices', 'Payments']) {
    const bills = label === 'Invoices'
    const rows = Array.from({ length: 102 }, (_, i) =>
      [
        i < 2 ? 'Monthly Studio' : 'Team ' + i,
        bills ? 'B' + i : '',
        i < 2 ? 125 : 1000 + i * 13,
        bills
          ? i === 0
            ? '2025-01-01'
            : i === 1
              ? '2025-02-01'
              : '2025-01-10'
          : i === 0
            ? '2025-02-04'
            : i === 1
              ? '2025-03-08'
              : '2025-01-20',
      ].join(','),
    )
    await page.getByLabel(label, { exact: true }).setInputFiles({
      name: label + '.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from('Customer,Reference,Amount,Date\n' + rows.join('\n')),
    })
  }
  await btn(page, 'Reconcile').click()
  await expect(page.locator('.aiReview')).toContainText('AI · sequence')
  await btn(page, 'Compare orders').click()
  await page.locator('.orderControls select').selectOption('previous')
  await expect(page.locator('.challenger .paneHead')).toContainText('v6 AI')
  await page.locator('.orderControls select').selectOption('chronology')
  await page.locator('.challenger .applyOrder').click()
  await expect(page.locator('.reviewSwitch')).toContainText('Sequence rule')
  await expect(page.locator('.aiReview')).toContainText('different positions')
  await expect(page.locator('.progress')).toContainText('0 of 102')
})
