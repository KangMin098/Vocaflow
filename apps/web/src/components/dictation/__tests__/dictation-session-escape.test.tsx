// apps/web/src/components/dictation/__tests__/dictation-session-escape.test.tsx
// T-0510 — 받아쓰기 세션의 Esc. 실제 SessionFrame(셸 Esc = 세션 닫기) 안에 실제 DictationSessionClient 를 chromium 에 마운트한다.
//   소리가 나는 동안 Esc → 정지만(세션은 그대로 · router.push 0) · 아무것도 재생 중이 아니면 Esc → 셸이 세션을 닫는다(같은 키 한 번에 둘 다 하지 않는다).
// 대역: next/navigation(router 기록 · /dictate/session) · next/link · Supabase 클라이언트(세션 · 시도 조회를 테스트가 푼다 · 쓰기 기록) ·
//   신원 확인(same) · 음성 제어(재생 상태를 테스트가 정한다 · stop 기록) · 점수/FSRS 적재. 실제 Auth · DB · 음성 0.
// ESC_CSS · ESC_SHOTS 를 주면 PC 1280/1440 에서 재생 중 Esc 뒤 화면 · 초점 · 넘침을 잰다.
import { createRequire } from 'node:module'
import fs from 'node:fs'
import http from 'node:http'
import { resolve } from 'node:path'
import type { AddressInfo } from 'node:net'
import { chromium, type Browser, type Page } from '@playwright/test'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

const WEB = resolve(__dirname, '../../../..')
const CLIENT = resolve(WEB, 'src/components/dictation/DictationSessionClient.tsx')
const FRAME = resolve(WEB, 'src/components/layout/SessionFrame.tsx')
const CSS = process.env.ESC_CSS ? fs.readFileSync(resolve(process.env.ESC_CSS), 'utf8') : ''
const SHOTS = process.env.ESC_SHOTS ? resolve(process.env.ESC_SHOTS) : null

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
  'next/navigation': [
    'export function useRouter() { return window.__router }',
    'export function useSearchParams() { return new URLSearchParams(window.__search) }',
    "export function usePathname() { return '/dictate/session' }",
  ].join('\n'),
  'next/link': [
    "import { createElement, forwardRef } from 'react'",
    'export default forwardRef(function Link({ href, prefetch, ...rest }, ref) { return createElement("a", { ...rest, href: typeof href === "string" ? href : "", ref }) })',
  ].join('\n'),
  '@/lib/supabase/client': [
    'export function createClient() {',
    '  const ask = (table, kind) => new Promise((res, rej) => window.__calls.push({ table, kind, res, rej }))',
    '  return {',
    "    auth: { getUser: async () => ({ data: { user: null } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) },",
    "    rpc: async (fn) => { window.__writes.push('rpc:' + fn); return { data: null, error: null } },",
    '    from(table) {',
    '      const c = {}',
    "      for (const m of ['select', 'eq', 'order', 'is', 'not', 'in']) c[m] = () => c",
    "      for (const m of ['insert', 'update', 'upsert', 'delete']) c[m] = () => { window.__writes.push(m + ':' + table); return c }",
    "      c.maybeSingle = () => ask(table, 'maybeSingle')",
    "      c.limit = () => ask(table, 'limit')",
    "      c.single = () => ask(table, 'single')",
    '      return c',
    '    },',
    '  }',
    '}',
  ].join('\n'),
  '@/components/library/story/use-story-auth-guard': "export function useStoryAuthGuard() { return { guard: { status: 'same', getStatus: () => 'same' }, status: 'same' } }",
  // 음성 제어 — 재생 상태는 테스트가 정하고(window.__setPlaying), stop 은 기록한 뒤 정지 상태로 바꾼다
  '@/hooks/dictation/useAudioControl': [
    "import { useState } from 'react'",
    'export function useAudioControl() {',
    '  const [isPlaying, setPlaying] = useState(false)',
    '  window.__setPlaying = setPlaying',
    "  return { chooseEngine() {}, engine: 'system', englishVoiceAvailable: true, isPlaying, iteration: 0, neuralFailed: false, neuralSupported: false,",
    "    play() { window.__plays++; setPlaying(true) }, preparing: false, repeat: 0, speechFailed: false, stop() { window.__stops++; setPlaying(false) }, warm() {} }",
    '}',
  ].join('\n'),
  '@/lib/scores/record-score': "export async function recordGameScore() { window.__writes.push('score') }",
  '@/lib/srs/flush-actions': "export async function flushPendingSrsResults() { window.__writes.push('fsrs') }",
}

const ENTRY = [
  "import { createElement as h } from 'react'",
  "import { createRoot } from 'react-dom/client'",
  "import { flushSync } from 'react-dom'",
  "import { DictationSessionClient } from '__client__'",
  "import { SessionFrame } from '__frame__'",
  "window.__calls = []; window.__writes = []; window.__pushes = []; window.__search = ''; window.__stops = 0; window.__plays = 0",
  'window.__router = { push: (d) => window.__pushes.push(d), replace: (d) => window.__pushes.push(d), refresh() {}, prefetch() {}, back() {} }',
  'let root = null',
  "window.__mount = (search) => { window.__search = search; root = createRoot(document.getElementById('root')); flushSync(() => root.render(h(SessionFrame, null, h(DictationSessionClient)))) }",
  'window.__ready = true',
].join('\n')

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
        b.onResolve({ filter: /^__client__$/ }, () => ({ path: CLIENT }))
        b.onResolve({ filter: /^__frame__$/ }, () => ({ path: FRAME }))
        const names = Object.keys(DOUBLES).map((k) => k.replace(/[/@.]/g, (c) => `\\${c}`)).join('|')
        b.onResolve({ filter: new RegExp(`^(${names})$`) }, (a) => ({ path: a.path, namespace: 'double' }))
        b.onLoad({ filter: /.*/, namespace: 'double' }, (a) => ({ contents: DOUBLES[a.path]!, loader: 'jsx', resolveDir: WEB }))
        b.onResolve({ filter: /^@\// }, async (a) => b.resolve('./src/' + a.path.slice(2), { resolveDir: WEB, kind: a.kind }))
      },
    }],
  })
  const js = out.outputFiles[0]!.text.replace(/<\/script/g, '<\\/script')
  return '<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><style>' + CSS + '</style></head><body><div id="root"></div><script>' + js + '</script></body></html>'
}

const ITEMS = Array.from({ length: 5 }, (_, i) => ({
  index: i, expectedText: `Sentence number ${i + 1} is here.`, translation: '', targetWords: [], targetForms: {}, contextLabel: '', reason: '',
  userInput: '', result: null, attemptCount: 0, timeMs: 0, hintsUsed: 0, maxHintLevel: 0, replayCount: 0, skipped: false, errorTags: [], targetHits: [],
}))
const row = (id: string) => ({
  id, user_id: 'u-owner', title: `세션 ${id}`, source_kind: 'text', text_id: null, library_book_id: null, chapter_idx: null, shared_set_id: null,
  config: { chunkSize: 1, count: 'all', order: 'sequential', scoring: 'smart', cefr: 'B1', speed: 0.9, autoRepeat: 2, hintsAllowed: true, voice: '' },
  items: ITEMS, started_at: '2026-11-01T00:00:00Z', completed_at: null, total_hints: 0,
})

type Pending = { table: string; kind: string; res: (v: unknown) => void; rej: (e: unknown) => void }
type W = Window & { __ready?: boolean; __calls: Pending[]; __writes: string[]; __pushes: string[]; __stops: number; __plays: number; __mount: (s: string) => void; __setPlaying: (v: boolean) => void }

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

const settle = (ms = 40) => page.evaluate((t) => new Promise((r) => setTimeout(r, t)), ms)
const answer = (i: number, value: unknown) => page.evaluate(([j, v]) => (window as unknown as W).__calls[j as number]!.res(v), [i, value] as const)
const state = () => page.evaluate(() => ({ pushes: [...(window as unknown as W).__pushes], stops: (window as unknown as W).__stops, writes: [...(window as unknown as W).__writes] }))
const playing = (v: boolean) => page.evaluate((x) => (window as unknown as W).__setPlaying(x), v)

/** 실제 세션 화면까지 — 세션 조회 · 시도 조회(빈 시도 = 1번 문항부터) */
async function openSession(width = 1280, search = 'sessionId=s-a') {
  pageErrors.length = 0
  await page.setViewportSize({ width, height: 900 })
  // SessionFrame 은 들어온 자리(?from=)를 주소창(window.location)에서 읽는다 — 같은 검색어로 연다
  await page.goto(`${url}?${search}`)
  await page.waitForFunction(() => (window as unknown as W).__ready, undefined, { timeout: 10_000 }).catch(() => { throw new Error('harness not ready: ' + pageErrors.join(' | ')) })
  await page.evaluate(() => localStorage.clear())
  await page.evaluate((s) => (window as unknown as W).__mount(s), search)
  await answer(0, { data: row('s-a'), error: null })
  await settle()
  await answer(1, { data: [], error: null })
  await settle()
  await page.waitForFunction(() => /1\s*\/\s*5/.test(document.body.textContent ?? ''), undefined, { timeout: 5_000 })
    .catch(async () => { throw new Error('session not ready: ' + pageErrors.join(' | ') + ' :: ' + (await page.locator('body').innerText()).slice(0, 300)) })
}

beforeEach(() => openSession())

describe('받아쓰기 세션 Esc — 재생 중이면 정지만, 아니면 세션 닫기 (T-0510)', () => {
  it('재생 중 Esc → 정지 1회 · 세션 그대로(router.push 0) · 화면 유지', async () => {
    await playing(true)
    await settle()
    await page.keyboard.press('Escape')
    await settle()
    const s = await state()
    expect(s.stops).toBe(1)
    expect(s.pushes).toEqual([])
    expect((await page.locator('body').textContent())!.replace(/\s+/g, ' ')).toContain('1 / 5')
  })

  it('입력창에 초점이 있어도 재생 중 Esc 는 정지만', async () => {
    await page.locator('textarea, input[type="text"]').first().focus()
    await playing(true)
    await settle()
    await page.keyboard.press('Escape')
    await settle()
    const s = await state()
    expect(s.stops).toBe(1)
    expect(s.pushes).toEqual([])
  })

  it('정지 뒤 다시 Esc(재생 중 아님) → 셸이 세션을 닫는다(받아쓰기 홈)', async () => {
    await playing(true)
    await settle()
    await page.keyboard.press('Escape')
    await settle()
    await page.keyboard.press('Escape')
    await settle()
    const s = await state()
    expect(s.stops).toBe(1)
    expect(s.pushes).toEqual(['/dictate'])
  })

  it('재생 중이 아니면 Esc → 세션 닫기 · 정지 호출 0', async () => {
    await page.keyboard.press('Escape')
    await settle()
    const s = await state()
    expect(s.stops).toBe(0)
    expect(s.pushes).toEqual(['/dictate'])
  })

  it('들어온 자리(?from=)가 있으면 닫기는 그곳으로 · 쓰기 0', async () => {
    await openSession(1280, 'sessionId=s-a&from=%2Fread%2Fbook-1')
    await page.keyboard.press('Escape')
    await settle()
    const s = await state()
    expect(s.pushes).toEqual(['/read/book-1'])
    expect(s.writes).toEqual([])
    expect(pageErrors).toEqual([])
  })

  it.skipIf(!SHOTS)('PC 1280 · 1440 — 재생 중 Esc 뒤 세션 화면 유지 · 초점 · 넘침 0', async () => {
    fs.mkdirSync(SHOTS!, { recursive: true })
    const m: Record<string, unknown>[] = []
    for (const width of [1280, 1440]) {
      await openSession(width)
      const input = page.locator('textarea, input[type="text"]').first()
      await input.focus()
      await playing(true)
      await settle()
      await page.keyboard.press('Escape')
      await settle()
      const s = await state()
      const focus = await page.evaluate(() => ({ tag: document.activeElement?.tagName ?? null }))
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      await page.screenshot({ path: resolve(SHOTS!, `pc${width}-esc-while-playing.png`) })
      expect(s.pushes).toEqual([])
      expect(s.stops).toBe(1)
      expect(['TEXTAREA', 'INPUT']).toContain(focus.tag)
      expect(over).toBeLessThanOrEqual(0)
      expect(pageErrors).toEqual([])
      m.push({ width, pushes: s.pushes.length, stops: s.stops, focus, overflowX: over, pageErrors: pageErrors.length, appCssBytes: CSS.length })
    }
    fs.writeFileSync(resolve(SHOTS!, 'pc-measurements.json'), JSON.stringify(m, null, 2))
  })
})
