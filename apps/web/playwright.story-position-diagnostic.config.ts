// apps/web/playwright.story-position-diagnostic.config.ts
import {defineConfig} from '@playwright/test'
import path from 'node:path'
const evidence = path.resolve(__dirname, '../../work/lcp-story-redesign-20261116/complete-20261118/position-diagnostic-20261118')
export default defineConfig({
  testDir: './tests/e2e-live', testMatch: 'lcp-story-position-diagnostic.live.spec.ts',
  workers: 1, retries: 0, timeout: 900_000, expect: {timeout: 30_000},
  outputDir: path.join(evidence, 'artifacts'),
  reporter: [['./tests/e2e/utils/secret-redact-reporter.ts'], ['list'], ['json', {outputFile: path.join(evidence, 'playwright-results.json')}]],
  use: {baseURL: 'http://localhost:3108', headless: true, trace: 'off', video: 'off', screenshot: 'off', actionTimeout: 30_000, navigationTimeout: 120_000},
})
