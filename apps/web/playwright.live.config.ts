// apps/web/playwright.live.config.ts
// B01 실환경 수용 러너 전용 설정(tests/e2e-live) — 승인된 1회 실행에서만 돈다.
//   · 스펙은 맨 위에서 B01_LIVE_RUN=1 이 아니면 전부 skip 한다. 기본 실행·CI 에서는 절대 돌지 않는다.
//   · 재시도 0 · 워커 1 — 실패를 가리지 않고, 한 여정의 쓰기 상한을 단계 수로 고정한다.
//   · 1440×1000 Desktop Chrome(데스크톱 전용 제품).
//   · 서버는 B01_LIVE_RUN=1 이고 PLAYWRIGHT_BASE_URL 이 없을 때만 기존 dev 서버를 재사용(reuseExistingServer)한다.
//     수집(--list)·skip 확인 실행에서는 서버를 띄우지 않는다 — 공유 작업 공간의 3000 을 건드리지 않는다.
//   · 비밀값 리다이렉트 reporter 를 맨 앞에 둔다(인증 쿠키·JWT 가 산출물에 남지 않게).
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig, devices } from '@playwright/test'
import { parse as parseDotenv } from 'dotenv'

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:3000'
const liveRun = process.env.B01_LIVE_RUN === '1' || process.env.B04_LIVE_RUN === '1' || process.env.J07_V0_RUN === '1' || process.env.J07_V0_DRY === '1' || process.env.R0_CORE_DRY === '1' || process.env.R0_CORE_RUN === '1'

// 학습자 세션으로 하는 RLS 범위 행 수 읽기에 앱의 **공개** 값 두 개만 필요하다(브라우저에 그대로 노출되는 값).
// 학습자 자격은 여기서 읽지 않는다 — AI-Control bin/qa-withenv.mjs --dotenv 가 프로세스에만 주입한다. 이미 있는 env 는 덮지 않는다.
const PUBLIC_KEYS = ['NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_ANON_KEY'] as const
// LIVE_APP_ENV — 앱 env 가 없는 worktree 에서 실행할 때 공개 값 두 개만 읽을 파일 경로(값은 출력하지 않는다)
const appEnvPath = process.env.LIVE_APP_ENV ?? resolve(__dirname, './.env.local')
if (liveRun && existsSync(appEnvPath)) {
  const parsed = parseDotenv(readFileSync(appEnvPath))
  for (const key of PUBLIC_KEYS) {
    if (!process.env[key] && parsed[key]) process.env[key] = parsed[key]
  }
}

export default defineConfig({
  testDir: './tests/e2e-live',
  // Piper 음성 모델(~17MB) 내려받기 · 받아쓰기 5문장 · 재로그인까지 한 테스트에 든다
  timeout: 15 * 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  forbidOnly: true,
  retries: 0,
  workers: 1,
  reporter: [
    ['./tests/e2e/utils/secret-redact-reporter.ts'],
    ['list'],
    ['html', { open: 'never', outputFolder: 'playwright-report-live' }],
  ],
  use: {
    baseURL,
    viewport: { width: 1440, height: 1000 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'off',
    actionTimeout: 15_000,
    navigationTimeout: 45_000,
    headless: true,
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 1000 } } },
  ],
  webServer: liveRun && !process.env.PLAYWRIGHT_BASE_URL
    ? { command: 'pnpm dev', url: baseURL, reuseExistingServer: true, timeout: 120_000 }
    : undefined,
})
