// apps/web/src/components/diagnostic/__tests__/catalog-read-recovery.mounted.test.tsx
// T-0393 — 실제 DiagnosticClient 를 chromium 에 마운트해 진단 목록 읽기 실패를 「진단 없음」 · 끝없는 로딩과 가르고,
//   같은 SELECT 를 학습자가 직접 다시 읽게 하는지 본다. 자동 재시도는 없어야 한다.
// 선언한 대역: @/lib/supabase/client(목록 · 문항 조회는 기록하고 테스트가 응답, 나머지 표는 빈 성공) · next/navigation ·
//   next/link · 단어장 구독 액션 · Toast · 인증 원천(비로그인 고정). 실제 Auth · DB 0, 외부 요청 0.
// DIAG_CSS · DIAG_SHOTS 를 주면 PC 1280 · 1440 을 찍는다.
import { createRequire } from 'node:module'
import fs from 'node:fs'
import http from 'node:http'
import { resolve } from 'node:path'
import type { AddressInfo } from 'node:net'
import { chromium, type Browser, type Page } from '@playwright/test'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

const WEB = resolve(__dirname, '../../../..')
const SRC = resolve(WEB, 'src/components/diagnostic/DiagnosticClient.tsx')
const CSS = process.env.DIAG_CSS ? fs.readFileSync(resolve(process.env.DIAG_CSS), 'utf8') : ''
const SHOTS = process.env.DIAG_SHOTS ? resolve(process.env.DIAG_SHOTS) : null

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

// 기록하는 표: 진단 목록(vrl_diagnostic_tests) · 문항(vrl_diagnostic_questions). 나머지 표는 즉시 빈 성공.
const DOUBLES: Record<string, string> = {
  '@/lib/supabase/client': `const RECORDED = new Set(['vrl_diagnostic_tests', 'vrl_diagnostic_questions'])
// 실제 @supabase/ssr createBrowserClient 는 브라우저에서 한 인스턴스를 공유한다 — 대역도 같은 객체를 돌려준다
let shared = null
export function createClient() {
  return (shared ||= {
    auth: { getUser: async () => ({ data: { user: null }, error: null }) },
    rpc: async (fn) => { window.__writes.push('rpc:' + fn); return { data: null, error: null } },
    from(table) {
      const c = {}
      for (const m of ['select', 'eq', 'order', 'limit', 'in', 'is', 'not']) c[m] = () => c
      for (const m of ['insert', 'update', 'upsert', 'delete']) c[m] = () => { window.__writes.push(m + ':' + table); return c }
      c.maybeSingle = async () => ({ data: null, error: null })
      c.single = async () => ({ data: null, error: null })
      c.then = (ok, ko) => {
        if (!RECORDED.has(table)) return Promise.resolve({ data: [], error: null }).then(ok, ko)
        return new Promise((resolve, reject) => { window.__calls.push({ table, resolve, reject }) }).then(ok, ko)
      }
      return c
    },
  })
}`,
  'next/navigation': `export function useRouter() { return { push: (u) => window.__nav.push(u), replace() {}, refresh() {}, prefetch() {}, back() {} } }
export function usePathname() { return '/diagnostic' }
export function useSearchParams() { return new URLSearchParams('') }`,
  'next/link': `import { createElement, forwardRef } from 'react'
export default forwardRef(function Link({ href, prefetch, ...rest }, ref) { return createElement('a', { ...rest, href, ref }) })`,
  '@/app/(main)/library/vocab/actions': `export async function subscribeSet() { window.__writes.push('subscribeSet'); return { ok: false } }`,
  '@/components/ui/Toast': `export function useToast() { return { error() {}, success() {}, info() {} } }`,
}

const ENTRY = `import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { DiagnosticClient } from '__src__'
window.__calls = []; window.__writes = []; window.__nav = []
const authSource = { subscribe: () => () => {}, currentUserId: async () => null, testOnlyKnownUserId: () => null }
const kv = { getItem: () => null, setItem: () => {}, removeItem: () => {} }
let root = null
window.__mount = () => { root = createRoot(document.getElementById('root')); flushSync(() => root.render(createElement(DiagnosticClient, { viewerId: null, authSource, storage: kv, now: () => 0 }))) }
window.__unmount = () => { flushSync(() => root.unmount()); root = null }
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
        b.onResolve({ filter: /^__src__$/ }, () => ({ path: SRC }))
        b.onResolve({ filter: /^(@\/lib\/supabase\/client|next\/navigation|next\/link|@\/app\/\(main\)\/library\/vocab\/actions|@\/components\/ui\/Toast)$/ }, (a) => ({ path: a.path, namespace: 'double' }))
        b.onLoad({ filter: /.*/, namespace: 'double' }, (a) => ({ contents: DOUBLES[a.path]!, loader: 'jsx', resolveDir: WEB }))
        b.onResolve({ filter: /^@\// }, async (a) => b.resolve('./src/' + a.path.slice(2), { resolveDir: WEB, kind: a.kind }))
      },
    }],
  })
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><style>${CSS}</style></head><body><div id="root"></div><script>${out.outputFiles[0]!.text.replace(/<\/script/g, '<\\/script')}</script></body></html>`
}

const TEST = {
  id: '11111111-1111-4111-8111-111111111111', name_ko: '기본 어휘 수준 진단', test_type: 'base_v_level', target_axis: 'v_level', target_track_id: null,
  question_count: 2, estimated_minutes: 3, description_ko: '내 어휘 수준을 재요',
}
const QUESTIONS = [
  { id: 'q-1', word: 'apple', target_v_level: 1, target_track_level: null, display_order: 1 },
  { id: 'q-2', word: 'harbor', target_v_level: 3, target_track_level: null, display_order: 2 },
]

let server: http.Server
let browser: Browser
let page: Page
let url = ''
let external = 0
const pageErrors: string[] = []

type Call = { table: string; resolve: (v: unknown) => void; reject: (e: unknown) => void }
type W = Window & { __calls: Call[]; __writes: string[]; __nav: string[]; __mount: () => void; __unmount: () => void; __ready?: boolean }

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

async function fresh(width = 1280) {
  pageErrors.length = 0
  await page.setViewportSize({ width, height: 900 })
  await page.goto(url)
  await page.waitForFunction(() => (window as unknown as W).__ready, undefined, { timeout: 10_000 })
    .catch(() => { throw new Error('harness not ready: ' + pageErrors.join(' | ')) })
  await page.evaluate(() => (window as unknown as W).__mount())
  await tick()
}
beforeEach(() => fresh())

const tick = (ms = 40) => page.evaluate((t) => new Promise((r) => setTimeout(r, t)), ms)
const catalogCalls = () => page.evaluate(() => (window as unknown as W).__calls.filter((c) => c.table === 'vrl_diagnostic_tests').length)
const callIndex = (table: string, nth: number) =>
  page.evaluate(([t, n]) => {
    const all = (window as unknown as W).__calls
    let k = -1
    for (let i = 0; i < all.length; i++) if (all[i]!.table === t && ++k === n) return i
    return -1
  }, [table, nth] as const)
const respond = async (table: string, nth: number, v: unknown) => {
  const i = await callIndex(table, nth)
  expect(i, `${table}#${nth} 호출`).toBeGreaterThanOrEqual(0)
  await page.evaluate(([j, x]) => (window as unknown as W).__calls[j as number]!.resolve(x), [i, v] as const)
  await tick()
}
const rejectCall = async (table: string, nth: number) => {
  const i = await callIndex(table, nth)
  expect(i).toBeGreaterThanOrEqual(0)
  await page.evaluate((j) => (window as unknown as W).__calls[j]!.reject(new Error('network down')), i)
  await tick()
}
const text = () => page.locator('#root').innerText()
const retry = () => page.getByRole('button', { name: /진단 목록 다시 불러오기|다시 불러오는 중/ })
const unavailable = () => page.locator('[data-diag-catalog="unavailable"]')
const writes = () => page.evaluate(() => [...(window as unknown as W).__writes])

describe('진단 목록 읽기 — 실패 · 빈 목록 · 다시 읽기', () => {
  it('정상: 목록 → 진단 시작 → 문항 화면(기존 시작 경로 그대로)', async () => {
    expect(await catalogCalls()).toBe(1)
    await respond('vrl_diagnostic_tests', 0, { data: [TEST], error: null })
    await page.getByRole('button', { name: /진단 시작/ }).first().click()
    await tick()
    await respond('vrl_diagnostic_questions', 0, { data: QUESTIONS, error: null })
    expect(await text()).toContain('apple')
    expect(await writes()).toEqual([])
  })

  it('오류 없는 빈 목록만 「사용 가능한 진단이 없어요」', async () => {
    await respond('vrl_diagnostic_tests', 0, { data: [], error: null })
    expect(await text()).toContain('사용 가능한 진단이 없어요')
    expect(await unavailable().count()).toBe(0)
  })

  it('조회가 { error } 로 응답 → 「없어요」가 아니라 읽지 못함 · 시작 화면에 머문다 · 자동 재시도 없음 · 다시 읽기 → 목록 → 시작', async () => {
    await respond('vrl_diagnostic_tests', 0, { data: null, error: { message: 'permission denied for table vrl_diagnostic_tests' } })
    const t = await text()
    expect(t).not.toContain('사용 가능한 진단이 없어요')
    expect(t).not.toContain('permission denied') // 원문 비노출
    expect(t).not.toContain('답한 그대로 다시 제출') // 제출 오류와 섞지 않는다
    expect(await unavailable().count()).toBe(1)
    await page.waitForTimeout(150)
    expect(await catalogCalls()).toBe(1)
    await retry().focus()
    await page.keyboard.press('Enter')
    await tick()
    expect(await catalogCalls()).toBe(2)
    await respond('vrl_diagnostic_tests', 1, { data: [TEST], error: null })
    expect(await unavailable().count()).toBe(0)
    await page.getByRole('button', { name: /진단 시작/ }).first().click()
    await tick()
    await respond('vrl_diagnostic_questions', 0, { data: QUESTIONS, error: null })
    expect(await text()).toContain('apple')
  })

  it('조회가 거부(reject) → 끝없는 로딩이 아니라 읽지 못함 · 처리 안 된 거부 없음', async () => {
    await rejectCall('vrl_diagnostic_tests', 0)
    expect(await text()).not.toContain('진단 목록 불러오는 중')
    expect(await unavailable().count()).toBe(1)
    expect(pageErrors).toEqual([])
  })

  it('다시 읽기가 또 실패해도 다시 쓸 수 있다 · 읽는 중 Enter · 클릭 거듭해도 1회', async () => {
    await respond('vrl_diagnostic_tests', 0, { data: null, error: { message: 'x' } })
    await retry().focus()
    await page.keyboard.press('Enter')
    await page.keyboard.press('Enter')
    await retry().click({ timeout: 500 }).catch(() => {})
    await tick()
    expect(await catalogCalls()).toBe(2)
    expect(await retry().getAttribute('aria-busy')).toBe('true')
    await rejectCall('vrl_diagnostic_tests', 1)
    expect(await unavailable().count()).toBe(1)
    expect(await retry().isDisabled()).toBe(false)
    await retry().click()
    await tick()
    expect(await catalogCalls()).toBe(3)
  })

  it('다시 읽는 중 화면이 내려가면 늦은 응답은 아무것도 바꾸지 않는다(처리 안 된 오류 없음)', async () => {
    await respond('vrl_diagnostic_tests', 0, { data: null, error: { message: 'x' } })
    await retry().click()
    await tick()
    await page.evaluate(() => (window as unknown as W).__unmount())
    await respond('vrl_diagnostic_tests', 1, { data: [TEST], error: null })
    expect(pageErrors).toEqual([])
    expect(await text()).toBe('')
  })

  it('다시 읽기 단추 44px 이상 · 초점 표시', async () => {
    await respond('vrl_diagnostic_tests', 0, { data: null, error: { message: 'x' } })
    expect((await retry().getAttribute('class')) ?? '').toMatch(/min-h-\[44px\]/)
    expect((await retry().getAttribute('class')) ?? '').toMatch(/focus-visible:/)
    if (CSS) expect((await retry().boundingBox())!.height).toBeGreaterThanOrEqual(44)
  })

  it.skipIf(!SHOTS)('PC 1280 · 1440 — 읽지 못함(초점) · 다시 읽는 중 · 목록', async () => {
    fs.mkdirSync(SHOTS!, { recursive: true })
    for (const width of [1280, 1440]) {
      await fresh(width)
      await respond('vrl_diagnostic_tests', 0, { data: null, error: { message: 'x' } })
      await retry().focus()
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      expect(over).toBeLessThanOrEqual(0)
      await page.screenshot({ path: resolve(SHOTS!, `pc${width}-1-unavailable-focus.png`) })
      await page.keyboard.press('Enter')
      await tick()
      await page.screenshot({ path: resolve(SHOTS!, `pc${width}-2-retry-pending.png`) })
      await respond('vrl_diagnostic_tests', 1, { data: [TEST], error: null })
      await page.screenshot({ path: resolve(SHOTS!, `pc${width}-3-ready.png`) })
    }
  })
})
