import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'tests/browser',
  workers: 1,
  timeout: 17000,
  use: { viewport: { width: 1366, height: 850 }, offline: true, actionTimeout: 4000 },
  reporter: 'line',
})
