// apps/web/tests/e2e-lineart/lineart-off.spec.ts
// 작업 L-4 ① — 「라인아트 보기」 꺼짐(기본) 화면이 작업 전 기준 이미지와 같다.
//   기준 이미지는 작업 전 코드(main 449fd429e)에서 `--update-snapshots` 로 한 번 만들었다 — 그 뒤로는 비교만 한다.
//   새로 생긴 토글 두 개만 숨기고(hide-lineart-toggles.css) 나머지 픽셀을 그대로 비교한다 — 토글이 자리를 밀면 여기서 깨진다.
import path from 'node:path'
import { test, expect, type Browser, type Page } from '@playwright/test'

import { seedReader, settleReader, type SeedReader } from './seed-reader'

const HIDE = path.join(__dirname, 'hide-lineart-toggles.css')
let seed: SeedReader

test.beforeAll(async ({ browser }) => {
  test.setTimeout(300_000)
  seed = await seedReader(browser, 'lineart-off')
})

async function newReaderPage(browser: Browser, viewport = { width: 1440, height: 900 }): Promise<Page> {
  const ctx = await browser.newContext({
    baseURL: process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3100',
    storageState: seed.statePath,
    viewport,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
    colorScheme: 'light',
  })
  return ctx.newPage()
}

async function openOff(page: Page) {
  // 옵션 꺼짐 = 기본값. 저장된 선호가 없다(새 계정 · 새 컨텍스트)
  await page.goto(`${seed.textPath}?mode=read`, { waitUntil: 'domcontentloaded', timeout: 120_000 })
  await settleReader(page)
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.mouse.move(0, 0)
  await page.waitForTimeout(400)
}

test.describe('라인아트 꺼짐 = 기존 화면 그대로', () => {
  test('데스크톱 1440 — 첫 화면 · 본문 · 플레이어', async ({ browser }) => {
    const page = await newReaderPage(browser)
    await openOff(page)
    await expect(page).toHaveScreenshot('off-desktop-viewport.png', { stylePath: HIDE })
    await expect(page.locator('article').first()).toHaveScreenshot('off-desktop-article.png', { stylePath: HIDE })
    await expect(page.getByRole('region', { name: '오디오 플레이어' })).toHaveScreenshot('off-desktop-player.png', { stylePath: HIDE })
    // 라인아트 패널 DOM 이 없다(꺼짐 = DOM 비용 0)
    await expect(page.locator('[data-lineart-panel]')).toHaveCount(0)
  })

  test('모바일 390 — 첫 화면', async ({ browser }) => {
    const page = await newReaderPage(browser, { width: 390, height: 844 })
    await openOff(page)
    await expect(page).toHaveScreenshot('off-mobile-viewport.png', { stylePath: HIDE })
    await expect(page.locator('[data-lineart-panel]')).toHaveCount(0)
  })
})
