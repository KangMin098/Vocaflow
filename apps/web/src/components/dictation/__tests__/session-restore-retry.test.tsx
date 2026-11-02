// apps/web/src/components/dictation/__tests__/session-restore-retry.test.tsx
// T-0373 — 실제 useDictationSession · DictationSessionClient · restoreDictationSession 을 브라우저(chromium)에 마운트해
//   복원 읽기 실패 → 같은 세션 다시 읽기를 본다. 실제 저장소(localStorage) 캐시를 쓴다.
// 이중(double): next/navigation · Supabase 클라이언트(조회 응답을 테스트가 하나씩 푼다 · 쓰기 호출은 센다) · 신원 확인(same) ·
//   음성 제어 · 점수/FSRS 적재 — 실제 Auth · DB 요청 0. SESSION_CSS · SESSION_SHOTS 를 주면 PC 1280 · 1440 을 찍는다.
import { createRequire } from 'node:module'
import fs from 'node:fs'
import http from 'node:http'
import { resolve } from 'node:path'
import type { AddressInfo } from 'node:net'
import { chromium, type Browser, type Page } from '@playwright/test'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

const WEB = resolve(__dirname, '../../../..')
const CLIENT = resolve(WEB, 'src/components/dictation/DictationSessionClient.tsx')
const HOOK = resolve(WEB, 'src/hooks/dictation/useDictationSession.ts')
const STORAGE = resolve(WEB, 'src/lib/dictation/storage.ts')
const CSS = process.env.SESSION_CSS ? fs.readFileSync(resolve(process.env.SESSION_CSS), 'utf8') : ''
const SHOTS = process.env.SESSION_SHOTS ? resolve(process.env.SESSION_SHOTS) : null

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
  'next/navigation': `export function useRouter() { return window.__router }
export function useSearchParams() { return new URLSearchParams(window.__search) }
export function usePathname() { return '/dictate/session' }`,
  // 조회는 테스트가 하나씩 푼다 · 쓰기(insert/update/upsert/delete/rpc)는 센다
  '@/lib/supabase/client': `export function createClient() {
  const ask = (table, kind) => new Promise((res, rej) => window.__calls.push({ table, kind, res, rej }))
  return {
    auth: { getUser: async () => { window.__writes.push('auth.getUser'); return { data: { user: null } } } },
    rpc: async (fn) => { window.__writes.push('rpc:' + fn); return { data: null, error: null } },
    from(table) {
      const c = {}
      for (const m of ['select', 'eq', 'order', 'is', 'not', 'in']) c[m] = () => c
      for (const m of ['insert', 'update', 'upsert', 'delete']) c[m] = () => { window.__writes.push(m + ':' + table); return c }
      c.maybeSingle = () => ask(table, 'maybeSingle')
      c.limit = () => ask(table, 'limit')
      c.single = () => ask(table, 'single')
      return c
    },
  }
}`,
  '@/components/library/story/use-story-auth-guard': `export function useStoryAuthGuard() { return { guard: { status: 'same' }, status: 'same' } }`,
  '@/hooks/dictation/useAudioControl': `export function useAudioControl() { return { chooseEngine() {}, engine: 'system', englishVoiceAvailable: true, isPlaying: false, iteration: 0, neuralFailed: false, neuralSupported: false, play() { window.__writes.push('audio.play') }, preparing: false, repeat: 0, speechFailed: false, stop() {}, warm() {} } }`,
  '@/lib/scores/record-score': `export async function recordGameScore() { window.__writes.push('score') }`,
  '@/lib/srs/flush-actions': `export async function flushPendingSrsResults() { window.__writes.push('fsrs') }`,
}

const ENTRY = `import { createElement, startTransition, useEffect, useLayoutEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { DictationSessionClient } from '__client__'
import { useDictationSession } from '__hook__'
import { getSession } from '__storage__'
window.__calls = []; window.__writes = []; window.__pushes = []; window.__search = ''
window.__router = { push: (d) => window.__pushes.push(d), replace: (d) => window.__pushes.push(d), refresh() {}, prefetch() {}, back() {} }
window.__getSession = getSession
function Probe({ id }) {
  const h = useDictationSession(id)
  useEffect(() => { window.__hook = { status: h.status, sessionId: h.session ? h.session.id : null, owner: h.session ? h.session.owner : null, index: h.session ? h.session.currentIndex : null, restoring: h.restoring }; window.__retry = h.retryRestore })
  return null
}
// 레이아웃 시점 훅 — id 가 바뀐 커밋의 layout 단계(수동 effect 전)에서 테스트가 준 함수를 한 번 부른다
function Gate({ id }) {
  useLayoutEffect(() => { const f = window.__onLayout; if (f) { window.__onLayout = null; f(id) } }, [id])
  useEffect(() => { if (window.__order) window.__order.push('passive:' + id) }, [id])
  return createElement(Probe, { id })
}
let root = null
window.__mountHook = (id) => { root = createRoot(document.getElementById('root')); flushSync(() => root.render(createElement(Probe, { id }))) }
window.__rerenderHook = (id) => flushSync(() => root.render(createElement(Probe, { id })))
// flushSync 없이 — 수동 effect 가 스케줄러(다음 매크로태스크)로 미뤄진다
window.__renderGateAsync = (id) => startTransition(() => root.render(createElement(Gate, { id })))
window.__mountGate = (id) => { root = createRoot(document.getElementById('root')); flushSync(() => root.render(createElement(Gate, { id }))) }
window.__unmount = () => flushSync(() => root.unmount())
window.__mountClient = (search) => { window.__search = search; root = createRoot(document.getElementById('root')); flushSync(() => root.render(createElement(DictationSessionClient))) }
window.__ready = true`

async function buildHarness(): Promise<string> {
  const out = await esbuild.build({
    stdin: { contents: ENTRY, resolveDir: WEB, loader: 'jsx' },
    bundle: true,
    write: false,
    format: 'iife',
    jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"development"' },
    banner: { js: 'var process = { env: { NODE_ENV: "development" } };' },
    nodePaths: [resolve(WEB, 'node_modules')],
    loader: { '.tsx': 'tsx', '.ts': 'ts' },
    plugins: [{
      name: 'doubles',
      setup(b) {
        b.onResolve({ filter: /^__client__$/ }, () => ({ path: CLIENT }))
        b.onResolve({ filter: /^__hook__$/ }, () => ({ path: HOOK }))
        b.onResolve({ filter: /^__storage__$/ }, () => ({ path: STORAGE }))
        const names = Object.keys(DOUBLES).map((k) => k.replace(/[/@.]/g, (c) => `\\${c}`)).join('|')
        b.onResolve({ filter: new RegExp(`^(${names})$`) }, (a) => ({ path: a.path, namespace: 'double' }))
        b.onLoad({ filter: /.*/, namespace: 'double' }, (a) => ({ contents: DOUBLES[a.path]!, loader: 'jsx', resolveDir: WEB }))
        b.onResolve({ filter: /^@\// }, async (a) => b.resolve('./src/' + a.path.slice(2), { resolveDir: WEB, kind: a.kind }))
      },
    }],
  })
  const js = out.outputFiles[0]!.text
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><style>${CSS}</style></head><body><div id="root"></div><script>${js.replace(/<\/script/g, '<\\/script')}</script></body></html>`
}

const ITEMS = Array.from({ length: 5 }, (_, i) => ({
  index: i, expectedText: `Sentence number ${i + 1} is here.`, translation: '', targetWords: [], targetForms: {}, contextLabel: '', reason: '',
  userInput: '', result: null, attemptCount: 0, timeMs: 0, hintsUsed: 0, maxHintLevel: 0, replayCount: 0, skipped: false, errorTags: [], targetHits: [],
}))
const row = (id: string, owner = 'u-owner') => ({
  id, user_id: owner, title: `세션 ${id}`, source_kind: 'text', text_id: null, library_book_id: null, chapter_idx: null, shared_set_id: null,
  config: { chunkSize: 1, count: 'all', order: 'sequential', scoring: 'smart', cefr: 'B1', speed: 0.9, autoRepeat: 2, hintsAllowed: true, voice: '' },
  items: ITEMS, started_at: '2026-11-01T00:00:00Z', completed_at: null, total_hints: 0,
})

// T-0429 — 복원은 저장된 시도를 전부 검증한다: 0 번부터 빈칸 없이 이어진 유효한 행
const attemptsUpTo = (id: string, last: number) =>
  Array.from({ length: last + 1 }, (_, i) => ({
    session_id: id, user_id: 'u-owner', item_idx: i, expected: ITEMS[i]!.expectedText, user_input: ITEMS[i]!.expectedText, accuracy: 100,
    hints_used: 0, replay_count: 1, skipped: false, word_results: [], error_tags: [], target_words: [], target_hits: [],
  }))

let server: http.Server
let browser: Browser
let page: Page
let url = ''
let external = 0
const pageErrors: string[] = []

type W = Window & {
  __ready?: boolean; __calls: Array<{ table: string; kind: string }>; __writes: string[]; __pushes: string[]
  __hook?: { status: string; sessionId: string | null; owner: string | null; index: number | null; restoring: boolean }
  __retry: () => void; __mountHook: (id: string) => void; __rerenderHook: (id: string) => void; __unmount: () => void
  __mountClient: (search: string) => void; __getSession: (id: string) => unknown
}
type Pending = { table: string; kind: string; res: (v: unknown) => void; rej: (e: unknown) => void }

/** i 번째 조회를 푼다 — value 가 'throw' 면 예외 */
const answer = (i: number, value: unknown) =>
  page.evaluate(([j, v]) => {
    const c = (window as unknown as { __calls: Pending[] }).__calls[j as number]!
    if (v === 'throw') c.rej(new Error('network down'))
    else c.res(v)
  }, [i, value] as const)
const calls = () => page.evaluate(() => (window as unknown as W).__calls.map((c) => `${c.table}:${c.kind}`))
const hook = () => page.evaluate(() => (window as unknown as W).__hook)
const writes = () => page.evaluate(() => [...(window as unknown as W).__writes])
const cached = (id: string) => page.evaluate((x) => (window as unknown as W).__getSession(x) ?? null, id)
const settle = () => page.evaluate(() => new Promise((r) => setTimeout(r, 20)))
const OK = (data: unknown) => ({ data, error: null })
const ERR = { data: null, error: { message: 'timeout' } }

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

beforeEach(async () => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto(url)
  await page.waitForFunction(() => (window as unknown as W).__ready, undefined, { timeout: 10_000 }).catch(() => { throw new Error('harness not ready: ' + pageErrors.join(' | ')) })
  await page.evaluate(() => localStorage.clear())
})

describe('useDictationSession — 복원 읽기 실패와 같은 세션 다시 읽기', () => {
  for (const [name, session, attempts] of [
    ['세션 조회 오류', ERR, null],
    ['세션 조회 예외', 'throw', null],
    ['시도 조회 오류', OK(row('s-a')), ERR],
    ['시도 조회 예외', OK(row('s-a')), 'throw'],
    ['시도 결과 null', OK(row('s-a')), OK(null)],
    ['시도 결과 불량', OK(row('s-a')), OK([{ item_idx: 'x' }])],
  ] as const) {
    it(`${name} → unavailable · 세션 · 캐시 없음 · 쓰기 0`, async () => {
      await page.evaluate(() => (window as unknown as W).__mountHook('s-a'))
      await answer(0, session)
      if (attempts !== null) { await settle(); await answer(1, attempts) }
      await settle()
      expect(await hook()).toMatchObject({ status: 'unavailable', sessionId: null, index: null, restoring: false })
      expect(await cached('s-a')).toBeNull()
      expect(await writes()).toEqual([])
    })
  }

  it('다시 읽기(같은 id) → 실제 남은 문항(item_idx 2 → 3) · 주인은 읽힌 행 그대로 · 캐시 저장', async () => {
    await page.evaluate(() => (window as unknown as W).__mountHook('s-a'))
    await answer(0, ERR)
    await settle()
    expect((await hook())!.status).toBe('unavailable')
    // 같은 프레임 연속 두 번 → 읽기 1번
    await page.evaluate(() => { const w = window as unknown as W; w.__retry(); w.__retry() })
    await settle()
    expect(await calls()).toEqual(['dictation_sessions:maybeSingle', 'dictation_sessions:maybeSingle'])
    expect((await hook())!).toMatchObject({ status: 'unavailable', restoring: true })
    await answer(1, OK(row('s-a', 'u-owner')))
    await settle()
    await answer(2, OK(attemptsUpTo('s-a', 2)))
    await settle()
    expect(await hook()).toEqual({ status: 'ready', sessionId: 's-a', owner: 'u-owner', index: 3, restoring: false })
    expect(await cached('s-a')).toMatchObject({ id: 's-a', currentIndex: 3, owner: 'u-owner' })
    expect(await writes()).toEqual([])
  })

  it('다시 읽기가 또 실패하면 다시 시도할 수 있다(자동 재시도 없음)', async () => {
    await page.evaluate(() => (window as unknown as W).__mountHook('s-a'))
    await answer(0, ERR)
    await settle()
    await page.evaluate(() => (window as unknown as W).__retry())
    await settle()
    await answer(1, 'throw')
    await settle()
    expect(await hook()).toMatchObject({ status: 'unavailable', restoring: false })
    await page.waitForTimeout(100)
    expect((await calls()).length).toBe(2)
    await page.evaluate(() => (window as unknown as W).__retry())
    await settle()
    expect((await calls()).length).toBe(3)
  })

  it('확정 결과는 그대로: 행 0 → not-found · 완주 → completed · 유효한 빈 시도 → 0번 문항', async () => {
    await page.evaluate(() => (window as unknown as W).__mountHook('s-a'))
    await answer(0, OK(null))
    await settle()
    expect((await hook())!.status).toBe('not-found')
    await page.evaluate(() => (window as unknown as W).__rerenderHook('s-b'))
    await settle()
    await answer(1, OK({ ...row('s-b'), completed_at: '2026-11-01T01:00:00Z' }))
    await settle()
    expect((await hook())!.status).toBe('completed')
    await page.evaluate(() => (window as unknown as W).__rerenderHook('s-c'))
    await settle()
    await answer(2, OK(row('s-c')))
    await settle()
    await answer(3, OK([]))
    await settle()
    expect(await hook()).toMatchObject({ status: 'ready', sessionId: 's-c', index: 0 })
  })

  it('id 가 바뀐 뒤 늦게 온 옛 응답은 상태 · 캐시를 바꾸지 못한다 · 옛 세션을 내보내지 않는다', async () => {
    await page.evaluate(() => (window as unknown as W).__mountHook('s-a'))
    await answer(0, OK(row('s-a')))
    await settle()
    // A 의 시도 조회가 걸린 채 B 로 바뀐다
    await page.evaluate(() => (window as unknown as W).__rerenderHook('s-b'))
    await settle()
    expect(await hook()).toMatchObject({ status: 'loading', sessionId: null })
    await answer(1, OK([{ item_idx: 1 }]))  // A 의 늦은 응답
    await settle()
    expect(await hook()).toMatchObject({ status: 'loading', sessionId: null })
    expect(await cached('s-a')).toBeNull()
    await answer(2, OK(row('s-b')))
    await settle()
    await answer(3, OK([]))
    await settle()
    expect(await hook()).toMatchObject({ status: 'ready', sessionId: 's-b', index: 0 })
  })

  it('레이아웃 시점: B 커밋 뒤 · B 의 수동 effect 전에 A 가 끝나도 A 캐시 저장 · A 확정이 없다(A→B→A 포함)', async () => {
    await page.evaluate(() => (window as unknown as { __mountGate: (id: string) => void }).__mountGate('s-a'))
    await answer(0, OK(row('s-a')))
    await settle()
    expect(await calls()).toEqual(['dictation_sessions:maybeSingle', 'dictation_attempts:limit'])
    // B 를 커밋하는 layout 단계에서 A 의 시도 조회를 푼다 — 마이크로태스크라 B 의 수동 effect 보다 먼저 돈다
    await page.evaluate((attemptsA1) => {
      const w = window as unknown as { __onLayout: ((id: string) => void) | null; __calls: Array<{ res: (v: unknown) => void }>; __renderGateAsync: (id: string) => void; __order: string[] }
      w.__order = []
      w.__onLayout = (id) => { w.__order.push('layout:' + id); w.__calls[1]!.res({ data: attemptsA1, error: null })
        // 무거운 커밋 흉내 — 스케줄러 시간 조각(5ms)을 넘겨, 수동 effect 전에 마이크로태스크(A 의 완료)가 돌게 한다
        const t0 = performance.now(); while (performance.now() - t0 < 30) { /* busy */ }
        Promise.resolve().then(() => Promise.resolve()).then(() => Promise.resolve()).then(() => w.__order.push('A-settled-window')) }
      w.__renderGateAsync('s-b')
    }, attemptsUpTo('s-a', 1))
    await settle()
    // 순서 실측: A 의 완료 창(마이크로태스크)이 B 의 수동 effect 보다 먼저
    expect(await page.evaluate(() => (window as unknown as { __order: string[] }).__order)).toEqual(['layout:s-b', 'A-settled-window', 'passive:s-b'])
    // saveSession(A) 와 settle(A) 는 같은 분기 — 캐시가 비어 있으면 둘 다 일어나지 않았다
    expect(await cached('s-a')).toBeNull()
    expect(await hook()).toMatchObject({ status: 'loading', sessionId: null })
    // A → B → A: 다시 A 로 와도 옛 A 요청은 살아나지 않는다 — 새 A 읽기만 반영된다
    const before = (await calls()).length
    await page.evaluate(() => (window as unknown as W).__rerenderHook('s-a'))
    await settle()
    expect(await cached('s-a')).toBeNull()
    const c = await calls()
    expect(c.length).toBeGreaterThan(before)
    // 새 A 읽기에 답한다(B 의 조회는 버려진 채 둔다)
    const lastSession = c.lastIndexOf('dictation_sessions:maybeSingle')
    await answer(lastSession, OK(row('s-a')))
    await settle()
    await answer((await calls()).length - 1, OK(attemptsUpTo('s-a', 3)))
    await settle()
    expect(await hook()).toMatchObject({ status: 'ready', sessionId: 's-a', index: 4 })
    expect(await cached('s-a')).toMatchObject({ currentIndex: 4 })
  })

  it('준비된 A 에서 B 로 바뀌면 B 를 읽는 동안 A 를 내보내지 않는다', async () => {
    await page.evaluate(() => (window as unknown as W).__mountHook('s-a'))
    await answer(0, OK(row('s-a')))
    await settle()
    await answer(1, OK([]))
    await settle()
    expect((await hook())!.sessionId).toBe('s-a')
    await page.evaluate(() => (window as unknown as W).__rerenderHook('s-b'))
    await settle()
    expect(await hook()).toMatchObject({ status: 'loading', sessionId: null })
  })

  it('다시 읽기 중 언마운트 → 늦은 응답이 캐시를 쓰지 않는다', async () => {
    await page.evaluate(() => (window as unknown as W).__mountHook('s-a'))
    await answer(0, ERR)
    await settle()
    await page.evaluate(() => (window as unknown as W).__retry())
    await settle()
    await page.evaluate(() => (window as unknown as W).__unmount())
    await answer(1, OK(row('s-a')))
    await settle()
    // 세대가 무효라 시도 조회까지 가더라도 반영 · 캐시는 없다
    const c = await calls()
    if (c.length > 2) { await answer(2, OK([])); await settle() }
    expect(await cached('s-a')).toBeNull()
  })

  it('이 기기 캐시가 있으면 그대로(DB 조회 0)', async () => {
    await page.evaluate((s) => localStorage.setItem('vocaflow:dictation:active', JSON.stringify([s])), {
      ...row('s-a'), resourceTitle: 'A', sourceKind: 'text', items: ITEMS, currentIndex: 2, startedAt: 0, totalHintsUsed: 0, persisted: true, owner: 'u-owner', config: row('s-a').config,
    })
    await page.evaluate(() => (window as unknown as W).__mountHook('s-a'))
    await settle()
    expect(await hook()).toMatchObject({ status: 'ready', sessionId: 's-a', index: 2 })
    expect(await calls()).toEqual([])
  })
})

describe('DictationSessionClient — 읽지 못함 화면', () => {
  const retryBtn = () => page.getByRole('button', { name: /다시 불러오기|다시 불러오는 중/ })

  it('읽지 못함은 「못 찾음」과 다른 안내 · 문장 · 진행 없음 · 같은 세션 다시 읽기 → 실제 문항', async () => {
    await page.evaluate(() => (window as unknown as W).__mountClient('sessionId=s-a&from=%2Fread%2Fbook-1'))
    await answer(0, ERR)
    await settle()
    const alert = page.locator('[data-dictation-restore="unavailable"]')
    expect(await alert.isVisible()).toBe(true)
    expect(await page.getByText('진행 중이던 받아쓰기를 못 찾았어요').count()).toBe(0)
    expect(await page.getByText('Sentence number').count()).toBe(0)
    expect(await page.getByRole('link', { name: '들어온 곳으로' }).getAttribute('href')).toBe('/read/book-1')
    await retryBtn().focus()
    await page.keyboard.press('Enter')
    await settle()
    expect(await retryBtn().getAttribute('aria-busy')).toBe('true')
    expect(await retryBtn().isDisabled()).toBe(true)
    // 대기 중 Enter 를 또 눌러도 읽기는 하나
    await page.keyboard.press('Enter')
    await settle()
    expect((await calls()).length).toBe(2)
    await answer(1, OK(row('s-a')))
    await settle()
    await answer(2, OK(attemptsUpTo('s-a', 2)))
    await settle()
    expect(await alert.count()).toBe(0)
    expect(await page.getByText('Sentence number').count()).toBe(0) // 문장은 들려 주는 것 — 화면에 원문이 없다
    // 실제 남은 문항(item_idx 2 다음 = 4번째)으로 이어진다
    expect((await page.locator('body').textContent())!.replace(/\s+/g, ' ')).toContain('4 / 5')
    expect(await writes()).toEqual([])
    expect(await page.evaluate(() => (window as unknown as W).__pushes)).toEqual([])
  })

  it('완주한 세션은 결과 보기를 그대로 준다', async () => {
    await page.evaluate(() => (window as unknown as W).__mountClient('sessionId=s-a'))
    await answer(0, OK({ ...row('s-a'), completed_at: '2026-11-01T01:00:00Z' }))
    await settle()
    expect(await page.getByRole('button', { name: /결과 보기/ }).isVisible()).toBe(true)
  })

  it('다시 읽기 버튼 · 나가기 링크는 44px 이상 · 초점 표시', async () => {
    await page.evaluate(() => (window as unknown as W).__mountClient('sessionId=s-a'))
    await answer(0, ERR)
    await settle()
    for (const el of [retryBtn(), page.getByRole('link', { name: '받아쓰기로' })]) {
      const cls = (await el.getAttribute('class')) ?? ''
      expect(cls).toContain('min-h-[44px]')
      expect(cls).toContain('focus-visible:ring-2')
      if (CSS) expect((await el.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    }
    expect(await page.getByRole('link', { name: '받아쓰기로' }).getAttribute('href')).toBe('/dictate')
  })

  it.skipIf(!SHOTS)('PC 1280 · 1440 — 실패 · 대기 · 같은 세션 이어서', async () => {
    fs.mkdirSync(SHOTS!, { recursive: true })
    for (const width of [1280, 1440]) {
      await page.setViewportSize({ width, height: 900 })
      await page.goto(url)
      await page.waitForFunction(() => (window as unknown as W).__ready)
      await page.evaluate(() => localStorage.clear())
      await page.evaluate(() => (window as unknown as W).__mountClient('sessionId=s-a'))
      await answer(0, ERR)
      await settle()
      await page.keyboard.press('Tab')
      await retryBtn().focus()
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      expect(over).toBeLessThanOrEqual(0)
      await page.screenshot({ path: resolve(SHOTS!, `pc${width}-1-unavailable-focus.png`) })
      await page.keyboard.press('Enter')
      await settle()
      await page.screenshot({ path: resolve(SHOTS!, `pc${width}-2-retry-pending.png`) })
      await answer(1, OK(row('s-a')))
      await settle()
      await answer(2, OK([{ item_idx: 2 }]))
      await settle()
      await page.screenshot({ path: resolve(SHOTS!, `pc${width}-3-resumed-item4.png`) })
      expect(await writes()).toEqual([])
    }
  })
})
