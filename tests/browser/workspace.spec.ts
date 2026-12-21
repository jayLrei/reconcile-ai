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
  await page.goto(url + '?lang=en')
  await expect(btn(page, 'Compare files')).toBeVisible()
})
async function sample(page: Page) {
  await btn(page, 'Try sample data').click()
  await expect(page.getByText('36 of 48 invoices')).toBeVisible()
}
test('local approval, undo and CSV export', async ({ page }) => {
  await sample(page)
  await expect(page.getByText('Short by $150.00')).toBeVisible()
  await btn(page, 'Approve match').click()
  await expect(page.getByText('37 of 48 invoices')).toBeVisible()
  await btn(page, 'Activity').click()
  await btn(page, 'Undo last').click()
  await btn(page, 'Close').click()
  await expect(page.getByText('36 of 48 invoices')).toBeVisible()
  await btn(page, 'Export').click()
  const file = page.waitForEvent('download')
  await btn(page, 'Download CSV').click()
  const csv = await readFile(await (await file).path(), 'utf8')
  expect(csv).toContain('Orbit Studio LLC')
  expect(csv).toContain('4700.00,,,150.00')
  expect(csv.trim().split('\n')).toHaveLength(55)
})
test('reject, reassign and undo without losing an orphan', async ({ page }) => {
  await sample(page)
  await btn(page, 'Reject').click()
  await btn(page, 'Inspect Focalpoint').click()
  await btn(page, 'Link manually').click()
  await page.locator('.choices button').filter({ hasText: 'P1 ·' }).click()
  await btn(page, 'Confirm link').click()
  await expect(page.getByText('37 of 48 invoices')).toBeVisible()
  await btn(page, 'Activity').click()
  await btn(page, 'Undo last').click()
  await btn(page, 'Undo last').click()
  await btn(page, 'Close').click()
  await expect(page.getByText('1–7 / 18')).toBeVisible()
})
test('load xlsx and csv, use search and check mapping', async ({ page }) => {
  await btn(page, 'Compare files').click()
  await page.getByLabel('Invoices', { exact: true }).setInputFiles('examples/sample-invoices.xlsx')
  await page.getByLabel('Payments', { exact: true }).setInputFiles('examples/sample-payments.csv')
  await expect(page.getByText('48 rows')).toBeVisible()
  await expect(page.getByText('50 rows')).toBeVisible()
  await page.getByRole('checkbox', { name: /Auto-link exact/ }).check()
  await btn(page, 'Reconcile').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByText('36 of 48 invoices')).toBeVisible()
  await page.getByRole('searchbox').fill('INV-1045')
  await expect(page.getByText('1–1 / 1')).toBeVisible()
})
test('one labeled invoice page and Korean payment CSV', async ({ page }) => {
  const maker = await page.context().newPage()
  await maker.setContent(
    '<h2>November</h2><p>Customer: Field Works</p><p>Reference: FW-101</p><p>Date: 2026-11-24</p><p>Amount: 12500</p>',
  )
  const pdf = await maker.pdf()
  await maker.close()
  await btn(page, 'Compare files').click()
  await page
    .getByLabel('Invoices', { exact: true })
    .setInputFiles({ name: 'invoice.pdf', mimeType: 'application/pdf', buffer: pdf })
  await page.getByLabel('Payments', { exact: true }).setInputFiles({
    name: 'payments.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('입금자,송장번호,입금액\nField Works,FW-101,12500'),
  })
  await page.getByLabel('Currency', { exact: true }).selectOption('KRW')
  await expect(page.getByText('1 row', { exact: true })).toHaveCount(2)
  await page.getByRole('checkbox', { name: /Auto-link exact/ }).check()
  await btn(page, 'Reconcile').click()
  await expect(page.getByText('1 of 1 invoice')).toBeVisible()
  await expect(btn(page, 'Inspect Field Works')).toBeVisible()
})
test('mobile review and dark mode', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await sample(page)
  await btn(page, 'Dark mode').click()
  await expect(page.getByText('Short by $150.00')).toBeVisible()
  await btn(page, 'List').click()
  await btn(page, 'Inspect Orbit Studio').click()
  await expect(page.locator('.comparison')).toBeVisible()
  await btn(page, 'Next record').click()
  await expect(btn(page, 'Review 2 payments')).toBeVisible()
  await btn(page, 'List').click()
  await expect(page.locator('.queue')).toBeVisible()
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(390)
})

test('import a text table and handle a changed column mapping', async ({ page }) => {
  const maker = await page.context().newPage()
  await maker.setContent(
    '<style>table{width:100%;table-layout:fixed}th,td{text-align:left}</style><table><tr><th>Customer</th><th>Reference</th><th>Amount</th></tr><tr><td>Field Works</td><td>X-73</td><td>150</td></tr><tr><td>Test Studio</td><td>X-74</td><td>200</td></tr></table>',
  )
  const pdf = await maker.pdf()
  await maker.close()
  await btn(page, 'Compare files').click()
  await page
    .getByLabel('Invoices', { exact: true })
    .setInputFiles({ name: 'sample.pdf', mimeType: 'application/pdf', buffer: pdf })
  await page.getByLabel('Payments', { exact: true }).setInputFiles({
    name: 'payments.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('Payer,Reference,LocalValue\nField Works,X-73,150'),
  })
  await expect(page.getByText('2 rows')).toBeVisible()
  await page.getByLabel('Payments amount', { exact: true }).selectOption('2')
  await page.getByRole('checkbox', { name: /Auto-link exact/ }).check()
  await btn(page, 'Reconcile').click()
  await expect(page.getByText('1 of 2 invoices')).toBeVisible()
  await expect(btn(page, 'Inspect Test Studio')).toBeVisible()
})

test('save is explicit, redo survives a restore and saved data can be deleted', async ({
  page,
}) => {
  await sample(page)
  await btn(page, 'Approve match').click()
  await btn(page, 'Undo').click()
  await btn(page, 'Save').click()
  await btn(page, 'Save a local copy').click()
  await expect(page.getByText('Saved on this device')).toBeVisible()
  await page.reload()
  await btn(page, 'Open saved session').click()
  await btn(page, 'Restore').click()
  await btn(page, 'Activity').click()
  await btn(page, 'Redo').click()
  await btn(page, 'Close').click()
  await expect(page.getByText('37 of 48 invoices linked')).toBeVisible()
  await btn(page, 'Save').click()
  await btn(page, 'Delete saved copy').click()
  await expect(page.getByText('Saved copy removed')).toBeVisible()
  await page.reload()
  await expect(btn(page, 'Compare files')).toBeVisible()
  await expect(btn(page, 'Open saved session')).toHaveCount(0)
})
test('bilingual receipt opens the same sample and filtering preserves the review', async ({
  page,
}) => {
  await btn(page, '한국어').click()
  await btn(page, '150달러가 부족한 샘플 거래 확인').click()
  await expect(page.getByText('$150.00 부족')).toBeVisible()
  await btn(page, '정렬 및 필터').click()
  await page.getByLabel('차액 큰 순').check()
  await expect(page.locator('article h2')).toHaveText('Glasswing')
  await btn(page, 'English').click()
  await expect(page.getByLabel('Largest difference first')).toBeChecked()
  await page.getByRole('searchbox').fill('P45')
  await expect(page.getByText('No linked invoice', { exact: true })).toBeVisible()
  await expect(page.locator('.sheet strong')).toHaveText('$1.00')
})
test('100k per side from files through review paint', async ({ page }) => {
  test.setTimeout(90000)
  const count = 100000
  const generate = (p: boolean) => ({
    name: p ? 'payments.csv' : 'invoices.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(
      'Customer,Reference,Amount\n' +
        Array.from({ length: count }, (_, j) => {
          const i = p ? count - j - 1 : j
          return ['Client ' + i, p && i % 5 === 0 ? '' : 'REF-' + i, i + 100].join(',')
        }).join('\n'),
    ),
  })
  const invoices = generate(false),
    payments = generate(true)
  await btn(page, 'Compare files').click()
  const start = Date.now()
  await page.getByLabel('Invoices', { exact: true }).setInputFiles(invoices)
  await page.getByLabel('Payments', { exact: true }).setInputFiles(payments)
  await expect(page.getByText('100,000 rows')).toHaveCount(2, { timeout: 45000 })
  await page.getByRole('checkbox', { name: /Auto-link exact/ }).check()
  await btn(page, 'Reconcile').click()
  await expect(page.getByText('80,000 of 100,000 invoices linked')).toBeVisible({ timeout: 45000 })
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  )
  console.log('Offline 2 x 100k CSV to review (ms)', Date.now() - start)
  await expect(page.locator('.items button')).toHaveCount(7)
  await expect(page.locator('.sheet strong')).toHaveText(['$100.00', '$100.00'])
  await page.getByRole('searchbox').fill('REF-99995')
  await expect(page.locator('article h2')).toHaveText('Client 99995')
})

test('Korean file validation allows a corrected file without losing the first input', async ({
  page,
}) => {
  await page.goto(url + '?lang=ko')
  await btn(page, '내 파일 비교하기').click()
  const input = (slot: string, value: string) =>
    page
      .getByLabel(slot, { exact: true })
      .setInputFiles({ name: 'test.csv', mimeType: 'text/csv', buffer: Buffer.from(value) })
  await input('청구 내역', '거래처,금액,통화\n바다,20000,KRW')
  await input('입금 내역', '입금자,금액,통화\n바다,20000,USD')
  await page.getByLabel('통화', { exact: true }).selectOption('KRW')
  await btn(page, '대조 시작').click()
  await expect(page.getByRole('alert')).toContainText('선택한 통화')
  await btn(page, '삭제 입금 내역').click()
  await input('입금 내역', '입금자,금액,통화\n바다,20000,KRW')
  await btn(page, '대조 시작').click()
  await expect(page.getByText('청구 1건 중 0건 연결')).toBeVisible()
  await btn(page, '연결 승인').click()
  await expect(page.getByText('청구 1건 중 1건 연결')).toBeVisible()
  await btn(page, '새 비교').click()
  await expect(page.getByRole('checkbox', { name: /현재 작업/ })).not.toBeChecked()
  await btn(page, '닫기').click()
  await expect(page.getByText('청구 1건 중 1건 연결')).toBeVisible()
})
