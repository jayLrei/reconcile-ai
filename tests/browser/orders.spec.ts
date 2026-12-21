import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const url = pathToFileURL(resolve('dist/index.html')).href + '?lang=en'
const btn = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
test.beforeEach(async ({ page }) => {
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) throw Error('Unexpected request ' + r.url())
  })
})
test('compare the cutoff, inspect hidden evidence and actually transfer the payment', async ({
  page,
}) => {
  await page.goto(url)
  await page.locator('.compareHero').click()
  const ranks = page.locator('.orderPosition strong')
  await expect(ranks).toHaveText(['#1', '#6'])
  await expect(page.locator('.ruleCount')).toContainText('0 / 6')
  await page.locator('.forest .queuePreview summary').click()
  await expect(page.locator('.chosen')).toContainText('I36 → P36')
  await btn(page, '40%').click()
  await expect(page.locator('.challenger .inside')).toBeVisible()
  await page.locator('.ruleRanks button').first().click()
  await expect(ranks).toHaveText(['#1', '#23'])
  await btn(page, 'Open remittance note').click()
  await page.locator('.billChoices button').filter({ hasText: 'I36' }).click()
  await expect(btn(page, 'Confirm correction')).toBeDisabled()
  await page.locator('.billChoices button').filter({ hasText: 'I28' }).click()
  await btn(page, 'Confirm correction').click()
  await expect(page.locator('.fixed')).toContainText('P36 → I28')
  await btn(page, 'Open corrected ledger').click()
  await expect(page.locator('.progress')).toContainText('1 of 48')
  await btn(page, 'Undo').click()
  await expect(page.locator('.progress')).toContainText('0 of 48')
  await btn(page, 'Undo').click()
  await expect(btn(page, 'Undo')).toBeDisabled()
})
test('both panes stay side by side on small screens, including rule-first and value cases', async ({
  page,
}) => {
  await page.goto(url + '&case=rule')
  await btn(page, 'Dark mode').click()
  await expect(page.locator('.orderPosition strong')).toHaveText(['#10', '#1'])
  await btn(page, 'High value').click()
  await expect(page.locator('.orderPosition strong')).toHaveText(['#18', '#5'])
  await btn(page, '한국어').click()
  await btn(page, '송금 메모 열기').click()
  await page.locator('.orderResults summary').click()
  for (const width of [1280, 800, 390, 320]) {
    await page.setViewportSize({ width, height: 800 })
    const left = await page.locator('.forest').boundingBox(),
      right = await page.locator('.challenger').boundingBox()
    expect(left!.x + left!.width).toBeLessThan(right!.x)
    expect(Math.abs(left!.y - right!.y)).toBeLessThan(1)
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    ).toBeLessThanOrEqual(0)
  }
  await page.locator('.billChoices button').filter({ hasText: 'I10' }).click()
  await btn(page, '수정 확정').click()
  await btn(page, '다시 풀기').click()
  await expect(btn(page, '송금 메모 열기')).toBeVisible()
})
test('a rejected pair offers a safe alternative and a separate confirmation', async ({ page }) => {
  await page.goto(url + '&case=priority')
  await btn(page, 'Reject').click()
  await expect(btn(page, 'Confirm replacement')).toBeDisabled()
  await page.locator('.recoverGrid button').filter({ hasText: 'JAN-07' }).click()
  await btn(page, 'Confirm replacement').click()
  await expect(page.locator('.progress')).toContainText('1 of 8')
  await btn(page, 'Compare orders').click()
  await page.locator('select').selectOption('hybrid')
  await page.locator('.challenger .applyOrder').click()
  await expect(page.locator('.reviewSwitch')).toContainText('Hybrid')
  await expect(page.locator('.progress')).toContainText('1 of 8')
  await btn(page, 'Undo').click()
  await expect(page.locator('.recover')).toBeVisible()
  await btn(page, 'Undo').click()
  await expect(page.locator('.recover')).toHaveCount(0)
})
test('imported files get local, searchable competing orders without answers or simulated notes', async ({
  page,
}) => {
  await page.goto(url)
  await btn(page, 'Compare files').click()
  for (const [label, lines] of [
    [
      'Invoices',
      'Oak,B-1,50,2026-01-01\nJune,B-2,850,2026-01-01\nLinden,JAN-07,180,2026-01-01\nLinden,FEB-07,180,2026-02-01',
    ],
    ['Payments', 'Oak,B-1,50,2026-01-04\nJune,B-2,850,2026-01-04\nLinden,,180,2026-02-05'],
  ]) {
    await page.getByLabel(label, { exact: true }).setInputFiles({
      name: label + '.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from('Customer,Reference,Amount,Date\n' + lines),
    })
  }
  await btn(page, 'Reconcile').click()
  await btn(page, 'Compare orders').click()
  await page.getByRole('searchbox').fill('B-1')
  await page.locator('.orderSearch button').click()
  await expect(page.locator('.orderFocus')).toContainText('Oak')
  await expect(page.locator('.queuePreview,.receiptCheck,.ruleRanks')).toHaveCount(0)
  await page.locator('select').selectOption('amount')
  await page.locator('.challenger .applyOrder').click()
  await expect(page.locator('.reviewTitle h2')).toHaveText('June')
  await expect(page.locator('.reviewSwitch')).toContainText('Largest invoice')
  await btn(page, 'Compare orders').click()
  await page.getByRole('searchbox').fill('B-1')
  await page.locator('.orderSearch button').click()
  await btn(page, 'Inspect selected pair').click()
  await expect(page.locator('.reviewTitle h2')).toHaveText('Oak')
})
test('blind pilot hides the method and exports only two aggregate rows', async ({ page }) => {
  await page.goto(url + '&case=trial')
  for (let n = 0; n < 2; n++) {
    await btn(page, 'Start round').click()
    for (let j = 0; j < 5; j++) {
      await expect(page.locator('.trialCount')).toContainText(j + 1 + ' / 5')
      await expect(page.locator('main')).not.toContainText(/AI review|Context rule/)
      await btn(page, 'Skip').click()
    }
  }
  const download = page.waitForEvent('download')
  await btn(page, 'Save results as JSON').click()
  const result = JSON.parse(await readFile(await (await download).path(), 'utf8'))
  expect(result.protocol).toBe('reconcile-blind-1')
  expect(result.rounds.map((r: { method: string }) => r.method).sort()).toEqual(['ai', 'context'])
  for (const v of result.rounds) {
    expect(Object.keys(v).sort()).toEqual([
      'caught',
      'elapsedMs',
      'errors',
      'falseAlarms',
      'file',
      'method',
      'missed',
      'skips',
    ])
    expect(v.skips).toBe(5)
    expect(v.missed).toBe(v.errors)
  }
})
