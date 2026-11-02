// apps/web/src/components/dictation/__tests__/setup-auth-read.test.tsx
// T-0474 — 받아쓰기 설정: 누구인지 확인하지 못한 인증 오류(세션 없음이 아님)를 비로그인으로 진행하지 않고 실패 화면(「다시 시도」)으로 보낸다.
//   실제 DictationSetupClient 를 esbuild 로 묶어 127.0.0.1 정적 서버 + Playwright chromium 에 마운트한다.
//   대역: next/navigation · next/link · Supabase 클라이언트(getUser 응답을 테스트가 차례로 정한다) · 자료 해석 2종(호출 인자 기록) ·
//   개요 조회 · 세션 생성 · 신원 확인(same). 실제 Auth · DB · 네트워크 없음.
//   SETUP_CSS(앱 CSS) · SETUP_SHOTS(저장 폴더)를 주면 PC 1280 · 1440 을 찍는다.
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import type { AddressInfo } from 'node:net'
import type { Browser, Page } from '@playwright/test'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

const here = path.dirname(fileURLToPath(import.meta.url))
const web = path.resolve(here, '../../../..')
const req = createRequire(path.join(web, 'package.json'))
const { chromium } = req('@playwright/test') as typeof import('@playwright/test')
const esbuild = createRequire(req.resolve('vite'))('esbuild') as {
  build: (o: Record<string, unknown>) => Promise<{ outputFiles: { text: string }[] }>
}
const CSS = process.env.SETUP_CSS ? fs.readFileSync(path.resolve(process.env.SETUP_CSS), 'utf8') : ''
const SHOTS = process.env.SETUP_SHOTS ? path.resolve(process.env.SETUP_SHOTS) : null

const SOURCE = `{ kind: 'text', title: 'T', subtitle: '', cefr: 'B1', textId: 't-1', sentences: [
  { text: 'The gull did not move.', targetWords: [], targetForms: {} },
  { text: 'The tide came in fast.', targetWords: [], targetForms: {} } ] }`

const DOUBLES: Record<string, string> = {
  'next/navigation': `const w = window
const router = { push: (h) => w.__pushes.push(h), replace: (h) => w.__pushes.push(h), refresh() {}, prefetch() {}, back() {} }
export function useRouter() { return router }
export function useSearchParams() { return new URLSearchParams(w.__search) }
export function usePathname() { return '/dictate/setup' }`,
  'next/link': `import { createElement } from 'react'
export default function Link({ href, children, prefetch, ...rest }) { return createElement('a', { href, ...rest }, children) }`,
  // getUser 응답은 테스트가 차례로 준다(window.__auth 배열의 앞에서 하나씩 · 다 쓰면 마지막 것)
  '@/lib/supabase/client': `const w = window
export function createClient() {
  return {
    auth: { getUser: async () => { w.__authCalls += 1; const a = w.__auth.length > 1 ? w.__auth.shift() : w.__auth[0]; return a } },
    from() { const c = {}; for (const m of ['select','eq','order','limit','in','is','not','maybeSingle','single']) c[m] = () => c; return c },
    rpc: async () => ({ data: null, error: null }),
  }
}`,
  '@/lib/dictation/source': `const w = window
export async function resolveDictationSource(_c, opts) { w.__resolves.push({ kind: 'source', userId: opts.userId }); return ${SOURCE} }
export function allowsChunking() { return true }
export function countWords(s) { return s.split(/\\s+/).filter(Boolean).length }
export function spanBand() { return { lo: 3, hi: 12 } }
export function pickBySpan(items, n) { return items.slice(0, n) }`,
  '@/lib/dictation/retry-missed': `const w = window
export async function resolveMissedRetrySource(_c, userId) { w.__resolves.push({ kind: 'missed', userId }); return userId ? ${SOURCE} : null }`,
  '@/lib/dictation/persist': `export async function fetchDictationOverview() { return { streak: 0, span: 0, weeklyAccuracy: null, totalSentences: 0, totalSessions: 0, bestAccuracy: null } }`,
  '@/hooks/dictation/useDictationSession': `export class DictationStartError extends Error { constructor(r) { super(r); this.reason = r } }
export async function createDictationSession() { window.__creates += 1; return { id: 's-1' } }`,
  '@/components/library/story/use-story-auth-guard': `export function useStoryAuthGuard() { return { guard: { status: 'same' }, status: 'same' } }`,
}

const ENTRY = `import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { DictationSetupClient } from '__setup__'
window.__pushes = []; window.__resolves = []; window.__authCalls = 0; window.__creates = 0; window.__search = ''; window.__auth = []
window.__mount = (search, auth) => {
  window.__search = search; window.__auth = auth
  const root = createRoot(document.getElementById('root'))
  flushSync(() => root.render(createElement(DictationSetupClient)))
}
window.__ready = true`

async function buildHtml(): Promise<string> {
  const names = Object.keys(DOUBLES).map((k) => k.replace(/[/@.-]/g, (c) => `\\${c}`)).join('|')
  const out = await esbuild.build({
    stdin: { contents: ENTRY, resolveDir: web, loader: 'jsx' },
    bundle: true,
    write: false,
    format: 'iife',
    jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"development"' },
    banner: { js: 'var process = { env: { NODE_ENV: "development" } };' },
    nodePaths: [path.join(web, 'node_modules')],
    loader: { '.tsx': 'tsx', '.ts': 'ts', '.svg': 'dataurl', '.png': 'dataurl', '.webp': 'dataurl' },
    plugins: [{
      name: 'doubles',
      setup(b: {
        onResolve(o: { filter: RegExp }, cb: (a: { path: string; kind: string }) => unknown): void
        onLoad(o: { filter: RegExp; namespace: string }, cb: (a: { path: string }) => unknown): void
        resolve(p: string, o: { resolveDir: string; kind: string }): Promise<unknown>
      }) {
        b.onResolve({ filter: /^__setup__$/ }, () => ({ path: path.join(web, 'src/components/dictation/DictationSetupClient.tsx') }))
        b.onResolve({ filter: new RegExp(`^(${names})$`) }, (a) => ({ path: a.path, namespace: 'double' }))
        b.onLoad({ filter: /.*/, namespace: 'double' }, (a) => ({ contents: DOUBLES[a.path]!, loader: 'jsx', resolveDir: web }))
        b.onResolve({ filter: /^@\// }, (a) => b.resolve('./src/' + a.path.slice(2), { resolveDir: web, kind: a.kind }))
      },
    }],
  })
  const js = out.outputFiles[0]!.text
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><style>${CSS}</style></head><body><div id="root"></div><script>${js.replace(/<\/script/g, '<\\/script')}</script></body></html>`
}

const RETRYABLE = { data: { user: null }, error: { name: 'AuthRetryableFetchError', message: 'Failed to fetch', status: 0 } }
const MISSING = { data: { user: null }, error: { name: 'AuthSessionMissingError', message: 'Auth session missing!' } }
const SIGNED_IN = { data: { user: { id: 'u-1' } }, error: null }

type W = Window & { __ready?: boolean; __mount: (s: string, a: unknown[]) => void; __resolves: Array<{ kind: string; userId: string | null }>; __authCalls: number; __creates: number; __pushes: string[] }
let server: http.Server
let browser: Browser
let page: Page
let url = ''
let external = 0
const errors: string[] = []

const mount = async (search: string, auth: unknown[]) => {
  await page.goto(url)
  await page.waitForFunction(() => (window as unknown as W).__ready, undefined, { timeout: 10_000 }).catch(() => { throw new Error('not ready: ' + errors.join(' | ')) })
  await page.evaluate(([s, a]) => (window as unknown as W).__mount(s as string, a as unknown[]), [search, auth] as const)
  await page.waitForTimeout(60)
}
const resolves = () => page.evaluate(() => (window as unknown as W).__resolves)
const failedAlert = () => page.getByText('지금은 이 자료를 불러오지 못했어요')
const retryBtn = () => page.getByRole('button', { name: '다시 시도' })

beforeAll(async () => {
  const html = await buildHtml()
  server = http.createServer((_q, s) => { s.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); s.end(html) })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()))
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`
  browser = await chromium.launch()
  page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.route('**/*', (r) => (r.request().url().startsWith(url) ? r.continue() : (external++, r.abort())))
}, 120_000)

afterAll(async () => {
  await browser?.close()
  server?.close()
  expect(external).toBe(0)
})

beforeEach(async () => {
  await page.setViewportSize({ width: 1280, height: 900 })
})

describe('DictationSetupClient — 인증 확인 오류는 비로그인이 아니다', () => {
  it('(a) 틀린 문항 다시(?retry=missed) · 인증 오류 → 실패 화면 「다시 시도」(「다시 받아쓸 문항이 없어요」 아님) · 자료 해석 0', async () => {
    await mount('retry=missed', [RETRYABLE])
    expect(await failedAlert().count()).toBe(1)
    expect(await page.getByText('다시 받아쓸 문항이 없어요').count()).toBe(0)
    expect(await retryBtn().count()).toBe(1)
    expect(await resolves()).toEqual([])
  })

  it('(b) 글 자료(?text=) · 인증 오류 → 실패 화면 · 손님(userId null)으로 자료를 만들거나 시작하지 않는다', async () => {
    await mount('text=t-1', [RETRYABLE])
    expect(await failedAlert().count()).toBe(1)
    expect(await resolves()).toEqual([])
    expect(await page.evaluate(() => (window as unknown as W).__creates)).toBe(0)
  })

  it('(c) 「다시 시도」 키보드 Enter → 다시 확인(로그인 확인됨) → 본인 자료로 준비 · 44px · 초점 표시 · 넘침 없음', async () => {
    await mount('retry=missed', [RETRYABLE, SIGNED_IN])
    for (const w of [1280, 1440]) {
      await page.setViewportSize({ width: w, height: 900 })
      await page.waitForTimeout(20)
      await retryBtn().focus()
      expect(await retryBtn().evaluate((el) => el === document.activeElement)).toBe(true)
      if (CSS) {
        expect((await retryBtn().boundingBox())!.height).toBeGreaterThanOrEqual(44)
        const ring = await retryBtn().evaluate((el) => { const c = getComputedStyle(el); return `${c.boxShadow}|${c.outlineStyle}` })
        expect(ring).not.toBe('none|none')
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
      }
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `dictation-setup-auth-failed-${w}.png`), fullPage: true })
    }
    await page.setViewportSize({ width: 1280, height: 900 })
    await retryBtn().focus()
    await page.keyboard.press('Enter')
    await page.waitForTimeout(80)
    expect(await page.evaluate(() => (window as unknown as W).__authCalls)).toBe(2)
    expect(await resolves()).toEqual([{ kind: 'missed', userId: 'u-1' }])
    expect(await failedAlert().count()).toBe(0)
  })
})

describe('대조 — 세션이 없을 뿐이면 기존 흐름', () => {
  it('(d) AuthSessionMissingError → 실패 화면 없음 · 글 자료는 손님(userId null)으로 그대로 준비 · 틀린 문항 다시는 기존 「없어요」', async () => {
    await mount('text=t-1', [MISSING])
    expect(await failedAlert().count()).toBe(0)
    expect(await resolves()).toEqual([{ kind: 'source', userId: null }])
    await mount('retry=missed', [MISSING])
    expect(await failedAlert().count()).toBe(0)
    expect(await page.getByText('다시 받아쓸 문항이 없어요').count()).toBe(1)
  })

  it('로그인 확인됨 → 본인 자료로 바로 준비(인증 1회)', async () => {
    await mount('text=t-1', [SIGNED_IN])
    expect(await failedAlert().count()).toBe(0)
    expect(await resolves()).toEqual([{ kind: 'source', userId: 'u-1' }])
    expect(await page.evaluate(() => (window as unknown as W).__authCalls)).toBe(1)
  })
})
