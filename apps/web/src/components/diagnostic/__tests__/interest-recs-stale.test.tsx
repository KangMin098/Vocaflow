// apps/web/src/components/diagnostic/__tests__/interest-recs-stale.test.tsx
// T-0437 — 결과 화면의 관심 분야 추천 다시 읽기: 늦게 온 옛 응답이 새 선택의 목록을 덮지 않고,
//   rpc 오류 · 거부는 「추천 없음」이 아니라 이전 목록 유지 + role=status 안내다. 제출 경로의 첫 추천 읽기는 그대로.
// 실제 DiagnosticClient 를 chromium 에 마운트한다. 선언한 대역: @/lib/supabase/client(표는 즉시 성공, 추천 rpc 만 기록하고
//   테스트가 응답) · 주입 인증 원천(같은 계정 u1) · next/navigation · next/link · 단어장 구독 액션 · Toast. 실제 Auth · DB 0, 외부 요청 0.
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
const DOUBLES: Record<string, string> = {
  '@/lib/supabase/client': `const TEST = { id: '11111111-1111-4111-8111-111111111111', name_ko: '기본 어휘 수준 진단', test_type: 'base_v_level', target_axis: 'v_level', target_track_id: null, question_count: 2, estimated_minutes: 3, description_ko: '내 어휘 수준을 재요' }
const QS = [
  { id: 'q-1', word: 'apple', target_v_level: 1, target_track_level: null, display_order: 1 },
  { id: 'q-2', word: 'harbor', target_v_level: 3, target_track_level: null, display_order: 2 },
]
let shared = null
export function createClient() {
  return (shared ||= {
    auth: { getUser: async () => ({ data: { user: { id: 'u1' } }, error: null }) },
    rpc: (fn, args) => {
      if (fn === 'recommend_word_sets_for_user') return new Promise((resolve, reject) => { window.__recs.push({ args, resolve, reject }) })
      return Promise.resolve({ data: { estimated_v_level: 3, confidence: 0.8 }, error: null })
    },
    from(table) {
      const c = {}
      for (const m of ['select', 'eq', 'order', 'limit', 'in', 'is', 'not', 'insert', 'update', 'upsert']) c[m] = () => c
      c.maybeSingle = async () => ({ data: null, error: null })
      c.single = async () => ({ data: table === 'user_diagnostic_results' ? { id: 'r1' } : null, error: null })
      c.then = (ok, ko) => Promise.resolve({ data: table === 'vrl_diagnostic_tests' ? [TEST] : table === 'vrl_diagnostic_questions' ? QS : [], error: null }).then(ok, ko)
      return c
    },
  })
}`,
  'next/navigation': `export function useRouter() { return { push: (u) => window.__nav.push(u), replace() {}, refresh() {}, prefetch() {}, back() {} } }
export function usePathname() { return '/diagnostic' }
export function useSearchParams() { return new URLSearchParams('') }`,
  'next/link': `import { createElement, forwardRef } from 'react'
export default forwardRef(function Link({ href, prefetch, ...rest }, ref) { return createElement('a', { ...rest, href, ref }) })`,
  '@/app/(main)/library/vocab/actions': `export async function subscribeSet() { return { ok: false } }`,
  '@/components/ui/Toast': `export function useToast() { return { error() {}, success() {}, info() {} } }`,
}

const ENTRY = `import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { DiagnosticClient } from '__src__'
window.__recs = []; window.__nav = []
const authSource = { subscribe: () => () => {}, currentUserId: async () => 'u1', testOnlyKnownUserId: () => 'u1' }
const kv = { getItem: () => null, setItem: () => {}, removeItem: () => {} }
window.__mount = () => { const root = createRoot(document.getElementById('root')); flushSync(() => root.render(createElement(DiagnosticClient, { viewerId: 'u1', authSource, storage: kv, now: () => 0 }))) }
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

type Rec = { args: { p_interests?: string[] }; resolve: (v: unknown) => void; reject: (e: unknown) => void }
type W = Window & { __recs: Rec[]; __mount: () => void; __ready?: boolean }
const rec = (id: string, title: string) => ({ set_id: id, slug: id, title, category: 'x', word_count: 20, cover_emoji: null, recommendation_type: 'primary', reason: '', priority: 1 })
const BASE = [rec('s-base', '기본 단어장')]
const ONLY_A = [rec('s-a', '의학 단어장')]
const A_B = [rec('s-ab', '의학·비즈니스 단어장')]

let server: http.Server
let browser: Browser
let page: Page
let url = ''
let external = 0
const pageErrors: string[] = []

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

const tick = (ms = 40) => page.evaluate((t) => new Promise((r) => setTimeout(r, t)), ms)
const recCount = () => page.evaluate(() => (window as unknown as W).__recs.length)
const interestsOf = (i: number) => page.evaluate((j) => (window as unknown as W).__recs[j]!.args.p_interests ?? [], i)
const resolveRec = async (i: number, v: unknown) => {
  await page.evaluate(([j, x]) => (window as unknown as W).__recs[j as number]!.resolve(x), [i, v] as const)
  await tick()
}
const rejectRec = async (i: number) => {
  await page.evaluate((j) => (window as unknown as W).__recs[j]!.reject(new Error('network down')), i)
  await tick()
}
const text = () => page.locator('#root').innerText()
const notice = () => page.locator('[data-testid="diag-interest-failed"]')
const interest = (label: string) => page.getByRole('button', { name: label })
const setTitle = (t: string) => page.getByText(t, { exact: true })

/** 실제 시작 → 두 문항 답 → 제출 → 결과(제출 경로의 첫 추천 = BASE). */
async function toResults(width = 1280) {
  pageErrors.length = 0
  await page.setViewportSize({ width, height: 900 })
  await page.goto(url)
  await page.waitForFunction(() => (window as unknown as W).__ready, undefined, { timeout: 10_000 })
    .catch(() => { throw new Error('harness not ready: ' + pageErrors.join(' | ')) })
  await page.evaluate(() => (window as unknown as W).__mount())
  await tick()
  await page.getByRole('button', { name: /진단 시작/ }).first().click()
  await tick()
  for (let i = 0; i < 2; i++) {
    await page.getByRole('button', { name: /알아요/ }).click()
    await tick()
  }
  await page.waitForFunction(() => (window as unknown as W).__recs.length === 1, undefined, { timeout: 5_000 })
    .catch(async () => { throw new Error('no first recs: ' + pageErrors.join(' | ') + ' :: ' + (await text()).slice(0, 400)) })
  await resolveRec(0, { data: BASE, error: null })
  expect(await text()).toContain('맞춤 단어장')
  expect(await setTitle('기본 단어장').count()).toBe(1)
}
beforeEach(() => toResults())

describe('결과 화면 관심 분야 추천 (T-0437)', () => {
  it('대조: 한 번 누름 → 그 선택의 목록, 안내 없음', async () => {
    await interest('의학 영어').click()
    await tick()
    expect(await recCount()).toBe(2)
    expect(await interestsOf(1)).toEqual(['medical'])
    await resolveRec(1, { data: ONLY_A, error: null })
    expect(await setTitle('의학 단어장').count()).toBe(1)
    expect(await setTitle('기본 단어장').count()).toBe(0)
    expect(await notice().count()).toBe(0)
  })

  it('반례: A → B 를 누르고 [A,B] 응답이 먼저, 늦은 [A] 가 와도 목록은 [A,B] 것', async () => {
    await interest('의학 영어').click()
    await tick()
    await interest('비즈니스 영어').click()
    await tick()
    expect(await interestsOf(1)).toEqual(['medical'])
    expect(await interestsOf(2)).toEqual(['medical', 'business'])
    await resolveRec(2, { data: A_B, error: null })
    await resolveRec(1, { data: ONLY_A, error: null })
    expect(await setTitle('의학·비즈니스 단어장').count()).toBe(1)
    expect(await setTitle('의학 단어장').count()).toBe(0)
    expect(await interest('의학 영어').getAttribute('aria-pressed')).toBe('true')
    expect(await interest('비즈니스 영어').getAttribute('aria-pressed')).toBe('true')
  })

  it('반례: rpc 가 { error } → 이전 목록 · 1차 단추 유지 + role=status 안내, 자동 재시도 없음', async () => {
    await interest('의학 영어').click()
    await tick()
    await resolveRec(1, { data: null, error: { message: 'permission denied' } })
    const t = await text()
    expect(t).toContain('맞춤 단어장')
    expect(await setTitle('기본 단어장').count()).toBe(1)
    expect(t).not.toContain('오늘 할 일 보러 가기')
    expect(t).not.toContain('permission denied')
    expect(await notice().getAttribute('role')).toBe('status')
    await page.waitForTimeout(150)
    expect(await recCount()).toBe(2)
  })

  it('반례: rpc 거부 → 이전 목록 유지 + 안내 · 처리 안 된 거부 없음, 다음 성공이 안내를 지운다', async () => {
    await interest('의학 영어').click()
    await tick()
    await rejectRec(1)
    expect(await setTitle('기본 단어장').count()).toBe(1)
    expect(await notice().count()).toBe(1)
    expect(pageErrors).toEqual([])
    await interest('비즈니스 영어').click()
    await tick()
    await resolveRec(2, { data: A_B, error: null })
    expect(await setTitle('의학·비즈니스 단어장').count()).toBe(1)
    expect(await notice().count()).toBe(0)
  })

  // 기본 · 종합 진단 결과 화면에는 같은 마운트 안에서 시작 화면으로 돌아가는 단추가 없다(다음 단계는 다른 경로로 이동).
  //   그래서 「다른 진단 고르기」 는 컴포넌트 자신의 phase 상태를 'start' 로 보내 재현한다 — 마운트 · ref 는 그대로다.
  const goStart = () => page.evaluate(() => {
    const host = document.getElementById('root')!
    const key = Object.keys(host).find((k) => k.startsWith('__reactContainer$'))!
    const stack: unknown[] = [(host as unknown as Record<string, unknown>)[key]]
    while (stack.length) {
      const f = stack.pop() as { memoizedState?: unknown; child?: unknown; sibling?: unknown } | null
      if (!f) continue
      for (let h = f.memoizedState as { memoizedState?: unknown; queue?: { dispatch?: (v: string) => void }; next?: unknown } | null; h && typeof h === 'object' && 'next' in h; h = h.next as typeof h) {
        if (h.memoizedState === 'results' && h.queue?.dispatch) { h.queue.dispatch('start'); return true }
      }
      stack.push(f.child, f.sibling)
    }
    return false
  })
  async function secondDiagnostic() {
    expect(await goStart()).toBe(true)
    await tick()
    await page.getByRole('button', { name: /진단 시작/ }).first().click()
    await tick()
    for (let i = 0; i < 2; i++) {
      await page.getByRole('button', { name: /알아요/ }).click()
      await tick()
    }
    await page.waitForFunction(() => (window as unknown as W).__recs.length === 3, undefined, { timeout: 5_000 })
  }
  const R2 = [rec('s-r2', '두 번째 결과 단어장')]

  it('반례(Root P2): result1 관심 요청이 남은 채 다른 진단으로 result2 를 끝낸 뒤 옛 응답이 와도 result2 목록 · 안내는 그대로', async () => {
    await interest('의학 영어').click()
    await tick()
    expect(await recCount()).toBe(2)
    await secondDiagnostic()
    await resolveRec(2, { data: R2, error: null })
    expect(await setTitle('두 번째 결과 단어장').count()).toBe(1)
    await resolveRec(1, { data: ONLY_A, error: null })
    expect(await setTitle('두 번째 결과 단어장').count()).toBe(1)
    expect(await setTitle('의학 단어장').count()).toBe(0)
    expect(await notice().count()).toBe(0)
  })

  it('반례(Root P2): 결과를 떠난 사이 옛 응답(실패 포함)이 와도 다음 결과 화면을 바꾸지 않는다', async () => {
    await interest('의학 영어').click()
    await tick()
    expect(await goStart()).toBe(true)
    await tick()
    await rejectRec(1)
    await page.getByRole('button', { name: /진단 시작/ }).first().click()
    await tick()
    for (let i = 0; i < 2; i++) {
      await page.getByRole('button', { name: /알아요/ }).click()
      await tick()
    }
    await page.waitForFunction(() => (window as unknown as W).__recs.length === 3, undefined, { timeout: 5_000 })
    await resolveRec(2, { data: R2, error: null })
    expect(await setTitle('두 번째 결과 단어장').count()).toBe(1)
    expect(await notice().count()).toBe(0)
    expect(pageErrors).toEqual([])
  })

  it.skipIf(!SHOTS)('PC 1280 · 1440 — 실패 안내(관심 분야 단추 초점) · 44px · 가로 넘침 0', async () => {
    fs.mkdirSync(SHOTS!, { recursive: true })
    const m: Record<string, unknown>[] = []
    for (const width of [1280, 1440]) {
      await toResults(width)
      await interest('의학 영어').focus()
      await page.keyboard.press('Enter')
      await tick()
      await resolveRec(1, { data: null, error: { message: 'x' } })
      await notice().scrollIntoViewIfNeeded()
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      const focused = await page.evaluate(() => document.activeElement?.textContent ?? '')
      const box = (await interest('의학 영어').boundingBox())!
      const n = (await notice().boundingBox())!
      expect(over).toBeLessThanOrEqual(0)
      expect(focused).toContain('의학 영어')
      expect(box.height).toBeGreaterThanOrEqual(44)
      expect(n.height).toBeGreaterThan(0)
      m.push({ width, overflow_x: over, focus_on_pressed_interest: focused.includes('의학 영어'), interest_button_h: box.height, notice_h: n.height, notice_role: await notice().getAttribute('role') })
      await page.screenshot({ path: resolve(SHOTS!, `pc${width}-interest-failed-notice.png`), fullPage: true })
    }
    fs.writeFileSync(resolve(SHOTS!, 'pc-measurements.json'), JSON.stringify(m, null, 2))
  })
})
