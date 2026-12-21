import { chromium } from '@playwright/test'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'

const browser = await chromium.launch()
try {
  const desktop = { width: 1440, height: 940 }
  const page = await browser.newPage({
    viewport: desktop,
    locale: 'en-US',
    offline: true,
    reducedMotion: 'reduce',
  })
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const url = pathToFileURL(resolve('dist/index.html')).href
  mkdirSync('docs/images', { recursive: true })
  const shot = async (name: string) => {
    await page.evaluate(() => document.fonts.ready)
    await page.screenshot({ path: 'docs/images/' + name + '.png', fullPage: true })
  }
  async function sizes() {
    for (const width of [1280, 1024, 912, 768, 390, 360, 320]) {
      await page.setViewportSize({ width, height: 844 })
      const extra = await page.evaluate(
        () =>
          Math.max(document.body.scrollWidth, document.documentElement.scrollWidth) - innerWidth,
      )
      assert.equal(extra, 0, 'Horizontal overflow at ' + width)
    }
    await page.setViewportSize(desktop)
  }
  await page.goto(url + '?lang=ko')
  await page.locator('.scene').waitFor()
  await shot('home-ko')
  await sizes()
  await page.getByRole('button', { name: 'English' }).click()
  await shot('home')
  await sizes()
  await page.locator('.scene').click()
  await page.locator('.paired').waitFor()
  await shot('workspace')
  await page.getByRole('button', { name: 'Dark mode' }).click()
  await shot('dark')
  await page.getByRole('button', { name: 'Light mode' }).click()
  await sizes()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.locator('.items button').first().click()
  await shot('mobile')
  await sizes()
  for (const [key, button] of [
    ['rank', 'Compare 3 candidates'],
    ['split', 'Review 2 payments'],
  ]) {
    await page.goto(url + '?lang=en&case=' + key)
    await page.getByRole('button', { name: button, exact: true }).click()
    await page.getByRole('dialog').waitFor()
    await shot(key)
  }
  await page.goto(url + '?lang=en&case=evidence')
  await page.getByRole('dialog').waitFor()
  await shot('evidence')
  await sizes()
  for (const key of ['priority', 'review']) {
    await page.goto(url + '?lang=en&case=' + key)
    await page.locator(key === 'priority' ? '.aiReview' : '.reviewTable').waitFor()
    await shot(key)
    await sizes()
  }
  for (const locale of ['en', 'ko']) {
    await page.goto(url + '?lang=' + locale + '&case=compare')
    await page.locator('.duel').waitFor()
    await shot(locale === 'en' ? 'compare' : 'compare-ko')
    await sizes()
    if (locale === 'en') {
      await page.setViewportSize({ width: 390, height: 844 })
      await shot('compare-mobile')
      await page.setViewportSize(desktop)
    }
  }
  for (const lang of ['en', 'ko']) {
    await page.goto(url + '?lang=' + lang + '&case=quarter')
    await page.locator('.registerCard').waitFor()
    await shot(lang === 'en' ? 'quarter' : 'quarter-ko')
    await sizes()
    if (lang === 'ko') {
      await page.setViewportSize({ width: 390, height: 844 })
      await page.locator('.reportFilters .segments button').nth(1).click()
      await shot('quarter-mobile')
    }
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
