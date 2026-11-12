// apps/web/playwright.prod-smoke.config.ts
// 배포 후 읽기 전용 스모크(R0-DEPLOY · VG-L2-D2 production smoke) — 서버를 띄우지 않는다.
// 대상은 SMOKE_BASE_URL(필수). 예: SMOKE_BASE_URL=https://<배포 도메인> pnpm --filter web exec playwright test -c playwright.prod-smoke.config.ts
import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './tests/e2e-smoke',
  timeout: 60_000,
  retries: 0,
  workers: 2,
  reporter: [['list'], ['json', { outputFile: 'playwright-report-prod-smoke/results.json' }]],
  use: {
    baseURL: process.env.SMOKE_BASE_URL,
    viewport: { width: 1440, height: 1000 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 1000 } } }],
})
