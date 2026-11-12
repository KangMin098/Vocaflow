// apps/web/src/components/textviewer/__tests__/TextHubContent-vocab-read-state.test.tsx
// LIBRARY-SUBSCRIPTION-READ-STATE-20261102 — 구독 단어장 읽기의 확인 중 · 실패는 「단어장 0개 / 첫 사용」이 아니다.
// 실제 useSubscribedSets(SWR) + 실제 TextHubContent · MyLibraryCarousel 을 브라우저(chromium)에 마운트해 반례를 재현한다:
// 조회 오류(resolved error) · 거절(rejected) · 계정 확인 실패 → 확인 못 함 · 확인 중 → 빈 화면 아님 · 진짜 성공 빈 목록 → 첫 사용 ·
// 다시 불러오기(같은 읽기) → 채워짐 / 빈 목록 / 여전히 실패 · 도서가 있으면 도서는 그대로 · 이전 계정의 늦은 응답이 지금 칸을 덮지 않음 · 키보드.
// node 환경에 DOM 이 없어 esbuild 로 묶은 실제 컴포넌트를 127.0.0.1 정적 서버 + Playwright chromium 으로 돌린다.
// Supabase 클라이언트 · useTexts · useUserVLevel · next/navigation · link · image 는 대역이다(실제 Auth · DB · 네트워크 없음, 쓰기 없음).
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import type { Browser, Page } from '@playwright/test'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const here = path.dirname(fileURLToPath(import.meta.url))
const web = path.resolve(here, '../../../..')
const req = createRequire(path.join(web, 'package.json'))
const { chromium } = req('@playwright/test') as typeof import('@playwright/test')
const esbuild = createRequire(req.resolve('vite'))('esbuild') as { build: (o: Record<string, unknown>) => Promise<unknown> }

// 구독 조회 대역 — 요청마다 테스트가 결과를 정한다(지연 응답). getUser 도 같은 방식
const SUPABASE_DOUBLE = `
const w = globalThis
w.__q = []          // 구독 조회 요청 [{ user, settle }]
w.__auth = []       // getUser 요청
const chain = (user) => {
  const c = { select: () => c, eq: (_k, v) => { user = v; return c }, order: () => new Promise((res, rej) => { w.__q.push({ user, res, rej }) }) }
  return c
}
const client = {
  auth: {
    getUser: () => new Promise((res, rej) => { w.__auth.push({ res, rej }) }),
    // 인증 이벤트 대역 — 테스트가 __emitAuth(event, userId) 로 같은 마운트에 계정 변경을 보낸다
    onAuthStateChange: (cb) => { (w.__authSubs ??= []).push(cb); return { data: { subscription: { unsubscribe: () => { w.__authSubs = w.__authSubs.filter((f) => f !== cb) } } } } },
  },
  from: (t) => { if (t !== 'user_word_set_subscriptions') throw new Error('unexpected table ' + t); return chain(null) },
}
w.__emitAuth = (event, id) => (w.__authSubs ?? []).forEach((cb) => cb(event, id ? { user: { id } } : null))
export function createClient() { return client }
`
const TEXTS_DOUBLE = `
export function useTexts() { return globalThis.__texts }
`
const VLEVEL_DOUBLE = `export function useUserVLevel() { return null }`
const NAV_DOUBLE = `
export function useRouter() { return { replace: (h) => (globalThis.__nav ??= []).push(h), push: () => {}, refresh: () => {}, prefetch: () => {} } }
export function usePathname() { return '/text' }
export function useSearchParams() { return new URLSearchParams() }
`
const LINK_DOUBLE = `
import { createElement } from 'react'
export default function Link({ href, children, prefetch, scroll, replace, ...rest }) { return createElement('a', { href: typeof href === 'string' ? href : String(href), ...rest }, children) }
`
const IMAGE_DOUBLE = `
import { createElement } from 'react'
export default function Image({ src, alt, width, height, fill, priority, sizes, ...rest }) { return createElement('img', { src: typeof src === 'string' ? src : '', alt, width, height, ...rest }) }
`
const ENTRY = `
import { useState } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { SWRConfig } from 'swr'
import { TextHubContent } from '@/components/textviewer/TextHubContent'
const book = { id: 'b1', title: 'The Little Prince', author: 'Saint-Exupéry', cefrLevel: 'B1', category: 'novel', preview: '', wordCount: 1000, progressPercent: 20, totalPages: 10, currentPage: 2, coverGradient: { from: '#ddd', to: '#bbb' }, addedAt: new Date('2026-10-01'), lastStudiedAt: null, isBookmarked: false, bookId: 'lb1', nextTextId: 't1', chapterCount: 10, completedChapters: 2 }
const empty = { texts: [], isLoading: false, error: null, stats: { total: 0, conquered: 0, inProgress: 0, notStarted: 0 }, continueText: null, refresh: () => {} }
const withBook = { ...empty, texts: [book], stats: { total: 1, conquered: 0, inProgress: 1, notStarted: 0 } }
const cache = new Map()
function App() {
  const [s, setS] = useState(window.__init)
  window.__set = (patch) => flushSync(() => setS((x) => ({ ...x, ...patch })))
  globalThis.__texts = s.books ? withBook : empty
  return <SWRConfig value={{ provider: () => cache, dedupingInterval: 0 }}><TextHubContent key={s.mount} view={s.view ?? null} textbookCount={1} textbooksSlot={<p>담은 교재 내용</p>} /></SWRConfig>
}
createRoot(document.getElementById('root')).render(<App />)
`

const WIDTH = Number(process.env.LSR_WIDTH ?? 1280)
const SHOTS = process.env.LSR_SHOTS
const shot = (page: Page, name: string) => (SHOTS ? page.screenshot({ path: path.join(SHOTS, `pc-${WIDTH}-${name}.png`), fullPage: true }) : Promise.resolve())

let browser: Browser
let server: http.Server
let url = ''

beforeAll(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lsr-'))
  const files: Record<string, string> = { 'supabase.ts': SUPABASE_DOUBLE, 'texts.ts': TEXTS_DOUBLE, 'vlevel.ts': VLEVEL_DOUBLE, 'nav.ts': NAV_DOUBLE, 'link.ts': LINK_DOUBLE, 'image.ts': IMAGE_DOUBLE, 'actions.ts': 'export async function unsubscribeSet() { return { ok: true } }', 'entry.tsx': ENTRY }
  for (const [f, src] of Object.entries(files)) fs.writeFileSync(path.join(dir, f), src)
  await esbuild.build({
    entryPoints: [path.join(dir, 'entry.tsx')],
    bundle: true,
    outfile: path.join(dir, 'app.js'),
    format: 'esm',
    jsx: 'automatic',
    logLevel: 'error',
    banner: { js: 'globalThis.process ??= { env: {} };' },
    define: { 'process.env.NODE_ENV': '"development"', 'process.env.NEXT_PUBLIC_SUPABASE_URL': '"http://127.0.0.1:9"', 'process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY': '"double"' },
    nodePaths: [path.join(web, 'node_modules')],
    loader: { '.css': 'empty', '.png': 'empty', '.webp': 'empty', '.svg': 'empty' },
    alias: {
      '@/lib/supabase/client': path.join(dir, 'supabase.ts'),
      '@/hooks/useTexts': path.join(dir, 'texts.ts'),
      '@/hooks/useUserVLevel': path.join(dir, 'vlevel.ts'),
      'next/navigation': path.join(dir, 'nav.ts'),
      'next/link': path.join(dir, 'link.ts'),
      'next/image': path.join(dir, 'image.ts'),
      // 회수된 단어장 정리 버튼(WP-A)의 서버 액션 — 브라우저 묶음에 서버 모듈을 넣지 않는다
      '@/app/(main)/library/vocab/actions': path.join(dir, 'actions.ts'),
      // 기준 재현용(선택) — LSR_BASE_DIR 에 고정 ref 의 훅 · 허브 파일을 두면 같은 반례가 그 코드에서 실패하는 것을 본다
      ...(process.env.LSR_BASE_DIR
        ? {
            '@/hooks/useSubscribedSets': path.join(process.env.LSR_BASE_DIR, 'useSubscribedSets.ts'),
            '@/components/textviewer/TextHubContent': path.join(process.env.LSR_BASE_DIR, 'TextHubContent.tsx'),
            ...(fs.existsSync(path.join(process.env.LSR_BASE_DIR, 'MyLibraryCarousel.tsx')) ? { '@/components/textviewer/MyLibraryCarousel': path.join(process.env.LSR_BASE_DIR, 'MyLibraryCarousel.tsx') } : {}),
          }
        : {}),
      'server-only': path.join(web, 'src/test/server-only-stub.ts'),
      '@': path.join(web, 'src'),
    },
  })
  // 화면 확인용(선택) — LSR_CSS 로 실제 globals.css + Tailwind 결과를 넣는다
  const css = process.env.LSR_CSS ? (fs.copyFileSync(process.env.LSR_CSS, path.join(dir, 'app.css')), '<link rel="stylesheet" href="app.css">') : ''
  fs.writeFileSync(path.join(dir, 'index.html'), `<!doctype html><html lang="ko"><head><meta charset="utf-8">${css}</head><body><div id="root"></div><script type="module" src="app.js"></script></body></html>`)
  server = http.createServer((q, s) => {
    const f = path.join(dir, new URL(q.url ?? '/', 'http://x').pathname.slice(1) || 'index.html')
    if (!f.startsWith(dir) || !fs.existsSync(f)) return void (s.writeHead(404), s.end())
    s.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html; charset=utf-8' })
    fs.createReadStream(f).pipe(s)
  })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  url = `http://127.0.0.1:${(server.address() as { port: number }).port}/index.html`
  browser = await chromium.launch()
}, 120_000)

afterAll(async () => {
  await browser?.close()
  server?.close()
})

type Init = { books?: boolean; view?: string | null; mount?: number }
type Q = { user: string | null; res: (v: unknown) => void; rej: (e: unknown) => void }
type W = { __q: Q[]; __auth: { res: (v: unknown) => void; rej: (e: unknown) => void }[]; __init: Init; __set: (p: Partial<Init>) => void }

const ROW = { subscribed_at: '2026-10-30T00:00:00Z', shared_word_sets: { id: 's1', title: '수능 핵심 어휘', description: null, category: 'csat', cefr_level: 'B2', cover_emoji: null, word_count: 120, is_published: true } }

async function fresh(init: Init = {}): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: WIDTH, height: 900 } })
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.route('**/*', (r) => (r.request().url().startsWith('http://127.0.0.1') ? r.continue() : r.abort()))
  await page.addInitScript((i) => {
    ;(window as unknown as W).__init = i
  }, init)
  await page.goto(url)
  await page.waitForFunction(() => (window as unknown as W).__auth?.length > 0, null, { timeout: 10_000 }).catch((e) => {
    throw new Error(`mount failed: ${errors.join(' | ')} ${String(e)}`)
  })
  ;(page as Page & { __errors: string[] }).__errors = errors
  return page
}
const errorsOf = (page: Page) => (page as Page & { __errors: string[] }).__errors
const signIn = (page: Page, i: number, user: string | null, fail: 'reject' | 'error' | null = null) =>
  page.evaluate(
    ([i, user, fail]) => {
      const a = (window as unknown as W).__auth[i as number]
      if (fail === 'reject') a.rej(new Error('network'))
      else if (fail === 'error') a.res({ data: { user: null }, error: { name: 'AuthRetryableFetchError', message: 'fetch failed' } })
      else a.res({ data: { user: user ? { id: user } : null }, error: null })
    },
    [i, user, fail] as const,
  )
const waitQuery = (page: Page, n: number) => page.waitForFunction((n) => (window as unknown as W).__q.length >= n, n, { timeout: 10_000 })
const settleQuery = (page: Page, i: number, how: 'rows' | 'empty' | 'error' | 'reject') =>
  page.evaluate(
    ([i, how, row]) => {
      const q = (window as unknown as W).__q[i as number]
      if (how === 'reject') q.rej(new Error('socket hang up'))
      else if (how === 'error') q.res({ data: null, error: { code: '57014', message: 'canceling statement due to statement timeout' } })
      else q.res({ data: how === 'rows' ? [row] : [], error: null })
    },
    [i, how, ROW] as const,
  )
const text = (page: Page) => page.evaluate(() => document.body.textContent ?? '')
const tick = (page: Page) => page.evaluate(() => new Promise((r) => setTimeout(r, 60)))
const FIRST_USE = '여기서 시작합니다'
const NO_SETS = '아직 구독한 단어장이 없어요'
const UNAVAILABLE = '구독한 단어장을 확인하지 못했어요'

describe('내 라이브러리 — 구독 단어장 읽기 상태 (마운트 · chromium)', () => {
  for (const how of ['error', 'reject'] as const) {
    it(`구독 조회 ${how === 'error' ? '오류 응답(resolved error)' : '거절(rejected)'} → 확인 못 함 · 첫 사용/0개라고 말하지 않음`, async () => {
      const page = await fresh()
      await signIn(page, 0, 'u1')
      await waitQuery(page, 1)
      await settleQuery(page, 0, how)
      await page.waitForSelector('[role="alert"]')
      const t = await text(page)
      expect(t).toContain(UNAVAILABLE)
      expect(t).not.toContain(FIRST_USE)
      expect(t).not.toContain(NO_SETS)
      expect(t).toContain('Textbooks 1권')
      if (how === 'error') await shot(page, 'vocab-unavailable')
      expect(errorsOf(page)).toEqual([])
      await page.close()
    }, 60_000)
  }

  it('계정 확인 실패(getUser 거절 · 세션 없음 외 오류) → 확인 못 함, 다시 불러오기는 계정부터 다시 읽는다', async () => {
    const page = await fresh()
    await signIn(page, 0, null, 'reject')
    await page.waitForSelector('[role="alert"]')
    expect(await text(page)).not.toContain(FIRST_USE)
    await page.click('button:has-text("단어장 다시 불러오기")')
    await page.waitForFunction(() => (window as unknown as W).__auth.length === 2)
    await signIn(page, 1, null, 'error')
    await page.waitForSelector('[role="alert"]')
    expect(await text(page)).not.toContain(FIRST_USE)
    expect(await page.evaluate(() => (window as unknown as W).__q.length)).toBe(0)
    await page.close()
  }, 60_000)

  it('확인 중(계정 · 조회 응답 전) → 빈 화면이 아니다', async () => {
    const page = await fresh()
    expect(await text(page)).not.toContain(FIRST_USE)
    await signIn(page, 0, 'u1')
    await waitQuery(page, 1)
    await tick(page)
    const t = await text(page)
    expect(t).not.toContain(FIRST_USE)
    expect(t).not.toContain(NO_SETS)
    expect(await page.locator('[aria-busy="true"]').count()).toBe(1)
    await page.close()
  }, 60_000)

  it('진짜 성공한 빈 목록 · 로그아웃 확정 → 첫 사용 화면은 그대로', async () => {
    const page = await fresh()
    await signIn(page, 0, 'u1')
    await waitQuery(page, 1)
    await settleQuery(page, 0, 'empty')
    await page.waitForSelector(`text=${FIRST_USE}`)
    await page.close()
    const out = await fresh()
    await out.evaluate(() => (window as unknown as W).__auth[0].res({ data: { user: null }, error: { name: 'AuthSessionMissingError', message: 'Auth session missing!' } }))
    await out.waitForSelector(`text=${FIRST_USE}`)
    await out.close()
  }, 60_000)

  for (const [after, expectText] of [
    ['rows', '수능 핵심 어휘'],
    ['empty', FIRST_USE],
    ['error', UNAVAILABLE],
  ] as const) {
    it(`실패 뒤 다시 불러오기(같은 읽기 · 같은 계정) → ${after === 'rows' ? '채워짐' : after === 'empty' ? '진짜 빈 목록' : '여전히 실패'}`, async () => {
      const page = await fresh()
      await signIn(page, 0, 'u1')
      await waitQuery(page, 1)
      await settleQuery(page, 0, 'error')
      await page.waitForSelector('[role="alert"]')
      await page.click('button:has-text("단어장 다시 불러오기")')
      await waitQuery(page, 2)
      const qs = await page.evaluate(() => (window as unknown as W).__q.map((q) => q.user))
      expect(qs).toEqual(['u1', 'u1'])
      await settleQuery(page, 1, after)
      await page.waitForFunction((t) => document.body.textContent?.includes(t), expectText)
      if (after === 'error') expect(await page.locator('[role="alert"]').count()).toBe(1)
      else expect(await text(page)).not.toContain(UNAVAILABLE)
      if (after === 'rows') await shot(page, 'vocab-recovered')
      await page.close()
    }, 60_000)
  }

  it('도서가 있으면 도서 면은 그대로 · 단어장 실패는 한 줄로만 알린다 / 단어장 면을 보면 그 칸만 실패 + 다른 면 링크', async () => {
    const page = await fresh({ books: true })
    await signIn(page, 0, 'u1')
    await waitQuery(page, 1)
    await settleQuery(page, 0, 'error')
    await page.waitForSelector('[data-vocab-lane="error"]')
    let t = await text(page)
    expect(t).toContain('The Little Prince')
    expect(t).toContain('단어장 수는 아직 모르는 값이에요')
    expect(t).not.toContain('자료를 확인하지 못했어요')
    await shot(page, 'books-with-vocab-failure')
    await page.evaluate(() => (window as unknown as W).__set({ view: 'vocab' }))
    t = await text(page)
    expect(t).toContain(UNAVAILABLE)
    expect(t).not.toContain(NO_SETS)
    expect(await page.locator('nav[aria-label="다른 면 보기"] a').evaluateAll((as) => as.map((a) => [a.textContent, a.getAttribute('href')]))).toEqual([
      ['Books 1권', '/text?view=books'],
      ['Textbooks 1권', '/text?view=textbooks'],
    ])
    await page.close()
  }, 60_000)

  it('이전 계정의 늦은 응답은 지금 계정의 칸을 덮지 않는다(SWR 키 · 다시 마운트)', async () => {
    const page = await fresh({ mount: 1 })
    await signIn(page, 0, 'uA')
    await waitQuery(page, 1)
    // 계정이 바뀐 새 마운트(같은 SWR 캐시) — B 는 진짜 빈 목록
    await page.evaluate(() => (window as unknown as W).__set({ mount: 2 }))
    await page.waitForFunction(() => (window as unknown as W).__auth.length === 2)
    await signIn(page, 1, 'uB')
    await waitQuery(page, 2)
    await settleQuery(page, 1, 'empty')
    await page.waitForSelector(`text=${FIRST_USE}`)
    // A 의 늦은 응답(채워진 목록)
    await settleQuery(page, 0, 'rows')
    await tick(page)
    const t = await text(page)
    expect(t).toContain(FIRST_USE)
    expect(t).not.toContain('수능 핵심 어휘')
    await page.close()
  }, 60_000)

  it('키보드: Tab 으로 다시 불러오기에 닿고 Enter 로 같은 읽기 · 보이는 초점 · 44px', async () => {
    const page = await fresh()
    await signIn(page, 0, 'u1')
    await waitQuery(page, 1)
    await settleQuery(page, 0, 'error')
    await page.waitForSelector('[role="alert"]')
    let hit = false
    for (let i = 0; i < 40 && !hit; i++) {
      await page.keyboard.press('Tab')
      hit = await page.evaluate(() => /단어장 다시 불러오기/.test(document.activeElement?.textContent ?? ''))
    }
    expect(hit).toBe(true)
    const geo = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement
      const r = el.getBoundingClientRect()
      const cs = getComputedStyle(el)
      return { h: r.height, ring: cs.outlineStyle !== 'none' || cs.boxShadow !== 'none', fv: el.matches(':focus-visible') }
    })
    expect(geo.fv).toBe(true)
    if (process.env.LSR_CSS) {
      expect(geo.h).toBeGreaterThanOrEqual(44)
      expect(geo.ring).toBe(true)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
    }
    await shot(page, 'keyboard-retry-focus')
    await page.keyboard.press('Enter')
    await waitQuery(page, 2)
    await page.close()
  }, 60_000)

  // ── run 2(Root C1) — 같은 마운트 계정 변경 · 늦은 getUser · 자동 오류 재시도 없음 · 모르는 수의 Decks 탭 ──
  it('같은 마운트에서 A → B 인증 이벤트: B 를 읽고, A 의 늦은 응답은 B 칸을 덮지 않는다', async () => {
    const page = await fresh({ books: true })
    await signIn(page, 0, 'uA')
    await waitQuery(page, 1)
    await page.evaluate(() => (window as unknown as { __emitAuth: (e: string, id: string) => void }).__emitAuth('SIGNED_IN', 'uB'))
    await waitQuery(page, 2)
    expect(await page.evaluate(() => (window as unknown as W).__q.map((q) => q.user))).toEqual(['uA', 'uB'])
    await settleQuery(page, 1, 'empty')
    await settleQuery(page, 0, 'rows')
    await tick(page)
    expect(await text(page)).not.toContain('수능 핵심 어휘')
    expect(await page.locator('button[role="tab"]:has-text("Decks")').textContent()).toMatch(/Decks\s*0$/)
    await page.close()
  }, 60_000)

  it('처음 getUser 가 늦게(A) 오고 그 사이 인증 이벤트로 B 가 됐으면 → B 만 읽는다', async () => {
    const page = await fresh({ books: true })
    await page.evaluate(() => (window as unknown as { __emitAuth: (e: string, id: string) => void }).__emitAuth('SIGNED_IN', 'uB'))
    await waitQuery(page, 1)
    await signIn(page, 0, 'uA')
    await tick(page)
    expect(await page.evaluate(() => (window as unknown as W).__q.map((q) => q.user))).toEqual(['uB'])
    await page.close()
  }, 60_000)

  it('조회 실패 뒤 시간이 지나도 자동 재시도 없음 — 다시 읽기는 버튼으로만', async () => {
    const page = await browser.newPage({ viewport: { width: WIDTH, height: 900 } })
    await page.clock.install()
    await page.route('**/*', (r) => (r.request().url().startsWith('http://127.0.0.1') ? r.continue() : r.abort()))
    await page.addInitScript(() => {
      ;(window as unknown as W).__init = {}
    })
    await page.goto(url)
    await page.waitForFunction(() => (window as unknown as W).__auth?.length > 0)
    await signIn(page, 0, 'u1')
    await waitQuery(page, 1)
    await settleQuery(page, 0, 'error')
    await page.waitForSelector('[role="alert"]')
    await page.clock.runFor(60_000)
    expect(await page.evaluate(() => (window as unknown as W).__q.length)).toBe(1)
    await page.click('button:has-text("단어장 다시 불러오기")')
    await waitQuery(page, 2)
    await page.close()
  }, 60_000)

  it('Decks 탭: 확인 중 · 확인 못 함은 0 이 아니고 눌린다 → 그 면에서 다시 읽기 · 확정 0 은 기존처럼 0 · 막힘', async () => {
    const page = await fresh({ books: true })
    await signIn(page, 0, 'u1')
    await waitQuery(page, 1)
    // 확인 중 — 도서가 있어 본 화면이 그려진다
    const decks = page.locator('button[role="tab"]:has-text("Decks")')
    await decks.waitFor()
    expect(await decks.textContent()).toContain('확인 중')
    expect(await decks.isDisabled()).toBe(false)
    await settleQuery(page, 0, 'error')
    await page.waitForFunction(() => /확인 못 함/.test([...document.querySelectorAll('button[role="tab"]')].map((b) => b.textContent).join(' ')))
    expect(await decks.isDisabled()).toBe(false)
    // 키보드로 연다(CSS 없는 기본 실행에서는 코버플로 무대가 탭 위를 덮어 포인터 클릭이 막힌다 — 화면 실행은 run 1 PC 증거)
    await decks.focus()
    await page.keyboard.press('Enter')
    await page.waitForSelector('[role="tabpanel"] [data-vocab-lane="error"], section[aria-label="내 라이브러리 목록"] [data-vocab-lane="error"]')
    expect(await text(page)).not.toContain(NO_SETS)
    await page.locator('section[aria-label="내 라이브러리 목록"] button:has-text("단어장 다시 불러오기")').focus()
    await page.keyboard.press('Enter')
    await waitQuery(page, 2)
    await settleQuery(page, 1, 'empty')
    await page.waitForFunction(() => /Decks\s*0$/.test(document.querySelector('button[role="tab"][aria-label^="Decks"]')?.textContent ?? ''))
    expect(await decks.isDisabled()).toBe(true)
    await page.close()
  }, 60_000)
})
