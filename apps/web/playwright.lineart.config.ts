// apps/web/playwright.lineart.config.ts
// 작업 L — 라인아트 보기 e2e(옵션 꺼짐 픽셀 비교 · 켜짐 동기화 · 모드 · 모바일 · 스펙 없는 책).
// 서버는 띄우지 않는다 — 실행 전에 PLAYWRIGHT_BASE_URL 의 dev 서버가 떠 있어야 한다(포트 3000 상시 실행 금지).
// 계정은 매 실행 새로 만든다(tests/e2e/utils/fresh-account.ts) — 비밀번호는 남기지 않는다.
import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './tests/e2e-lineart',
  testMatch: '**/*.spec.ts',
  outputDir: './test-results/lineart',
  // 기준 이미지는 저장소에 둔다 — 작업 전 코드로 한 번 만들고(--update-snapshots) 그 뒤로는 비교만 한다
  snapshotPathTemplate: '{testDir}/__screenshots__/{projectName}/{arg}{ext}',
  updateSnapshots: 'none',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 240_000,
  expect: { timeout: 20_000, toHaveScreenshot: { animations: 'disabled', caret: 'hide', scale: 'css' } },
  reporter: [
    // 맨 앞 — 다른 reporter 가 읽기 전에 인증 세션 흔적을 가린다(2026-10-26 쿠키 노출)
    ['./tests/e2e/utils/secret-redact-reporter.ts'],
    ['list'],
    ['json', { outputFile: 'test-results/lineart/results.json' }],
  ],
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3100',
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
    colorScheme: 'light',
    trace: 'off',
    screenshot: 'off',
    video: 'off',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
  ],
})
