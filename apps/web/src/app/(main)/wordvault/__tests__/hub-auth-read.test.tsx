// apps/web/src/app/(main)/wordvault/__tests__/hub-auth-read.test.tsx
// T-0469 — /wordvault 허브: 신원 조회 **실패**를 「로그인하면 …」(비로그인)으로 보이지 않는다.
//   (a) AuthApiError → state 'error' · 허브 조회 0 (b) getUser 거부 → 같다 (c) 오류와 함께 온 user 도 믿지 않는다
//   (d) 세션 없음 확정(오류 없음 · AuthSessionMissingError) → 'unauthenticated' (e) 로그인 · 조회 성공 'ready' · 조회 실패 'error'
//   (f) PC 1280 · 1440(실제 앱 CSS): 실제 WordVaultHub 'error' 화면의 다시 불러오기 ≥ 44 · Tab 초점 링 · 가로 넘침 0 · 페이지 오류 0
// 대역: getUser · 허브/면 조회 · WordVaultHub(받은 props 기록). 실제 Auth · DB 없음. WordVaultHub(T-0390)는 고치지 않는다.
import fs from 'node:fs'
import path from 'node:path'
import type { ReactElement, ReactNode } from 'react'
import { isValidElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { chromium } from '@playwright/test'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ user: 'u1' as string | null, authError: null as string | null, throws: false, reads: 0, readFails: false, hub: null as null | Record<string, unknown> }))
vi.mock('next/navigation', () => ({ redirect: (u: string) => { throw Error(`REDIRECT ${u}`) }, useRouter: () => ({ push() {}, replace() {}, refresh() {} }), usePathname: () => '/wordvault', useSearchParams: () => new URLSearchParams() }))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: {
      getUser: async () => {
        if (h.throws) throw Error('controlled getUser rejection')
        return { data: { user: h.user ? { id: h.user } : null }, error: h.authError ? { name: h.authError, message: 'controlled' } : null }
      },
    },
  }),
}))
vi.mock('@/lib/wordvault/hub-query', () => ({ loadHubData: async () => { h.reads++; if (h.readFails) throw Error('hub read failed'); return { total: 3 } } }))
vi.mock('@/lib/framework/word-progress-query', () => ({ fetchFacetSummary: async () => { h.reads++; return null } }))
vi.mock('@/components/wordvault/hub/WordVaultHub', () => ({ WordVaultHub: (p: Record<string, unknown>) => { h.hub = p; return null } }))
vi.mock('@/components/wordvault/hub/WordVaultHubChrome', () => ({ WordVaultHubChrome: ({ children }: { children: ReactNode }) => children }))
vi.mock('@/components/wordvault/hub/WordVaultHubSkeleton', () => ({ WordVaultHubSkeleton: () => null }))

import Page from '../page'

/** 페이지 트리에서 스트리밍 구획(HubSection) 요소를 찾아 직접 부른다 — 그 안이 신원 판정의 자리다. */
function findHubSection(node: unknown): ReactElement | null {
  if (!isValidElement(node)) return null
  const el = node as ReactElement<{ children?: unknown }>
  if (typeof el.type === 'function' && (el.type as { name?: string }).name === 'HubSection') return el
  const kids = el.props?.children
  for (const k of Array.isArray(kids) ? kids : [kids]) { const f = findHubSection(k); if (f) return f }
  return null
}
async function run() {
  const tree = await Page({ searchParams: {} })
  const section = findHubSection(tree)
  if (!section) throw Error('HubSection not found')
  const out = await (section.type as () => Promise<ReactElement>)()
  renderToStaticMarkup(out)
  return h.hub as { state: string; data: unknown }
}

beforeEach(() => { h.user = 'u1'; h.authError = null; h.throws = false; h.reads = 0; h.readFails = false; h.hub = null })

describe('신원 조회 실패는 비로그인이 아니다', () => {
  it("(a) AuthApiError(user 없음) → 'error' · 허브 조회 0", async () => {
    h.user = null; h.authError = 'AuthApiError'
    const p = await run()
    expect(p.state).toBe('error')
    expect(p.data).toBeNull()
    expect(h.reads).toBe(0)
  })
  it("(b) getUser 거부 → 'error' · 조회 0(오류 경계로 던지지 않는다)", async () => {
    h.throws = true
    const p = await run()
    expect(p.state).toBe('error')
    expect(h.reads).toBe(0)
  })
  it("(c) 오류와 함께 온 user 도 믿지 않는다 → 'error' · 조회 0", async () => {
    h.authError = 'AuthApiError'
    const p = await run()
    expect(p.state).toBe('error')
    expect(h.reads).toBe(0)
  })
})

describe('회귀', () => {
  it("(d) 세션 없음 확정(오류 없음 · AuthSessionMissingError) → 'unauthenticated'", async () => {
    h.user = null
    expect((await run()).state).toBe('unauthenticated')
    h.authError = 'AuthSessionMissingError'
    expect((await run()).state).toBe('unauthenticated')
    expect(h.reads).toBe(0)
  })
  it("(e) 로그인 · 조회 성공 'ready' · 조회 실패 'error'", async () => {
    expect((await run()).state).toBe('ready')
    expect(h.reads).toBe(2)
    h.readFails = true
    expect((await run()).state).toBe('error')
  })
})

const CSS = process.env.APP_CSS ? fs.readFileSync(path.resolve(process.env.APP_CSS), 'utf8') : ''
const SHOTS = process.env.SHOTS ? path.resolve(process.env.SHOTS) : null
const LABEL = process.env.SHOT_LABEL ?? 'fixed'

describe.skipIf(!CSS)('(f) PC 1280 · 1440 — 신원 조회 실패 화면(실제 WordVaultHub · 앱 CSS)', () => {
  it('다시 불러오기 ≥ 44 · Tab 초점 링 · 가로 넘침 0 · 페이지 오류 0 · 로그인 문구 없음', async () => {
    h.user = null; h.authError = 'AuthApiError'
    const p = await run()
    const { WordVaultHub } = await vi.importActual<typeof import('@/components/wordvault/hub/WordVaultHub')>('@/components/wordvault/hub/WordVaultHub')
    const body = renderToStaticMarkup(<WordVaultHub data={null} facets={null} state={p.state as 'error'} />)
    const doc = `<!DOCTYPE html><html lang="ko" data-skin="tines"><head><meta charset="utf-8"><style>${CSS}</style></head><body><a href="#" id="before">앞 링크</a><main>${body}</main></body></html>`
    const browser = await chromium.launch()
    const measures: Record<number, unknown> = {}
    try {
      for (const width of [1280, 1440]) {
        const page = await browser.newPage({ viewport: { width, height: 800 } })
        const errors: string[] = []
        page.on('pageerror', (e) => errors.push(String(e)))
        await page.setContent(doc)
        const text = await page.locator('main').innerText()
        await page.focus('#before')
        let reached = false
        for (let i = 0; i < 4 && !reached; i++) {
          await page.keyboard.press('Tab')
          reached = await page.evaluate(() => document.activeElement?.tagName === 'BUTTON')
        }
        await page.waitForTimeout(300)
        const m = await page.evaluate(() => { const el = document.activeElement as HTMLElement; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { label: el.textContent?.trim(), w: r.width, h: r.height, outline: `${cs.outlineStyle} ${cs.outlineWidth}`, shadow: cs.boxShadow } })
        const ov = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, vw: innerWidth }))
        if (SHOTS) {
          fs.mkdirSync(SHOTS, { recursive: true })
          await page.screenshot({ path: path.join(SHOTS, `pc-${width}-${LABEL}-hub-auth-error.png`) })
        }
        measures[width] = { state: p.state, text, reached, ...m, ov, errors }
        await page.close()
        expect(text).toContain('세지 못했어요')
        expect(text).not.toContain('로그인하면')
        expect(reached).toBe(true)
        expect(m.w).toBeGreaterThanOrEqual(44)
        expect(m.h).toBeGreaterThanOrEqual(44)
        expect(!m.outline.startsWith('none') || (m.shadow !== 'none' && !/ 0px 0px 0px 0px$/.test(m.shadow))).toBe(true)
        expect(ov.doc).toBeLessThanOrEqual(ov.vw)
        expect(errors).toEqual([])
      }
    } finally {
      await browser.close()
      if (SHOTS) fs.writeFileSync(path.join(SHOTS, `measure-${LABEL}.json`), JSON.stringify(measures, null, 2))
    }
  }, 120_000)
})
