// apps/web/e2e/play-reward-loop.config.ts
// Play 보상 루프 UI 픽스처 전용 — 격리 설정을 그대로 쓰고 testDir 만 e2e/ 로. 서버 불필요(모든 요청을 route 로 채운다).
import { defineConfig } from '@playwright/test'
import base from '../playwright.isolated.config'

export default defineConfig({ ...base, testDir: '.', testMatch: /play-reward-loop\.spec\.ts$/, reporter: [['list']] })
