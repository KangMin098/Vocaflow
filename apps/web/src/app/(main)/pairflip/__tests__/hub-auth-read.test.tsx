// apps/web/src/app/(main)/pairflip/__tests__/hub-auth-read.test.tsx
// PairFlip 허브(서버 page) — 신원 조회 실패를 비로그인 빈 허브(기록 0 · 풀 0)로 보여 주지 않는다(T-0421).
//   세션이 없을 뿐(AuthSessionMissingError)이면 비로그인 → 기존 화면 그대로. 그 밖의 오류 · 거부는 「불러오지 못함」 + /pairflip 다시 열기.
//   Supabase 서버 클라이언트 · 기록 · 풀 · 보유 총수 조회는 대역(double)이다 — 실제 Auth · DB 요청 0.
//   아래 PC 블록은 PAIRFLIP_HUB_CSS(실제 globals.css 를 tailwind 로 컴파일한 파일)가 있을 때만 돈다 — 없으면 NOT_RUN(통과로 세지 않는다).
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const st = vi.hoisted(() => ({
  mode: 'user' as 'user' | 'guest' | 'auth-error' | 'auth-throws' | 'auth-missing',
  statsCalls: 0,
  pairsCalls: 0,
  countCalls: 0,
  count: 7 as number | null,
  pairs: [] as { word: string; meaning: string }[],
}))

vi.mock('server-only', () => ({}))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: () => {} }), usePathname: () => '/pairflip', useSearchParams: () => new URLSearchParams() }))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: {
      getUser: async () => {
        if (st.mode === 'auth-throws') throw new Error('auth service down')
        if (st.mode === 'auth-error') return { data: { user: null }, error: { name: 'AuthRetryableFetchError', message: 'fetch failed', status: 0 } }
        if (st.mode === 'auth-missing') return { data: { user: null }, error: { name: 'AuthSessionMissingError', message: 'Auth session missing!' } }
        if (st.mode === 'guest') return { data: { user: null }, error: null }
        return { data: { user: { id: 'u1' } }, error: null }
      },
    },
    from: () => {
      const q = {
        select: () => q,
        eq: () => q,
        then: (res: (r: { error: null | { message: string }; count: number | null }) => unknown) => {
          st.countCalls++
          return Promise.resolve(res({ error: null, count: st.count }))
        },
      }
      return q
    },
  }),
}))
vi.mock('@/lib/pairflip/stats', () => ({
  PAIRFLIP_STATS_ZERO: { bestScore: 0, maxCombo: 0, gamesPlayed: 0 },
  fetchPairFlipStats: async () => {
    st.statsCalls++
    return { bestScore: 1200, maxCombo: 5, gamesPlayed: 3 }
  },
}))
vi.mock('@/lib/pairflip/due-pairs', () => ({
  PAIRFLIP_MAX_PAIRS: 10,
  fetchDuePairs: async () => {
    st.pairsCalls++
    return st.pairs
  },
}))

import PairFlipHubPage from '../page'

async function render() {
  return renderToStaticMarkup(await PairFlipHubPage())
}
const calls = () => st.statsCalls + st.pairsCalls + st.countCalls

beforeEach(() => {
  st.statsCalls = 0
  st.pairsCalls = 0
  st.countCalls = 0
  st.count = 7
  st.pairs = []
})

describe('PairFlip 허브 — 신원 조회 실패는 비로그인 빈 허브가 아니다', () => {
  it.each([
    ['resolved 오류(AuthRetryableFetchError)', 'auth-error'],
    ['getUser 거부', 'auth-throws'],
  ] as const)('%s → 불러오지 못함 · /pairflip 다시 열기 · 기록 · 풀 · 총수 조회 0 · 빈 허브 아님', async (_n, mode) => {
    st.mode = mode
    const html = await render()
    expect(html).toMatch(/불러오지 못했어요/)
    expect(html).toMatch(/href="\/pairflip"/)
    expect(html).toMatch(/role="status"/)
    expect(html).not.toMatch(/aria-label="이번 판 단어"/)
    expect(html).not.toMatch(/0개/)
    expect(calls()).toBe(0)
  })

  it('다시 열기 링크는 44px 이상 높이 클래스 · 보이는 포커스 클래스를 갖는다', async () => {
    st.mode = 'auth-error'
    const a = /<a[^>]*href="\/pairflip"[^>]*>/.exec(await render())?.[0] ?? ''
    expect(a).toMatch(/min-h-11/)
    expect(a).toMatch(/focus-visible:ring/)
  })

  it.each([
    ['세션 없음(AuthSessionMissingError) — 비로그인', 'auth-missing'],
    ['user null · 오류 없음 — 비로그인', 'guest'],
  ] as const)('%s → 기존 비로그인 허브 그대로 · 조회 0', async (_n, mode) => {
    st.mode = mode
    const html = await render()
    expect(html).not.toMatch(/불러오지 못했어요/)
    expect(html).toMatch(/aria-label="이번 판 단어"/)
    expect(calls()).toBe(0)
  })

  it('로그인 → 기록 · 풀 · 총수 각 1회 · 실제 풀 단어와 보유 총수(T-0417 경로 그대로)', async () => {
    st.mode = 'user'
    st.pairs = [{ word: 'alpha', meaning: '알파' }, { word: 'beta', meaning: '베타' }]
    const html = await render()
    expect(html).not.toMatch(/불러오지 못했어요/)
    expect([st.statsCalls, st.pairsCalls, st.countCalls]).toEqual([1, 1, 1])
    expect(html).toMatch(/내 단어 7개 중 2개/)
  })

  it('로그인 · 총수 읽기 실패(null) → 0 이 아니라 「내 단어 중 N개」(T-0417 유지)', async () => {
    st.mode = 'user'
    st.count = null
    st.pairs = [{ word: 'alpha', meaning: '알파' }]
    const html = await render()
    expect(html).toMatch(/내 단어 중 1개/)
  })
})

const CSS = process.env.PAIRFLIP_HUB_CSS
const SHOTS = process.env.PAIRFLIP_HUB_SHOTS
const here = path.dirname(fileURLToPath(import.meta.url))
const web = path.resolve(here, '../../../../..')
const req = createRequire(path.join(web, 'package.json'))

describe.runIf(!!CSS)('PairFlip 허브 신원 조회 실패 화면 — 실제 앱 CSS · PC', () => {
  for (const width of [1280, 1440]) {
    it(`${width}px — 다시 열기 44px 이상 · Tab 포커스 링 · 가로 넘침 없음`, async () => {
      st.mode = 'auth-error'
      const html = await render()
      expect(calls()).toBe(0)
      const { chromium } = req('@playwright/test') as typeof import('@playwright/test')
      const browser = await chromium.launch()
      try {
        const page = await browser.newPage({ viewport: { width, height: 900 } })
        await page.route('**/*', (r) => r.abort())
        await page.setContent(`<!doctype html><html lang="ko"><head><meta charset="utf-8"></head><body><main id="main-content">${html}</main></body></html>`)
        await page.addStyleTag({ path: CSS as string })
        await page.waitForFunction(() => {
          const el = document.querySelector('a[href="/pairflip"]')
          return !!el && getComputedStyle(el).backgroundColor !== 'rgba(0, 0, 0, 0)'
        }, undefined, { timeout: 5_000 })
        await page.waitForTimeout(400)
        const link = page.locator('a[href="/pairflip"]')
        const colors = await link.evaluate((el) => { const cs = getComputedStyle(el); return [cs.backgroundColor, cs.color] })
        expect(colors[0]).not.toBe(colors[1])
        const b = await link.evaluate((el) => { const r = el.getBoundingClientRect(); return { h: r.height, right: r.right } })
        expect(b.h).toBeGreaterThanOrEqual(44)
        expect(b.right).toBeLessThanOrEqual(width)
        const hier = await page.evaluate(() => {
          const h = document.querySelector('h1') as HTMLElement
          const p = document.querySelector('section p') as HTMLElement
          return { h: parseFloat(getComputedStyle(h).fontSize), p: parseFloat(getComputedStyle(p).fontSize) }
        })
        expect(hier.h).toBeGreaterThan(hier.p)
        await page.keyboard.press('Tab')
        await page.waitForTimeout(400)
        const f = await page.evaluate(() => { const el = document.activeElement as HTMLElement; const cs = getComputedStyle(el); return { href: el.getAttribute('href'), shadow: cs.boxShadow, outline: cs.outlineStyle } })
        expect(f.href).toBe('/pairflip')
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
