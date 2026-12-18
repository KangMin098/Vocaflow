// apps/web/e2e/play-guide-walk.config.ts
// Play 가이드 걷기 UI 픽스처 전용 — 격리 설정을 그대로 쓰고 testDir 만 e2e/ 로. 서버 불필요(모든 요청을 route 로 채운다).
import { defineConfig } from '@playwright/test'
import base from '../playwright.isolated.config'

// PLAY_GUIDE_WEBKIT=1 로 같은 걷기를 WebKit에서 실행한다.
const webkit = process.env.PLAY_GUIDE_WEBKIT === '1'
export default defineConfig({
  ...base,
  projects: webkit ? [{ name: 'webkit', use: { browserName: 'webkit' } }] : base.projects,
  testDir: '.', testMatch: /play-guide-walk\.spec\.ts$/, reporter: [['list']],
})
