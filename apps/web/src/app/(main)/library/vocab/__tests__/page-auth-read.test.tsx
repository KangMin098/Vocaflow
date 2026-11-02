// apps/web/src/app/(main)/library/vocab/__tests__/page-auth-read.test.tsx
// 공용 단어장(/library/vocab 서버 page) — 신원 조회 실패를 「로그아웃 · 구독 0 · 미진단」으로 그리지 않는다(T-0447).
//   세션이 없을 뿐(AuthSessionMissingError)이면 비로그인 → 기존 그리드 그대로. 그 밖의 오류 · 거부는 「불러오지 못함」 + /library/vocab 다시 열기.
//   Supabase 서버 클라이언트 · 조회 함수는 대역(double) — 실제 Auth · DB 요청 0. 그리드 · 머리는 받은 props 만 적는 표지로 대신한다.
//   선택적 PC 측정: LIBRARY_VOCAB_CSS(실제 앱 CSS 컴파일 파일)가 있으면 chromium 1280 · 1440 에서 패널을 잰다. 없으면 NOT_RUN(통과로 세지 않는다).
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const st = vi.hoisted(() => ({
  mode: 'user' as 'user' | 'auth-error' | 'auth-throws' | 'auth-missing',
  setsCalls: 0,
  subsCalls: 0,
  fromCalls: [] as string[],
  rpcCalls: 0,
}))

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: {
      getUser: async () => {
        if (st.mode === 'auth-throws') throw new Error('auth service down')
        if (st.mode === 'auth-error') return { data: { user: null }, error: { name: 'AuthRetryableFetchError', message: 'fetch failed', status: 0 } }
        if (st.mode === 'auth-missing') return { data: { user: null }, error: { name: 'AuthSessionMissingError', message: 'Auth session missing!' } }
        return { data: { user: { id: 'u1' } }, error: null }
      },
    },
    from: (t: string) => {
      st.fromCalls.push(t)
      const q = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: { current_v_level: 0, diagnostic_completed_at: null }, error: null }) }
      return q
    },
    rpc: async () => {
      st.rpcCalls++
      return { data: [], error: null }
    },
  }),
}))
vi.mock('@/lib/library/vocab/queries', () => ({
  fetchPublishedSets: async () => {
    st.setsCalls++
    return []
  },
  fetchUserSubscriptions: async (_c: unknown, userId: string | null) => {
    st.subsCalls++
    return userId ? new Set(['s1', 's2', 's3', 's4', 's5']) : new Set()
  },
}))
vi.mock('@/lib/library/vocab/rung', () => ({ measureLadderFill: () => [] }))
vi.mock('@/components/library/LibraryBrowseFrame', () => ({
  LibraryBrowseFrame: ({ children }: { children: unknown }) => createElement('div', { 'data-frame': '' }, children as never),
}))
vi.mock('@/components/library/vocab/VocabSeriesHeader', () => ({ VocabSeriesHeader: () => createElement('div', { 'data-testid': 'series-header' }) }))
vi.mock('@/components/library/vocab/VocabSetGrid', () => ({
  VocabSetGrid: (p: { isLoggedIn: boolean; subscribedIds: string[] }) =>
    createElement('div', { 'data-testid': 'vocab-grid', 'data-logged-in': String(p.isLoggedIn), 'data-subscribed': String(p.subscribedIds.length) }),
}))

import LibraryVocabPage from '../page'

async function render() {
  return renderToStaticMarkup(await LibraryVocabPage())
}

beforeEach(() => {
  st.mode = 'user'
  st.setsCalls = 0
  st.subsCalls = 0
  st.fromCalls = []
  st.rpcCalls = 0
})

describe('공용 단어장 — 신원 조회 실패는 로그아웃이 아니다(T-0447)', () => {
  it.each([
    ['(a) resolved 오류(AuthRetryableFetchError)', 'auth-error'],
    ['(b) getUser 거부', 'auth-throws'],
  ] as const)('%s → 불러오지 못함 · /library/vocab 다시 열기 · 구독 · 프로필 · 추천 조회 0 · 비로그인 그리드 없음', async (_n, mode) => {
    st.mode = mode
    const html = await render()
    expect(html).toContain('role="status"')
    expect(html).toContain('href="/library/vocab"')
    expect(html).toContain('다시 열기')
    expect(html).not.toContain('data-testid="vocab-grid"')
    expect(html).not.toContain('진단하기')
    expect(st.subsCalls).toBe(0)
    expect(st.fromCalls).toEqual([])
    expect(st.rpcCalls).toBe(0)
  })

  it('(c) AuthSessionMissingError → 기존 비로그인 그리드(isLoggedIn=false) · 프로필 · 추천 조회 0', async () => {
    st.mode = 'auth-missing'
    const html = await render()
    expect(html).toContain('data-testid="vocab-grid"')
    expect(html).toContain('data-logged-in="false"')
    expect(html).not.toContain('href="/library/vocab"')
    expect(st.fromCalls).toEqual([])
    expect(st.rpcCalls).toBe(0)
  })

  it('(d) 로그인 → 구독 조회 1회 · 구독 수 표시 · 로그인 그리드', async () => {
    const html = await render()
    expect(st.subsCalls).toBe(1)
    expect(html).toContain('data-logged-in="true"')
    expect(html).toContain('data-subscribed="5"')
    expect(html).toContain('5개')
    expect(html).not.toContain('href="/library/vocab"')
  })
})

const CSS = process.env.LIBRARY_VOCAB_CSS
const SHOTS = process.env.LIBRARY_VOCAB_SHOTS
const here = path.dirname(fileURLToPath(import.meta.url))
const web = path.resolve(here, '../../../../../..')
const req = createRequire(path.join(web, 'package.json'))

describe.runIf(!!CSS)('공용 단어장 신원 조회 실패 패널 — 실제 앱 CSS · PC', () => {
  for (const width of [1280, 1440]) {
    it(`${width}px — 다시 열기 44px 이상 · Tab 포커스 링 · 가로 넘침 없음`, async () => {
      st.mode = 'auth-error'
      const html = await render()
      const { chromium } = req('@playwright/test') as typeof import('@playwright/test')
      const browser = await chromium.launch()
      try {
        const page = await browser.newPage({ viewport: { width, height: 900 } })
        await page.route('**/*', (r) => r.abort())
        await page.setContent(`<!doctype html><html lang="ko"><head><meta charset="utf-8"></head><body><main id="main-content">${html}</main></body></html>`)
        await page.addStyleTag({ path: CSS as string })
        const link = page.locator('a[href="/library/vocab"]')
        expect(await link.count()).toBe(1)
        await page.keyboard.press('Tab')
        // transition 이 끝난 뒤 잰다
        await page.waitForTimeout(400)
        const m = await page.evaluate(() => {
          const el = document.activeElement as HTMLElement
          const r = el.getBoundingClientRect()
          const cs = getComputedStyle(el)
          return {
            href: el.getAttribute('href'),
            h: r.height,
            w: r.width,
            ring: cs.boxShadow !== 'none' || (cs.outlineStyle !== 'none' && cs.outlineWidth !== '0px'),
            overflow: document.documentElement.scrollWidth > window.innerWidth,
          }
        })
        console.log(`[pc ${width}]`, JSON.stringify(m))
        expect(m.href).toBe('/library/vocab')
        expect(m.h).toBeGreaterThanOrEqual(44)
        expect(m.w).toBeGreaterThanOrEqual(44)
        expect(m.ring).toBe(true)
        expect(m.overflow).toBe(false)
        if (SHOTS) {
          fs.mkdirSync(SHOTS, { recursive: true })
          await page.screenshot({ path: path.join(SHOTS, `library-vocab-auth-unavailable-${width}.png`), fullPage: true })
        }
      } finally {
        await browser.close()
      }
    }, 60_000)
  }
})
