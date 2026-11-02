// apps/web/src/app/(main)/spellforge/__tests__/hub-auth-read.pc.test.tsx
// T-0402 PC 증거 — 실제 허브 page 가 신원 조회 실패 때 그리는 「불러오지 못함」 마크업을 실제 앱 CSS(globals.css 를 tailwind 로 컴파일한 파일)로
//   chromium 1280 · 1440 에 띄워 44px · 키보드 포커스 링 · 가로 넘침을 잰다. SPELLFORGE_HUB_CSS 가 없으면 실행하지 않는다(NOT_RUN — 통과로 세지 않는다).
//   서버 클라이언트는 대역(신원 조회 오류) — 실제 Auth · DB 요청 0. 레이아웃 셸(사이드바)은 띄우지 않는다.
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: () => {} }), usePathname: () => '/spellforge', useSearchParams: () => new URLSearchParams() }))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({ auth: { getUser: async () => ({ data: { user: null }, error: { name: 'AuthRetryableFetchError', message: 'fetch failed' } }) } }),
}))
vi.mock('@/lib/learner/session-queue-query', () => ({ fetchSessionQueue: async () => { throw new Error('must not be called') } }))
vi.mock('@/lib/scores/recent', () => ({ fetchRecentScores: async () => { throw new Error('must not be called') }, fetchBestScore: async () => { throw new Error('must not be called') } }))

import SpellForgeHubPage from '../page'

const CSS = process.env.SPELLFORGE_HUB_CSS
const SHOTS = process.env.SPELLFORGE_HUB_SHOTS
const here = path.dirname(fileURLToPath(import.meta.url))
const web = path.resolve(here, '../../../../..')
const req = createRequire(path.join(web, 'package.json'))

describe.runIf(!!CSS)('SpellForge 허브 신원 조회 실패 화면 — 실제 앱 CSS · PC', () => {
  for (const width of [1280, 1440]) {
    it(`${width}px — 다시 열기 44px 이상 · Tab 포커스 링 · 가로 넘침 없음`, async () => {
      const html = renderToStaticMarkup(await SpellForgeHubPage())
      const { chromium } = req('@playwright/test') as typeof import('@playwright/test')
      const browser = await chromium.launch()
      try {
        const page = await browser.newPage({ viewport: { width, height: 900 } })
        await page.route('**/*', (r) => r.abort())
        await page.setContent(`<!doctype html><html lang="ko"><head><meta charset="utf-8"></head><body><main id="main-content">${html}</main></body></html>`)
        await page.addStyleTag({ path: CSS as string })
        // transition-colors 가 스타일 적용 직후 기본색에서 넘어오는 중이다 — 끝난 뒤 잰다
        const link = page.locator('a[href="/spellforge"]')
        // 차가운 첫 실행에서는 스타일 적용이 늦다 — 최대 5초 동안 실제 버튼 배경이 칠해질 때까지 본다(끝내 안 칠해지면 실패)
        await page.waitForFunction(() => {
          const el = document.querySelector('a[href="/spellforge"]')
          return !!el && getComputedStyle(el).backgroundColor !== 'rgba(0, 0, 0, 0)'
        }, undefined, { timeout: 5_000 })
        await page.waitForTimeout(400)
        const colors = await link.evaluate((el) => { const cs = getComputedStyle(el); return [cs.backgroundColor, cs.color] })
        expect(colors[0]).not.toBe('rgba(0, 0, 0, 0)')
        expect(colors[0]).not.toBe(colors[1])
        const b = await link.evaluate((el) => { const r = el.getBoundingClientRect(); return { h: r.height, right: r.right } })
        expect(b.h).toBeGreaterThanOrEqual(44)
        expect(b.right).toBeLessThanOrEqual(width)
        await page.keyboard.press('Tab')
        await page.waitForTimeout(400)
        const f = await page.evaluate(() => { const el = document.activeElement as HTMLElement; const cs = getComputedStyle(el); return { href: el.getAttribute('href'), shadow: cs.boxShadow, outline: cs.outlineStyle } })
        expect(f.href).toBe('/spellforge')
        expect(f.shadow !== 'none' || f.outline !== 'none').toBe(true)
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
        expect(await page.locator('text=불러오지 못했어요').count()).toBe(1)
        if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `pc-${width}-hub-unavailable-focus.png`) })
      } finally {
        await browser.close()
      }
    })
  }
})
