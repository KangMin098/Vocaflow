// apps/web/src/components/library/browse/__tests__/SavedReadingGoalsEntry.test.tsx
// T-0382 — 서가 목표 입구 결합: 실제 SavedReadingGoalsEntry → 실제 SavedReadingGoals · ReadingGoalController(T-0379) →
//   실제 서버 액션 모듈(actions.ts) → 저장소 이음, 그리고 바로 아래 실제 ScriptsBrowser(합성 글 2편)를 chromium 에 함께 마운트한다.
// 선언한 대역(이것뿐):
//   · @/lib/learner/reading-goal-repository.server — T-0381 저장소가 아직 없다. 호출(주인 비교 인자 · 요청)을 기록하고
//     테스트가 하나씩 응답한다. 실제 주인 확인(새 getUser · 다르면 RPC 0)은 저장소 몫이라 여기서 증명하지 않는다.
//   · 인증 원천(동기 신원 주입) · next/navigation · next/link · @/lib/supabase/client(불리면 셈) · 글 학습 시작 액션(불리면 셈).
// 실제 Auth · RLS · DB · Next 서버 0, 외부 요청 0. ENTRY_CSS · ENTRY_SHOTS 를 주면 PC 1280 · 1440 을 찍는다.
import { createRequire } from 'node:module'
import fs from 'node:fs'
import http from 'node:http'
import { resolve } from 'node:path'
import type { AddressInfo } from 'node:net'
import { chromium, type Browser, type Page } from '@playwright/test'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

const WEB = resolve(__dirname, '../../../../..')
const ENTRY_SRC = resolve(WEB, 'src/components/library/browse/SavedReadingGoalsEntry.tsx')
const BROWSER_SRC = resolve(WEB, 'src/components/library/browse/ScriptsBrowser.tsx')
const CHOICE_SRC = resolve(WEB, 'src/lib/learner/next-reading-choice.ts')
const CSS = process.env.ENTRY_CSS ? fs.readFileSync(resolve(process.env.ENTRY_CSS), 'utf8') : ''
const SHOTS = process.env.ENTRY_SHOTS ? resolve(process.env.ENTRY_SHOTS) : null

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
  '@/lib/learner/reading-goal-repository.server': `const rec = (kind, owner, arg) => new Promise((resolve, reject) => { window.__calls.push({ kind, owner, arg: arg === undefined ? null : JSON.parse(JSON.stringify(arg)), resolve, reject }) })
export const readingGoalRepository = {
  load: (o) => rec('load', o),
  append: (o, r) => rec('append', o, r),
  statusByRequestKey: (o, k) => rec('status', o, k),
}`,
  'next/navigation': `export function useRouter() { return { push: (u) => window.__nav.push('push:' + u), replace: (u) => window.__nav.push('replace:' + u), refresh: () => window.__nav.push('refresh'), prefetch() {}, back() {} } }
export function usePathname() { return '/library/scripts' }
export function useSearchParams() { return new URLSearchParams('') }`,
  'next/link': `import { createElement, forwardRef } from 'react'
export default forwardRef(function Link({ href, prefetch, scroll, ...rest }, ref) { return createElement('a', { ...rest, href: typeof href === 'string' ? href : String(href.pathname || ''), ref }) })`,
  '@/lib/supabase/client': `export function createClient() { window.__supabase = (window.__supabase || 0) + 1; throw new Error('no supabase in harness') }`,
  '@/lib/articles/start-learning': `export async function startArticleLearning() { window.__nav.push('start-learning'); return { ok: false } }`,
}

const ENTRY = `import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { SavedReadingGoalsEntry, SCRIPTS_CHOOSER_ID } from '__entry__'
import { ScriptsBrowser } from '__browser__'
import { parseArticlePracticeChoiceMode } from '__choice__'
window.__calls = []; window.__nav = []; window.__keyN = 0
const newRequestKey = () => { window.__keyN++; return '00000000-0000-4000-8000-' + String(window.__keyN).padStart(12, '0') }
window.__uid = null
const listeners = new Set()
const authSource = { subscribe(l) { listeners.add(l); return () => listeners.delete(l) }, currentUserId: () => new Promise(() => {}), testOnlyKnownUserId: () => window.__uid }
window.__auth = (uid) => { window.__uid = uid; for (const l of [...listeners]) l({ event: uid ? 'SIGNED_IN' : 'SIGNED_OUT', userId: uid }) }
const ARTICLES = [
  { id: '11111111-1111-4111-8111-111111111111', title: 'Trees cool the city', author: null, source: 'voa', source_url: null, cefr_level: 'B1', word_count: 320, reading_minutes: 3, category_tags: ['science'], published_at: '2026-10-01T00:00:00Z', article_v_level: 5, register: null, audio_url: null, adapted_from_id: null },
  { id: '22222222-2222-4222-8222-222222222222', title: 'A short history of maps', author: null, source: 'voa', source_url: null, cefr_level: 'A2', word_count: 280, reading_minutes: 3, category_tags: ['history'], published_at: '2026-09-01T00:00:00Z', article_v_level: 4, register: null, audio_url: null, adapted_from_id: null },
]
let root = null
window.__mount = (viewer, browserUid) => {
  window.__uid = browserUid === undefined ? (viewer.state === 'own' ? viewer.id : null) : browserUid
  if (!root) root = createRoot(document.getElementById('root'))
  flushSync(() => root.render(createElement('div', { style: { maxWidth: '1100px', margin: '0 auto', padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' } },
    createElement(SavedReadingGoalsEntry, { viewer, authSource, newRequestKey }),
    createElement('div', { id: SCRIPTS_CHOOSER_ID, className: 'scroll-mt-6' },
      createElement(ScriptsBrowser, { articles: ARTICLES, series: null, loadError: false, practice: { state: 'ok', counts: {} }, practiceMode: parseArticlePracticeChoiceMode(undefined, undefined) })))))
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
        b.onResolve({ filter: /^__entry__$/ }, () => ({ path: ENTRY_SRC }))
        b.onResolve({ filter: /^__browser__$/ }, () => ({ path: BROWSER_SRC }))
        b.onResolve({ filter: /^__choice__$/ }, () => ({ path: CHOICE_SRC }))
        b.onResolve({ filter: /^(@\/lib\/learner\/reading-goal-repository\.server|next\/navigation|next\/link|@\/lib\/supabase\/client|@\/lib\/articles\/start-learning)$/ }, (a) => ({ path: a.path, namespace: 'double' }))
        b.onLoad({ filter: /.*/, namespace: 'double' }, (a) => ({ contents: DOUBLES[a.path]!, loader: 'jsx', resolveDir: WEB }))
        // 서버 전용 표지는 브라우저 묶음에서 빈 모듈(저장소 대역이 이미 막는다)
        b.onResolve({ filter: /^server-only$/ }, () => ({ path: 'server-only', namespace: 'empty' }))
        b.onLoad({ filter: /.*/, namespace: 'empty' }, () => ({ contents: '', loader: 'js', resolveDir: WEB }))
        b.onResolve({ filter: /^@\// }, async (a) => b.resolve('./src/' + a.path.slice(2), { resolveDir: WEB, kind: a.kind }))
      },
    }],
  })
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><style>${CSS}</style></head><body><div id="root"></div><script>${out.outputFiles[0]!.text.replace(/<\/script/g, '<\\/script')}</script></body></html>`
}

const A = 'aaaaaaaa-0000-4000-8000-00000000000a'
const B = 'bbbbbbbb-0000-4000-8000-00000000000b'
const G = '99999999-0000-4000-8000-000000000001'
const rev = (revision: number, action: 'create' | 'pause' | 'resume', requestKey: string, at: string) => ({
  goalId: G, revision, previousRevision: revision === 1 ? null : revision - 1, templateId: 'C-RD1', templateVersion: 1, action,
  lifecycle: action === 'pause' ? 'paused' : 'active', recordedAt: at, requestKey,
})
const K1 = '00000000-0000-4000-8000-000000000001'
const R1 = rev(1, 'create', K1, '2026-11-02T01:00:00.000Z')
const own = (ownerId: string, goals: unknown[], history: unknown[]) => ({ state: 'own', ownerId, goals, history })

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
  expect(pageErrors).toEqual([])
})

beforeEach(async () => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto(url)
  await page.waitForFunction(() => (window as unknown as { __ready?: boolean }).__ready, undefined, { timeout: 10_000 })
    .catch(() => { throw new Error('harness not ready: ' + pageErrors.join(' | ')) })
})

interface Call { kind: string; owner: string; arg: unknown; resolve: (v: unknown) => void; reject: (e: unknown) => void }
type W = Window & { __calls: Call[]; __nav: string[]; __mount: (v: object, uid?: string | null) => void; __auth: (u: string | null) => void; __supabase?: number }
const calls = () => page.evaluate(() => (window as unknown as W).__calls.map(({ kind, owner, arg }) => ({ kind, owner, arg })))
const mount = (viewer: object, uid?: string | null) => page.evaluate(([v, u]) => (window as unknown as W).__mount(v as object, u as string | null | undefined), [viewer, uid] as const)
const settle = (i: number, v: unknown) => page.evaluate(([n, x]) => (window as unknown as W).__calls[n as number]!.resolve(x), [i, v] as const)
const fail = (i: number) => page.evaluate((n) => (window as unknown as W).__calls[n]!.reject(new Error('net')), i)
const tick = () => page.evaluate(() => new Promise((r) => setTimeout(r, 30)))
const panel = () => page.locator('section[aria-labelledby="saved-reading-goals-title"]')
const btn = (name: string | RegExp) => page.getByRole('button', { name })
const chooserLink = () => page.getByRole('link', { name: '아래 글 목록에서 읽을 글 고르기' })
const last = async () => (await calls()).length - 1
const nav = () => page.evaluate(() => [...(window as unknown as W).__nav])
// 실제 ScriptsBrowser 는 합성 글 2편을 출처 시리즈(VOA) 카드로 묶어 보인다 — 그 카드의 둘러보기 길이 보이면 목록이 열려 있다
const chooserVisible = async () => (await page.locator('#scripts-chooser').getByText('글 둘러보기').count()) > 0

async function loadedAs(viewer: string, load: unknown) {
  await mount({ state: 'own', id: viewer })
  await tick()
  await settle(await last(), load)
  await tick()
}

/** 키보드로 만들기: 「이 목표 저장하기」 Enter → 확인 「저장」 Space */
async function createByKeyboard() {
  await btn('이 목표 저장하기').focus()
  await page.keyboard.press('Enter')
  await tick()
  await btn('저장').focus()
  await page.keyboard.press('Space')
  await tick()
}

describe('서가 목표 입구 — 실제 결합(입구 → 컴포넌트 · 컨트롤러 → 서버 액션 → 저장소 이음)', () => {
  it('정상: 읽기(주인 비교 인자 A) → 빈 목록 → 저장 → 확인 뒤에만 글 목록 길 · 목록은 처음부터 그대로', async () => {
    await mount({ state: 'own', id: A })
    await tick()
    expect(await chooserVisible()).toBe(true) // 읽기 전에도 목록은 막히지 않는다
    expect(await calls()).toEqual([{ kind: 'load', owner: A, arg: null }])
    await settle(0, own(A, [], []))
    await tick()
    expect(await chooserLink().count()).toBe(0)
    await createByKeyboard()
    const c = await calls()
    expect(c[1]).toEqual({ kind: 'append', owner: A, arg: { requestKey: K1, action: 'create', goalId: null, expectedPreviousRevision: null, templateId: 'C-RD1', templateVersion: 1 } })
    expect(await chooserLink().count()).toBe(0) // 보내는 중 — 아직 확인 아님
    await settle(1, { status: 'appended', ownerId: A, revision: R1 })
    await tick()
    expect(await panel().innerText()).toContain('진행 중 · 개정 1')
    await chooserLink().focus()
    await page.keyboard.press('Enter')
    await tick()
    expect(await page.evaluate(() => location.hash)).toBe('#scripts-chooser')
    expect(await nav()).toEqual([]) // 새 주소 · 기록 · 학습 시작 없음
  })

  it('다시 열기: 저장된 목표 · 기록이 보이고 글 목록 길이 바로 있다 · 멈춤 → 다시 시작', async () => {
    await loadedAs(A, own(A, [R1], [R1]))
    expect(await chooserLink().count()).toBe(1)
    await btn('잠시 멈추기').click()
    await tick()
    const c = await calls()
    expect(c[1]).toMatchObject({ kind: 'append', owner: A, arg: { action: 'pause', goalId: G, expectedPreviousRevision: 1 } })
    await settle(1, { status: 'appended', ownerId: A, revision: { ...rev(2, 'pause', K1, '2026-11-02T02:00:00.000Z') } })
    await tick()
    expect(await panel().innerText()).toContain('멈춤 · 개정 2')
    expect(await chooserVisible()).toBe(true) // 멈춰도 목록 그대로
  })

  it('오류: 읽기 실패는 빈 목록이 아니다 · 다시 불러오기(명시적)만', async () => {
    await mount({ state: 'own', id: A })
    await tick()
    await fail(0)
    await tick()
    expect(await panel().innerText()).toContain('저장한 목표가 없다는 뜻은 아니에요')
    expect(await btn('이 목표 저장하기').count()).toBe(0)
    expect(await chooserLink().count()).toBe(0)
    await page.waitForTimeout(100)
    expect((await calls()).length).toBe(1) // 자동 재시도 없음
    await btn('다시 불러오기').click()
    await tick()
    expect((await calls()).map((x) => x.kind)).toEqual(['load', 'load'])
  })

  it('응답 유실: 저장 결과를 모름 → 같은 키 상태 확인 → found 면 확인', async () => {
    await loadedAs(A, own(A, [], []))
    await createByKeyboard()
    await fail(1)
    await tick()
    expect(await chooserLink().count()).toBe(0)
    await btn('같은 요청 상태 확인').click()
    await tick()
    expect((await calls())[2]).toEqual({ kind: 'status', owner: A, arg: K1 })
    await settle(2, { status: 'found', ownerId: A, revision: R1 })
    await tick()
    expect((await calls()).length).toBe(3) // 새 키 · 재삽입 없음
  })

  it('재전송(replayed)은 확인으로 · 충돌은 덮지 않음', async () => {
    await loadedAs(A, own(A, [], []))
    await createByKeyboard()
    await settle(1, { status: 'replayed', ownerId: A, revision: R1 })
    await tick()
    expect(await chooserLink().count()).toBe(1)

    await loadedAs(B, own(B, [], []))
    await createByKeyboard()
    const i = await last()
    await settle(i, { status: 'conflict', ownerId: B, current: { ...R1, requestKey: '00000000-0000-4000-8000-000000000777' } })
    await tick()
    expect(await panel().innerText()).toContain('덮어쓰지 않았어요')
    expect(await chooserLink().count()).toBe(0) // 이 요청의 확인이 아니다
  })

  it('신원: 기대 A · 응답 주인 B → 숨김 · 글 목록 길 없음', async () => {
    await mount({ state: 'own', id: A })
    await tick()
    await settle(0, own(B, [R1], [R1]))
    await tick()
    expect(await panel().innerText()).not.toContain('개정 1')
    expect(await chooserLink().count()).toBe(0)
  })

  it('A→B 교체: 첫 렌더부터 A 내용을 숨기고 늦은 A 응답 · 저장 확인은 버린다 · B 는 주인 비교 인자 B', async () => {
    await mount({ state: 'own', id: A })
    await tick()
    await mount({ state: 'own', id: B })
    expect(await panel().innerText()).not.toContain('개정')
    await tick()
    const c = await calls()
    expect(c.map((x) => `${x.kind}:${x.owner}`)).toEqual(['load:' + A, 'load:' + B])
    await settle(0, own(A, [R1], [R1])) // 늦은 A
    await tick()
    expect(await panel().innerText()).not.toContain('개정 1')
    expect(await chooserLink().count()).toBe(0)
    await settle(1, own(B, [], []))
    await tick()
    expect(await btn('이 목표 저장하기').count()).toBe(1)
  })

  it('브라우저 신원이 바뀌면 목표를 숨긴다(목록은 그대로)', async () => {
    await loadedAs(A, own(A, [R1], [R1]))
    await page.evaluate((u) => (window as unknown as W).__auth(u), B)
    await tick()
    expect(await panel().innerText()).toContain('로그인 상태가 바뀌어')
    expect(await chooserVisible()).toBe(true)
  })

  it('비로그인: 안내만 · 저장소 호출 0 · 목록 그대로', async () => {
    await mount({ state: 'signed_out' })
    await tick()
    expect(await panel().innerText()).toContain('로그인하면 읽기 목표를 저장')
    expect(await calls()).toEqual([])
    expect(await chooserVisible()).toBe(true)
  })

  it('인증 확인 불가(unavailable): 비로그인 · 빈 목표와 다른 안내 · 다시 확인 = 화면 새로고침 1회 · 저장소 호출 0', async () => {
    await mount({ state: 'unavailable' })
    await tick()
    const t = await panel().innerText()
    expect(t).toContain('로그인 상태를 확인하지 못해')
    expect(t).not.toContain('로그인하면')
    await btn('다시 확인하기').focus()
    await page.keyboard.press('Enter')
    await tick()
    expect(await nav()).toEqual(['refresh'])
    expect(await calls()).toEqual([])
    expect(await chooserVisible()).toBe(true)
  })

  it('버튼 · 링크 44px 이상 · 초점 표시 · 가로 넘침 없음(1280 · 1440)', async () => {
    for (const width of [1280, 1440]) {
      await page.setViewportSize({ width, height: 900 })
      await page.goto(url)
      await page.waitForFunction(() => (window as unknown as { __ready?: boolean }).__ready)
      await loadedAs(A, own(A, [R1], [R1]))
      for (const el of [btn('잠시 멈추기'), chooserLink()]) {
        expect((await el.getAttribute('class')) ?? '').toContain('focus-visible:ring-2')
        if (CSS) expect((await el.boundingBox())!.height).toBeGreaterThanOrEqual(44)
      }
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      if (CSS) expect(over).toBeLessThanOrEqual(0)
    }
  })

  it.skipIf(!SHOTS)('PC 1280 · 1440 — 저장 확인 · 오류 · 기록 + 아래 글 목록(키보드 초점)', async () => {
    fs.mkdirSync(SHOTS!, { recursive: true })
    for (const width of [1280, 1440]) {
      await page.setViewportSize({ width, height: 1000 })
      await page.goto(url)
      await page.waitForFunction(() => (window as unknown as { __ready?: boolean }).__ready)
      await loadedAs(A, own(A, [], []))
      await createByKeyboard()
      await settle(1, { status: 'appended', ownerId: A, revision: R1 })
      await tick()
      await chooserLink().focus()
      await page.screenshot({ path: resolve(SHOTS!, `pc${width}-1-saved-chooser-focus.png`), fullPage: true })

      await page.goto(url)
      await page.waitForFunction(() => (window as unknown as { __ready?: boolean }).__ready)
      await mount({ state: 'own', id: A })
      await tick()
      await fail(0)
      await tick()
      await btn('다시 불러오기').focus()
      await page.screenshot({ path: resolve(SHOTS!, `pc${width}-2-load-error-retry-focus.png`) })

      await page.goto(url)
      await page.waitForFunction(() => (window as unknown as { __ready?: boolean }).__ready)
      const R2 = rev(2, 'pause', '00000000-0000-4000-8000-000000000002', '2026-11-02T02:00:00.000Z')
      await loadedAs(A, own(A, [R2], [R1, R2]))
      await btn('다시 시작하기').focus()
      await page.screenshot({ path: resolve(SHOTS!, `pc${width}-3-history-paused-focus.png`) })
    }
  })
})
