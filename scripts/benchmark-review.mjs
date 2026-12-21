import { chromium } from '@playwright/test'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
const size = 100000
const table = (reverse) =>
  Buffer.from(
    'Customer,Reference,Amount\n' +
      Array.from({ length: size }, (_, j) => {
        const i = reverse ? size - j - 1 : j
        return ['Client ' + i, reverse && i % 5 === 0 ? '' : 'REF-' + i, i + 100].join(',')
      }).join('\n'),
  )
const left = table(false),
  right = table(true),
  browser = await chromium.launch()
try {
  for (let run = 0; run < 3; run++) {
    const page = await browser.newPage({ offline: true, viewport: { width: 1440, height: 940 } })
    const btn = (name) => page.getByRole('button', { name, exact: true })
    await page.goto(pathToFileURL(resolve('dist/index.html')).href + '?lang=en')
    await btn('Compare files').click()
    const start = Date.now()
    for (const [label, buffer] of [
      ['Invoices', left],
      ['Payments', right],
    ])
      await page
        .getByLabel(label, { exact: true })
        .setInputFiles({ name: label + '.csv', mimeType: 'text/csv', buffer })
    await page.getByText('100,000 rows', { exact: true }).nth(1).waitFor()
    await btn('Reconcile').click()
    await page.getByText('0 of 100,000 invoices linked').waitFor({ timeout: 55000 })
    await page.evaluate(
      () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
    )
    console.log('Default 100k', Date.now() - start)
    assert.equal(await btn('AI review order').getAttribute('aria-pressed'), 'true')
    assert.equal(await page.locator('.queueNumber').count(), 7)
    assert.match(await page.locator('.aiReview').innerText(), /1\/100000/)
    await btn('AI review order').click()
    assert.equal(await page.locator('article h2').innerText(), 'Client 0')
    await page.close()
  }
} finally {
  await browser.close()
}
