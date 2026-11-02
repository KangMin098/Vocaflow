// apps/web/src/components/library/browse/__tests__/scripts-level-read.test.tsx
// T-0406 — 실제 ScriptsBrowser(+ 실제 useUserVLevelRead · SWR)를 chromium 에 마운트해, 레벨을 읽지 못했거나 아직 읽는 중일 때
//   진단한 학습자에게 「미진단」 안내 · 「3분 레벨 진단하기」를 보이지 않는지, 학습자가 누를 때만 같은 조회를 다시 하는지 본다.
// 선언한 대역: @/lib/supabase/client(auth.getUser · user_profiles 조회는 기록하고 테스트가 응답, 실제처럼 한 인스턴스) ·
//   next/navigation · next/link · 글 학습 시작 액션. 실제 Auth · DB 0, 외부 요청 0.
// LV_CSS · LV_SHOTS 를 주면 PC 1280 · 1440 을 찍는다.
import { createRequire } from 'node:module'
import fs from 'node:fs'
import http from 'node:http'
import { resolve } from 'node:path'
import type { AddressInfo } from 'node:net'
import { chromium, type Browser, type Page } from '@playwright/test'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

const WEB = resolve(__dirname, '../../../../..')
const BROWSER_SRC = resolve(WEB, 'src/components/library/browse/ScriptsBrowser.tsx')
const HOOK_SRC = resolve(WEB, 'src/hooks/useUserVLevel.ts')
const CHOICE_SRC = resolve(WEB, 'src/lib/learner/next-reading-choice.ts')
const CSS = process.env.LV_CSS ? fs.readFileSync(resolve(process.env.LV_CSS), 'utf8') : ''
const SHOTS = process.env.LV_SHOTS ? resolve(process.env.LV_SHOTS) : null

const vitestRequire = createRequire(createRequire(resolve(WEB, 'package.json')).resolve('vitest/package.json'))
interface Resolved { path: string; namespace?: string }
interface PluginBuild {
  onResolve(o: { filter: RegExp }, cb: (a: { path: string; kind: string }) => Resolved | Promise<Resolved>): void
  onLoad(o: { filter: RegExp; namespace: string }, cb: (a: { path: string }) => { contents: string; loader: string; resolveDir: string }): void
  resolve(p: string, o: { resolveDir: string; kind: string }): Promise<Resolved>
}
const esbuild = createRequire(vitestRequire.resolve('vite'))('esbuild') as {
  build(o: Record<string, unknown> & { plugins: { name: string; setup(b: PluginBuild): void }[] }): Promise<{ outputFiles: { text: string }[] }>
}

const DOUBLES: Record<string, string> = {
  // 실제 @supabase/ssr createBrowserClient 는 브라우저에서 한 인스턴스를 공유한다 — 대역도 같은 객체
  '@/lib/supabase/client': `let shared = null
const ask = (kind) => new Promise((resolve, reject) => { window.__calls.push({ kind, resolve, reject }) })
export function createClient() {
  return (shared ||= {
    auth: { getUser: () => ask('getUser') },
    from(table) {
      const c = {}
      for (const m of ['select', 'eq', 'order', 'limit', 'in']) c[m] = () => c
      for (const m of ['insert', 'update', 'upsert', 'delete']) c[m] = () => { window.__writes.push(m + ':' + table); return c }
      c.maybeSingle = () => ask('profile:' + table)
      c.single = () => ask('profile:' + table)
      return c
    },
  })
}`,
  'next/navigation': `export function useRouter() { return { push: (u) => window.__nav.push(u), replace() {}, refresh() {}, prefetch() {}, back() {} } }
export function usePathname() { return '/library/scripts' }
export function useSearchParams() { return new URLSearchParams('') }`,
  'next/link': `import { createElement, forwardRef } from 'react'
export default forwardRef(function Link({ href, prefetch, scroll, ...rest }, ref) { return createElement('a', { ...rest, href: typeof href === 'string' ? href : String(href.pathname || ''), ref }) })`,
  '@/lib/articles/start-learning': `export async function startArticleLearning() { window.__nav.push('start-learning'); return { ok: false } }`,
}

const ENTRY = `import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { ScriptsBrowser } from '__browser__'
import { useUserVLevel } from '__hook__'
import { parseArticlePracticeChoiceMode } from '__choice__'
window.__calls = []; window.__writes = []; window.__nav = []
const ARTICLES = [
  { id: '11111111-1111-4111-8111-111111111111', title: 'Trees cool the city', author: null, source: 'voa', source_url: null, cefr_level: 'B1', word_count: 320, reading_minutes: 3, category_tags: ['science'], published_at: '2026-10-01T00:00:00Z', article_v_level: 5, register: null, audio_url: null, adapted_from_id: null },
  { id: '22222222-2222-4222-8222-222222222222', title: 'A short history of maps', author: null, source: 'voa', source_url: null, cefr_level: 'A2', word_count: 280, reading_minutes: 3, category_tags: ['history'], published_at: '2026-09-01T00:00:00Z', article_v_level: 4, register: null, audio_url: null, adapted_from_id: null },
]
// 기존 숫자 훅 호출부(TextHubContent 등)의 값이 그대로인지 보는 작은 탐침 — 서가와 따로 마운트한다(SWR 키가 달라 조회 수가 섞이지 않게)
function Legacy() { const v = useUserVLevel(); return createElement('output', { 'data-legacy-v': String(v) }) }
window.__mountLegacy = () => { const root = createRoot(document.getElementById('root')); flushSync(() => root.render(createElement(Legacy))) }
window.__mount = () => {
  const root = createRoot(document.getElementById('root'))
  flushSync(() => root.render(createElement('div', { style: { maxWidth: '1100px', margin: '0 auto', padding: '24px' } },
    createElement(ScriptsBrowser, { articles: ARTICLES, series: null, loadError: false, practice: { state: 'ok', counts: {} }, practiceMode: parseArticlePracticeChoiceMode(undefined, undefined) }))))
}
window.__ready = true`

async function buildHarness(): Promise<string> {
  const out = await esbuild.build({
    stdin: { contents: ENTRY, resolveDir: WEB, loader: 'jsx' },
    bundle: true, write: false, format: 'iife', jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"development"' },
    banner: { js: 'var process = { env: { NODE_ENV: "development" } };' },
    nodePaths: [resolve(WEB, 'node_modules')],
    loader: { '.tsx': 'tsx', '.ts': 'ts' },
    plugins: [{
      name: 'doubles',
      setup(b) {
        b.onResolve({ filter: /^__browser__$/ }, () => ({ path: BROWSER_SRC }))
        b.onResolve({ filter: /^__hook__$/ }, () => ({ path: HOOK_SRC }))
        b.onResolve({ filter: /^__choice__$/ }, () => ({ path: CHOICE_SRC }))
        b.onResolve({ filter: /^(@\/lib\/supabase\/client|next\/navigation|next\/link|@\/lib\/articles\/start-learning)$/ }, (a) => ({ path: a.path, namespace: 'double' }))
        b.onLoad({ filter: /.*/, namespace: 'double' }, (a) => ({ contents: DOUBLES[a.path]!, loader: 'jsx', resolveDir: WEB }))
        b.onResolve({ filter: /^@\// }, async (a) => b.resolve('./src/' + a.path.slice(2), { resolveDir: WEB, kind: a.kind }))
      },
    }],
  })
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><style>${CSS}</style></head><body><div id="root"></div><script>${out.outputFiles[0]!.text.replace(/<\/script/g, '<\\/script')}</script></body></html>`
}

let server: http.Server
let browser: Browser
let page: Page
let url = ''
let external = 0
const pageErrors: string[] = []

type Call = { kind: string; resolve: (v: unknown) => void; reject: (e: unknown) => void }
type W = Window & { __calls: Call[]; __writes: string[]; __nav: string[]; __mount: () => void; __mountLegacy: () => void; __ready?: boolean }

beforeAll(async () => {
  const html = await buildHarness()
  server = http.createServer((_q, s) => { s.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); s.end(html) })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()))
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`
  browser = await chromium.launch()
  page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  page.on('pageerror', (e) => pageErrors.push(String(e)))
  await page.route('**/*', (r) => (r.request().url().startsWith(url) ? r.continue() : (external++, r.abort())))
}, 120_000)

afterAll(async () => {
  await browser?.close()
  server?.close()
  expect(external).toBe(0)
})

async function fresh(width = 1280, mount: '__mount' | '__mountLegacy' = '__mount') {
  pageErrors.length = 0
  await page.setViewportSize({ width, height: 900 })
  await page.goto(url)
  await page.waitForFunction(() => (window as unknown as W).__ready, undefined, { timeout: 10_000 })
    .catch(() => { throw new Error('harness not ready: ' + pageErrors.join(' | ')) })
  await page.evaluate((m) => (window as unknown as W)[m](), mount)
  await tick()
}
beforeEach(() => fresh())

const tick = (ms = 40) => page.evaluate((t) => new Promise((r) => setTimeout(r, t)), ms)
const kinds = () => page.evaluate(() => (window as unknown as W).__calls.map((c) => c.kind))
const answer = async (n: number, v: unknown) => {
  await page.evaluate(([i, x]) => (window as unknown as W).__calls[i as number]!.resolve(x), [n, v] as const)
  await tick()
}
const fail = async (n: number) => {
  await page.evaluate((i) => (window as unknown as W).__calls[i]!.reject(new Error('network down')), n)
  await tick()
}
const USER = { data: { user: { id: 'u-1' } }, error: null }
const NO_USER = { data: { user: null }, error: null }
const diagCta = () => page.getByRole('link', { name: /3분 레벨 진단하기/ })
const undiagnosedCopy = () => page.getByText('내 레벨을 알면 딱 맞는 글을 골라드려요')
const unconfirmed = () => page.locator('[data-level-read="unavailable"]')
const retry = () => page.getByRole('button', { name: /레벨 다시 확인|다시 확인하는 중/ })
const legacyV = () => page.locator('[data-legacy-v]').getAttribute('data-legacy-v')
const listVisible = async () => (await page.getByText('글 둘러보기').count()) > 0

/** getUser → (있으면) profile 순서로 응답한다. n = 그 조회 묶음의 시작 호출 번호 */
async function readLevel(n: number, level: number | null) {
  await answer(n, USER)
  await answer(n + 1, { data: { current_v_level: level }, error: null })
}

describe('스크립트 서가 — 레벨 읽기 실패 · 로딩은 「미진단」이 아니다', () => {
  it('읽는 중에는 미진단 안내 · 진단 CTA 를 보이지 않는다 · 목록은 그대로', async () => {
    expect(await kinds()).toEqual(['getUser'])
    expect(await diagCta().count()).toBe(0)
    expect(await undiagnosedCopy().count()).toBe(0)
    expect(await listVisible()).toBe(true)
  })

  it('조회가 { error } → 미진단 아님 · 「확인하지 못했어요」 + 다시 확인 · 자동 재조회 없음 · 다시 확인 → V7 밴드', async () => {
    await answer(0, USER)
    await answer(1, { data: null, error: { message: 'permission denied for table user_profiles' } })
    expect(await diagCta().count()).toBe(0)
    expect(await undiagnosedCopy().count()).toBe(0)
    expect(await unconfirmed().count()).toBe(1)
    expect(await page.locator('#root').innerText()).not.toContain('permission denied')
    // Root 판정: 임시 B1 기준은 측정한 내 레벨이 아니라고 밝힌다 · 「V숫자」 내 레벨 표기로 보이지 않는다 · 쓰기 0
    expect(await unconfirmed().innerText()).toContain('측정한 내 레벨이 아니라 임시 중급(B1) 기준')
    expect(await page.locator('#root').innerText()).not.toMatch(/내 레벨\s*V\d|V\d+\s*학습자/)
    expect(await page.evaluate(() => (window as unknown as W).__writes)).toEqual([])
    expect(await listVisible()).toBe(true)
    await page.waitForTimeout(150)
    expect((await kinds()).length).toBe(2)
    await retry().focus()
    await page.keyboard.press('Enter')
    await tick()
    expect(await kinds()).toEqual(['getUser', 'profile:user_profiles', 'getUser'])
    await readLevel(2, 7)
    expect(await unconfirmed().count()).toBe(0)
    expect(await diagCta().count()).toBe(0)
    expect(await undiagnosedCopy().count()).toBe(0)
  })

  it('인증 조회 · 프로필 조회 거부(throw) → 미진단 아님 · 처리 안 된 오류 없음', async () => {
    await fail(0)
    expect(await diagCta().count()).toBe(0)
    expect(await unconfirmed().count()).toBe(1)
    expect(pageErrors).toEqual([])
  })

  it('다시 확인을 Enter · 클릭 거듭해도 조회 1회 · 또 실패하면 다시 누를 수 있다', async () => {
    await fail(0)
    await retry().focus()
    await page.keyboard.press('Enter')
    await page.keyboard.press('Enter')
    await retry().click({ timeout: 500 }).catch(() => {})
    await tick()
    expect((await kinds()).filter((k) => k === 'getUser').length).toBe(2)
    await fail(1)
    expect(await unconfirmed().count()).toBe(1)
    expect(await retry().isDisabled()).toBe(false)
    await retry().click()
    await tick()
    expect((await kinds()).filter((k) => k === 'getUser').length).toBe(3)
  })

  it('오류 없이 레벨 null(미진단 확정) → 기존 미진단 안내 · 진단 CTA', async () => {
    await readLevel(0, null)
    expect(await undiagnosedCopy().count()).toBe(1)
    expect(await diagCta().count()).toBe(1)
    expect(await unconfirmed().count()).toBe(0)
  })

  it('비로그인 → 기존 미진단 안내 그대로', async () => {
    await answer(0, NO_USER)
    expect(await undiagnosedCopy().count()).toBe(1)
    expect(await diagCta().count()).toBe(1)
  })

  it('기존 숫자 훅(useUserVLevel)은 그대로: 프로필 조회 오류 → 0 · 성공 → 레벨', async () => {
    await fresh(1280, '__mountLegacy')
    await answer(0, USER)
    await answer(1, { data: null, error: { message: 'x' } })
    expect(await legacyV()).toBe('0')
    await fresh(1280, '__mountLegacy')
    await readLevel(0, 7)
    expect(await legacyV()).toBe('7')
  })

  it('다시 확인 단추 44px 이상 · 초점 표시', async () => {
    await fail(0)
    expect((await retry().getAttribute('class')) ?? '').toMatch(/min-h-(11|\[44px\])/)
    expect((await retry().getAttribute('class')) ?? '').toMatch(/focus-visible:/)
    if (CSS) expect((await retry().boundingBox())!.height).toBeGreaterThanOrEqual(44)
  })

  it.skipIf(!SHOTS)('PC 1280 · 1440 — 확인 못함(초점) · 다시 확인 중 · 확인됨', async () => {
    fs.mkdirSync(SHOTS!, { recursive: true })
    for (const width of [1280, 1440]) {
      await fresh(width)
      await answer(0, USER)
      await answer(1, { data: null, error: { message: 'x' } })
      await retry().focus()
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      expect(over).toBeLessThanOrEqual(0)
      await page.screenshot({ path: resolve(SHOTS!, `pc${width}-1-unavailable-focus.png`) })
      await page.keyboard.press('Enter')
      await tick()
      await page.screenshot({ path: resolve(SHOTS!, `pc${width}-2-retry-pending.png`) })
      await readLevel(2, 7)
      await page.screenshot({ path: resolve(SHOTS!, `pc${width}-3-confirmed.png`) })
    }
  })
})
