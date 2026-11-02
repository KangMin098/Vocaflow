// apps/web/src/components/dictation/__tests__/results-missed-lookup-return.journey.test.ts
// T-0394 — 실제 결과 화면(DictationResultsClient)의 놓친 낱말 링크 → 실제 WordVault SessionFrame → 닫기(클릭 · Enter) / Esc →
//   원래 결과(sessionId)와 원래 from 으로 **실제 도착**하는지 chromium 에서 본다(주소창 변경 + 결과 화면 다시 렌더).
//   앱 CSS(globals.css + tailwind.config.ts) 를 컴파일해 싣고 PC 1280 · 1440 에서 돈다.
//   대역(경계)만: next/navigation · next/link(history 기반 최소 라우터) · Auth 원천(StoryAuthSourceContext) · DB(readDictationSessionDetail · createClient).
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import type { Browser, Page } from '@playwright/test'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const here = path.dirname(fileURLToPath(import.meta.url))
const web = path.resolve(here, '../../../..')
const req = createRequire(path.join(web, 'package.json'))
const { chromium } = req('@playwright/test') as typeof import('@playwright/test')
const esbuild = createRequire(req.resolve('vite'))('esbuild') as {
  build: (o: Record<string, unknown>) => Promise<unknown>
}

// 최소 라우터 — push/replace 는 history 를 실제로 바꾸고 구독자를 다시 렌더한다
const NAV_DOUBLE = `
import { useSyncExternalStore } from 'react'
const subs = new Set()
const emit = () => subs.forEach((f) => f())
window.addEventListener('popstate', emit)
const sub = (f) => { subs.add(f); return () => subs.delete(f) }
const loc = () => location.pathname + location.search
export const navigate = (h, replace) => { history[replace ? 'replaceState' : 'pushState'](null, '', h); emit() }
export const useLocationKey = () => useSyncExternalStore(sub, loc)
export const usePathname = () => { useLocationKey(); return location.pathname }
export const useSearchParams = () => { const k = useLocationKey(); return new URLSearchParams(k.split('?')[1] ?? '') }
const router = { push: (h) => navigate(h), replace: (h) => navigate(h, true), prefetch: () => {}, back: () => history.back(), refresh: () => {} }
export const useRouter = () => router
`
const LINK_DOUBLE = `
import { createElement } from 'react'
import { navigate } from 'next/navigation'
export default function Link({ href, prefetch, replace, scroll, children, onClick, ...rest }) {
  return createElement('a', { href, ...rest, onClick: (e) => {
    onClick?.(e)
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return
    e.preventDefault(); navigate(href, replace)
  } }, children)
}
`
// DB 대역 — 요청한 sessionId 의 저장된 결과(주인 user-a)
const PERSIST_DOUBLE = `
export async function readDictationSessionDetail(_c, id) {
  ;(globalThis.__reads ??= []).push(id)
  return { status: 'ok', detail: {
    session: { id, title: 'T', sourceKind: 'text', avgAccuracy: 50, completedItems: 1, totalItems: 1,
      completedAt: '2026-11-02T00:00:00Z', startedAt: '2026-11-02T00:00:00Z', totalHints: 0, durationMs: 1000, longestPerfectWords: 0,
      textId: 't1', sharedSetId: null, chapterIdx: null, userId: 'user-a' },
    attempts: [{ itemIdx: 0, expected: 'Sentence is here.', userInput: 'typed', accuracy: 50, hintsUsed: 0, replayCount: 0,
      skipped: false, wordResults: [], errorTags: [], targetWords: ['drought'], targetHits: [] }],
  } }
}
`
const SUPABASE_DOUBLE = `export const createClient = () => ({ auth: { onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }), getUser: async () => ({ data: { user: { id: 'user-a' } } }) } })`
const NULL_DOUBLE = `export const useNextAction = () => null; export const NextActionCard = () => null`
const ENTRY = `
import { createRoot } from 'react-dom/client'
import { useLocationKey } from 'next/navigation'
import { StoryAuthSourceContext } from '@/components/library/story/use-story-auth-guard'
import { DictationResultsClient } from '@/components/dictation/DictationResultsClient'
import { SessionFrame } from '@/components/layout/SessionFrame'
const auth = { subscribe: () => () => {}, currentUserId: async () => 'user-a', testOnlyKnownUserId: () => 'user-a' }
function App() {
  const k = useLocationKey()
  const p = k.split('?')[0]
  if (p === '/dictate/results') return <main data-testid="results-page" key={k}><DictationResultsClient /></main>
  if (p === '/wordvault/browse') return <SessionFrame key={k}><p data-testid="vault">vault</p></SessionFrame>
  return <p data-testid="elsewhere">{k}</p>
}
createRoot(document.getElementById('root')).render(<StoryAuthSourceContext.Provider value={auth}><App /></StoryAuthSourceContext.Provider>)
`

const RESULT = '/dictate/results?sessionId=sess-a&from=%2Ftext%2Ft1%3Fmode%3Dread'
const UPSTREAM = '/text/t1?mode=read'
let browser: Browser
let server: http.Server
let origin = ''
let cssBytes = 0

beforeAll(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 't0394j-'))
  const files: Record<string, string> = {
    'nav.tsx': NAV_DOUBLE, 'link.tsx': LINK_DOUBLE, 'persist.ts': PERSIST_DOUBLE,
    'supabase.ts': SUPABASE_DOUBLE, 'null.ts': NULL_DOUBLE, 'entry.tsx': ENTRY,
  }
  for (const [n, c] of Object.entries(files)) fs.writeFileSync(path.join(dir, n), c)
  // 실제 앱 CSS — globals.css 를 tailwind.config.ts 로 컴파일
  const cli = req.resolve('tailwindcss/lib/cli.js')
  // globals.css 의 패키지 @import 만 실제 design-tokens 경로로 바꾼 사본(내용은 그대로)
  const tokens = path.join(web, '../../packages/design-tokens/src/').split(path.sep).join('/')
  const input = fs.readFileSync(path.join(web, 'src/app/globals.css'), 'utf8').split('@vocaflow/design-tokens/').join(tokens)
  fs.writeFileSync(path.join(dir, 'globals.input.css'), input)
  execFileSync(process.execPath, [cli, '-c', path.join(web, 'tailwind.config.ts'), '-i', path.join(dir, 'globals.input.css'), '-o', path.join(dir, 'app.css')], { cwd: web, stdio: 'pipe' })
  cssBytes = fs.statSync(path.join(dir, 'app.css')).size
  const swap: Record<string, string> = {
    'next/navigation': 'nav.tsx', 'next/link': 'link.tsx', '@/lib/dictation/persist': 'persist.ts',
    '@/lib/supabase/client': 'supabase.ts', '@/lib/recommend/use-next-action': 'null.ts', '@/components/recommend/NextActionCard': 'null.ts',
  }
  await esbuild.build({
    entryPoints: [path.join(dir, 'entry.tsx')], bundle: true, outfile: path.join(dir, 'app.js'), format: 'esm', jsx: 'automatic', logLevel: 'error',
    banner: { js: 'globalThis.process ??= { env: {} };' },
    define: { 'process.env.NODE_ENV': '"development"' },
    nodePaths: [path.join(web, 'node_modules')], loader: { '.css': 'empty' },
    alias: { '@': path.join(web, 'src') },
    plugins: [{ name: 'doubles', setup(b: { onResolve: (o: { filter: RegExp }, f: (a: { path: string }) => { path: string } | undefined) => void }) {
      b.onResolve({ filter: /^(next\/navigation|next\/link|@\/lib\/dictation\/persist|@\/lib\/supabase\/client|@\/lib\/recommend\/use-next-action|@\/components\/recommend\/NextActionCard)$/ }, (a) => ({ path: path.join(dir, swap[a.path]) }))
    } }],
  })
  const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><link rel="stylesheet" href="/app.css"></head><body><div id="root"></div><script type="module" src="/app.js"></script></body></html>`
  server = http.createServer((q, s) => {
    const p = new URL(q.url ?? '/', 'http://x').pathname
    if (p === '/app.js' || p === '/app.css') {
      s.writeHead(200, { 'content-type': p.endsWith('.js') ? 'text/javascript' : 'text/css' })
      return void fs.createReadStream(path.join(dir, p.slice(1))).pipe(s)
    }
    s.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
    s.end(html)
  })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  origin = `http://127.0.0.1:${(server.address() as { port: number }).port}`
  browser = await chromium.launch()
}, 300_000)

afterAll(async () => {
  await browser?.close()
  server?.close()
})

const here_ = (page: Page) => page.evaluate(() => location.pathname + location.search)

async function journey(width: number, close: 'click' | 'enter' | 'escape') {
  const page = await browser.newPage({ viewport: { width, height: 900 } })
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(`${origin}${RESULT}`)
  const link = page.getByTestId('missed-word-vault-link').first()
  await link.waitFor({ timeout: 15_000 })
  // 앱 CSS 가 실제로 적용됐는지(본문 글꼴 · 링크 상자)
  const styled = await page.evaluate(() => ({ sheets: document.styleSheets.length, font: getComputedStyle(document.body).fontFamily }))
  const box = await link.boundingBox()
  await link.click()
  await page.getByTestId('vault').waitFor({ timeout: 10_000 })
  const vaultUrl = await here_(page)
  const vault = new URL(vaultUrl, 'http://x')
  const closeBtn = page.locator('a[aria-label^="세션 닫기"]')
  await closeBtn.waitFor()
  if (close === 'click') await closeBtn.click()
  else if (close === 'enter') { await closeBtn.focus(); await page.keyboard.press('Enter') }
  else await page.keyboard.press('Escape')
  await page.getByTestId('results-page').waitFor({ timeout: 10_000 })
  await page.getByTestId('missed-word-vault-link').first().waitFor({ timeout: 10_000 })
  const back = await here_(page)
  const reads = await page.evaluate(() => (globalThis as unknown as { __reads?: string[] }).__reads ?? [])
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  await page.close()
  return { vaultPath: vault.pathname, vaultQ: vault.searchParams.get('q'), vaultFrom: vault.searchParams.get('from'), back, reads, errors, styled, linkBox: box, overflow }
}

describe('결과 놓친 낱말 → WordVault SessionFrame → 닫기 → 원래 결과 도착(chromium · 앱 CSS)', () => {
  const rows: unknown[] = []
  for (const width of [1280, 1440]) {
    for (const close of ['click', 'enter', 'escape'] as const) {
      it(`PC ${width} · ${close}`, async () => {
        const r = await journey(width, close)
        rows.push({ width, close, ...r })
        expect(r.vaultPath).toBe('/wordvault/browse')
        expect(r.vaultQ).toBe('drought')
        expect(r.vaultFrom).toBe(RESULT)
        expect(r.back).toBe(RESULT)
        expect(new URLSearchParams(r.back.split('?')[1]).get('sessionId')).toBe('sess-a')
        expect(new URLSearchParams(r.back.split('?')[1]).get('from')).toBe(UPSTREAM)
        expect(r.reads).toEqual(['sess-a', 'sess-a'])
        expect(r.errors).toEqual([])
        expect(r.styled.sheets).toBeGreaterThan(0)
        expect(cssBytes).toBeGreaterThan(10_000)
        expect(r.overflow).toBeLessThanOrEqual(0)
      }, 90_000)
    }
  }
  afterAll(() => {
    const out = process.env.T0394_JOURNEY_OUT
    if (out) fs.writeFileSync(out, JSON.stringify({ cssBytes, rows }, null, 2))
  })
})
