import { chromium } from '@playwright/test'
import gifenc from 'gifenc'
import { PNG } from 'pngjs'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const { GIFEncoder, quantize, applyPalette } = gifenc
const gif = GIFEncoder()
const browser = await chromium.launch()
const dir = 'docs/images'
mkdirSync(dir, { recursive: true })
const size = { width: 1240, height: 920 }
try {
  const page = await browser.newPage({
    offline: true,
    locale: 'en-US',
    viewport: size,
    recordVideo: { dir: 'test-results/clips', size },
    reducedMotion: 'reduce',
  })
  const video = page.video()
  page.setDefaultTimeout(5000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const button = (name) => page.getByRole('button', { name, exact: true })
  const frame = async (delay = 1350) => {
    await page.waitForTimeout(170)
    const { width, height, data } = PNG.sync.read(await page.screenshot())
    const pixels = new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
    const palette = quantize(pixels, 192)
    gif.writeFrame(applyPalette(pixels, palette), width, height, { palette, delay })
    await page.waitForTimeout(Math.max(delay - 400, 150))
  }
  const click = async (name, duration = 1350) => {
    const item = button(name)
    await item.hover()
    await page.waitForTimeout(160)
    await item.click()
    await frame(duration)
  }
  await page.goto(pathToFileURL(resolve('dist/index.html')).href + '?lang=en')
  await button('Try sample data').waitFor()
  await page.evaluate(() => document.fonts.ready)
  await frame(1800)
  await click('Try sample data', 1600)
  await click('Inspect Capsule')
  await click('Compare 3 candidates', 2300)
  await page.locator('.ranking button').first().click()
  await frame(1300)
  await click('Confirm selected', 1050)
  await click('Inspect Focalpoint', 1100)
  await click('Review 2 payments', 2300)
  await click('Confirm allocation', 1200)
  await click('Export', 1600)
  const download = page.waitForEvent('download')
  await click('Download CSV', 1200)
  assert.equal(await (await download).failure(), null)
  assert.deepEqual(errors, [])
  gif.finish()
  writeFileSync(dir + '/walkthrough.gif', gif.bytes())
  await page.close()
  await video.saveAs(dir + '/walkthrough.webm')
} finally {
  await browser.close()
}
