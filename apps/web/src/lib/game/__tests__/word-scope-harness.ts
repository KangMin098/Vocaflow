// apps/web/src/lib/game/__tests__/word-scope-harness.ts
//
// T-0397 시험 하네스 — 실제 useGameWordScope · due-words · scope-resource · scoped-words 를 그대로 두고,
//   브라우저 Supabase 클라이언트(getUser · from/rpc 체인) · 라우터 · 브리핑 · 세션 기록기 · 게임 화면만 명시적 이중(double)으로 바꿔
//   chromium 에 마운트한다. 실제 Auth · DB 요청 0. 같은 하네스로 WordBlitz 페이지와 공용 스캐폴드(GamePlayScaffold)를 띄운다.
//   *_SRC 환경변수로 기준 커밋의 원본 파일을 넣으면 같은 시나리오로 기준선을 잰다.
import { createRequire } from 'node:module'
import fs from 'node:fs'
import http from 'node:http'
import { resolve } from 'node:path'
import type { AddressInfo } from 'node:net'
import { chromium, type Browser, type Page } from '@playwright/test'

export const WEB = resolve(__dirname, '../../../..')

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

/** 기준선 대체 — 원본 경로 → 대체 파일 */
const OVERRIDES: Record<string, string | undefined> = {
  'src/lib/game/use-word-scope.ts': process.env.SCOPE_SRC,
  'src/lib/game/due-words.ts': process.env.DUE_SRC,
  'src/app/(app)/play/wordblitz/page.tsx': process.env.WORDBLITZ_SRC,
}

const DOUBLES: Record<string, string> = {
  'next/navigation': `export function useRouter() { return window.__router }
export function useSearchParams() { return new URLSearchParams(window.__search || '') }`,
  'next/dynamic': `import { createElement } from 'react'
export default function dynamic() { return function Dyn(p) { window.__games.push({ words: p.wordPool ? p.wordPool.map((w) => w.en) : null }); return createElement('div', { 'data-testid': 'game' }, 'GAME') } }`,
  // 브라우저 Supabase — getUser 와 모든 from(...)/rpc(...) 체인은 이름 붙은 대기 약속이 된다(시험이 끝낸다)
  '@/lib/supabase/client': `function chain(name) {
  let d = null
  const p = new Proxy(function () {}, { get(_t, k) {
    if (k === 'then') { if (!d) d = window.__defer(name); return d.then.bind(d) }
    return () => p
  } })
  return p
}
export function createClient() {
  window.__log.push('createClient')
  return { auth: { getUser: () => window.__defer('getUser') }, from: (t) => chain('from:' + t), rpc: (f) => chain('rpc:' + f) }
}`,
  '@/components/game/brief/InGameBrief': `export default function InGameBrief() { return null }
export function useBriefGate() { return { phase: 'ready' } }`,
  '@/components/game/_shared/PauseControl': `export function GamePauseControl() { return null }`,
  '@/lib/game/use-session-recorder': `export function useGameSessionRecorder({ scope }) {
  window.__recorded.push({ demo: scope.demo, viewerId: scope.viewerId, kind: scope.kind, title: scope.title, subtitle: scope.subtitle, readFailed: scope.readFailed })
  return { status: 'same', flush() {}, countCorrect() {}, countWrong() {}, result: async () => ({ ok: false }), active: () => true }
}`,
  '@/components/game/GameIdentityNotice': `import { createElement } from 'react'
export function GameIdentityNotice(p) { return createElement('div', { 'data-testid': 'identity' }, p.status) }`,
  '@/components/layout/ResourceContext': `import { createElement } from 'react'
export function ResourceContext(p) { return createElement('div', { 'data-testid': 'resource', 'data-resource': JSON.stringify(p.resource) }) }`,
  '@/components/game/wordblitz/WordBlitzUI': `import { createElement } from 'react'
export function WordBlitzLoading(p) { return createElement('div', { 'data-testid': 'loading' }, p.message) }`,
  // next/dynamic 이중이 실제 게임 대신 표식을 그리지만, esbuild 는 import() 대상도 묶는다 — 묶이지 않게 빈 모듈로
  '@/components/game/wordblitz/WordBlitzGame': `export function WordBlitzGame() { return null }`,
  '@/components/game/_shared/gamekit': `import { createElement } from 'react'
export function GameLoading(p) { return createElement('div', { 'data-testid': 'loading' }, p.message) }
export function NotEnoughWords(p) { return createElement('div', { 'data-testid': 'not-enough' }, 'need ' + p.need) }`,
}

/**
 * realFrame — 공용 소비자의 **보이는** 결과까지 잰다(T-0397 최종 수렴): ResourceContext 이중을 빼고 실제 ResourceContext 를
 * 실제 SessionFrame(풀스크린 스캐폴드 경로 /play/cascade) 안에 마운트한다. 기본값(false)은 기존 시험과 같은 번들이다.
 */
const FRAME_DOUBLES: Record<string, string> = {
  'next/navigation': `export function useRouter() { return window.__router }
export function useSearchParams() { return new URLSearchParams(window.__search || '') }
export function usePathname() { return '/play/cascade' }`,
  'next/link': `import { createElement, forwardRef } from 'react'
export default forwardRef(function Link({ href, children, prefetch, ...rest }, ref) { return createElement('a', { ...rest, ref, href: typeof href === 'string' ? href : '#' }, children) })`,
}

const ENTRY = `import { createElement, StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import WordBlitzPage from '@/app/(app)/play/wordblitz/page'
import { GamePlayScaffold } from '@/lib/game/play-scaffold'
window.__log = []; window.__pending = []; window.__games = []; window.__recorded = []; window.__pushed = []; window.__rendered = []
window.__router = { push: (u) => window.__pushed.push(u), replace() {}, refresh() {}, prefetch() {}, back() {} }
window.__defer = (name) => new Promise((resolve, reject) => { window.__log.push(name); window.__pending.push({ name, resolve, reject }) })
let root = null
window.__mount = (which, strict, minWords) => {
  root = createRoot(document.getElementById('root'))
  const inner = which === 'wordblitz'
    ? createElement(WordBlitzPage)
    : createElement(GamePlayScaffold, { module: 'synonym-shuffle', label: 'Scaffold', minWords, render: (a) => { window.__rendered.push({ words: a.wordPool ? a.wordPool.map((w) => w.en) : null }); return createElement('div', { 'data-testid': 'scaffold-game' }, 'SCAFFOLD') } })
  const el = __FRAME__ ? createElement(SessionFrame, null, inner) : inner
  flushSync(() => root.render(strict ? createElement(StrictMode, null, el) : el))
}
window.__unmount = () => { flushSync(() => root.unmount()); root = null }
window.__ready = true`

export async function buildHarness(css = '', opts: { realFrame?: boolean } = {}): Promise<string> {
  const doubles: Record<string, string> = { ...DOUBLES }
  let entry = ENTRY.replace('__FRAME__', 'false')
  if (opts.realFrame) {
    delete doubles['@/components/layout/ResourceContext']
    Object.assign(doubles, FRAME_DOUBLES)
    entry = "import { SessionFrame } from '@/components/layout/SessionFrame'\n" + ENTRY.replace('__FRAME__', 'true')
  }
  const out = await esbuild.build({
    stdin: { contents: entry, resolveDir: WEB, loader: 'jsx' },
    bundle: true,
    write: false,
    format: 'iife',
    jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"development"', 'process.env.NEXT_PUBLIC_SUPABASE_URL': '""', 'process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY': '""' },
    nodePaths: [resolve(WEB, 'node_modules')],
    loader: { '.tsx': 'tsx', '.ts': 'ts' },
    plugins: [{
      name: 'doubles',
      setup(b) {
        const names = Object.keys(doubles).map((n) => n.replace(/[/.@]/g, (c) => '\\' + c)).join('|')
        b.onResolve({ filter: new RegExp(`^(${names})$`) }, (a) => ({ path: a.path, namespace: 'double' }))
        b.onLoad({ filter: /.*/, namespace: 'double' }, (a) => ({ contents: doubles[a.path], loader: 'jsx', resolveDir: WEB }))
        b.onResolve({ filter: /^@\// }, async (a) => {
          const rel = 'src/' + a.path.slice(2)
          for (const [orig, sub] of Object.entries(OVERRIDES)) {
            if (sub && (rel === orig || rel + '.ts' === orig || rel + '.tsx' === orig)) return { path: resolve(sub) }
          }
          return b.resolve('./' + rel, { resolveDir: WEB, kind: a.kind })
        })
      },
    }],
  })
  const js = out.outputFiles[0].text
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><style>${css}</style></head><body><div id="root"></div><script>${js.replace(/<\/script/g, '<\\/script')}</script></body></html>`
}

export interface Harness {
  page: Page
  origin: string
  external: () => number
  close: () => Promise<void>
}

export async function startHarness(css = '', opts: { realFrame?: boolean } = {}): Promise<Harness> {
  const html = await buildHarness(css, opts)
  const server = http.createServer((_q, s) => { s.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); s.end(html) })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()))
  const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  const browser: Browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  let external = 0
  await page.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : (external++, r.abort())))
  return { page, origin, external: () => external, close: async () => { await browser.close(); server.close() } }
}

export function readCss(): string {
  return process.env.APP_CSS ? fs.readFileSync(resolve(process.env.APP_CSS), 'utf8') : ''
}

type W = Window & {
  __ready?: boolean
  __log: string[]
  __pending: Array<{ name: string; resolve: (v: unknown) => void; reject: (e: unknown) => void }>
  __games: Array<{ words: string[] | null }>
  __rendered: Array<{ words: string[] | null }>
  __recorded: Array<Record<string, unknown>>
  __search: string
  __mount: (which: string, strict?: boolean, minWords?: number) => void
  __unmount: () => void
}

export function driver(page: Page, origin: string) {
  const tick = () => page.evaluate(() => new Promise((r) => setTimeout(r, 30)))
  return {
    tick,
    async open(which: 'wordblitz' | 'scaffold', search = '', strict = false, minWords = 4) {
      await page.goto(`${origin}/play`)
      await page.waitForFunction(() => (window as unknown as W).__ready)
      await page.evaluate(([s, w, st, m]) => { (window as unknown as W).__search = s as string; (window as unknown as W).__mount(w as string, st as boolean, m as number) }, [search, which, strict, minWords] as const)
      await tick()
    },
    log: () => page.evaluate(() => [...(window as unknown as W).__log]),
    games: () => page.evaluate(() => (window as unknown as W).__games.map((g) => ({ ...g }))),
    rendered: () => page.evaluate(() => (window as unknown as W).__rendered.map((g) => ({ ...g }))),
    recorded: () => page.evaluate(() => (window as unknown as W).__recorded.map((g) => ({ ...g }))),
    unmount: () => page.evaluate(() => (window as unknown as W).__unmount()),
    async settle(name: string, how: { value?: unknown; reject?: string }, nth = 0) {
      await page.evaluate(([n, h, k]) => {
        const all = (window as unknown as W).__pending.filter((p) => p.name === n)
        const p = all[k as number]
        if (!p) throw new Error('no pending ' + n + ' #' + k)
        if ((h as { reject?: string }).reject) p.reject(new Error((h as { reject: string }).reject))
        else p.resolve((h as { value: unknown }).value)
      }, [name, how, nth] as const)
      await tick()
    },
    count: async (name: string) => (await page.evaluate(() => [...(window as unknown as W).__log])).filter((x) => x === name).length,
  }
}

export const USER_A = 'aaaaaaaa-0000-4000-8000-00000000000a'
export const USER_B = 'bbbbbbbb-0000-4000-8000-00000000000b'
export const userOk = (id: string) => ({ value: { data: { user: { id } }, error: null } })
export const sessionMissing = { value: { data: { user: null }, error: { name: 'AuthSessionMissingError', message: 'Auth session missing!', status: 400 } } }
export const authOutage = { value: { data: { user: null }, error: { name: 'AuthRetryableFetchError', message: 'Failed to fetch', status: 0 } } }
export const readError = { value: { data: null, error: { message: 'upstream timeout', code: 'PGRST' } } }
export function rows(prefix: string, n: number) {
  return { value: { data: Array.from({ length: n }, (_, i) => ({ word: `${prefix}${i}`, lemma: null, meaning: `뜻${i}`, example_sentence: null, pronunciation: null, pos: null })), error: null } }
}
export const noForms = { value: { data: [], error: null } }
