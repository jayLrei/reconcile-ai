import { chromium } from '@playwright/test'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { mkdirSync } from 'node:fs'

const browser = await chromium.launch()
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
    deviceScaleFactor: 1,
  })
  page.on('pageerror', (e) => console.error(e))
  await page.goto(pathToFileURL(resolve('dist/index.html')).href)
  await page
    .getByRole('heading', { name: 'Reconciliation', exact: true })
    .waitFor({ timeout: 5000 })
  await page.evaluate(() => document.fonts.ready)
  mkdirSync('docs/images', { recursive: true })
  await page.screenshot({ path: 'docs/images/workspace.png', fullPage: true })
  await page.getByRole('button', { name: 'Dark mode' }).click()
  await page.screenshot({ path: 'docs/images/dark.png', fullPage: true })
  await page.getByRole('button', { name: 'Light mode' }).click()
  for (const width of [1280, 1024, 768, 390, 360]) {
    await page.setViewportSize({ width, height: 844 })
    await page.waitForTimeout(150)
    console.log(
      width,
      await page.evaluate(() => ({
        width: document.body.scrollWidth,
        over: [
          ...document.querySelectorAll(
            'td,.toolbar,.panelBody,.tabs,.metric,.actions,.titleBar,.top',
          ),
        ]
          .filter((e) => e.scrollWidth > e.clientWidth + 1)
          .map((e) => e.className),
      })),
    )
    if (width === 390) await page.screenshot({ path: 'docs/images/mobile.png' })
  }
} finally {
  await browser.close()
}
