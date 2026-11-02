// apps/web/src/components/library/reader/__tests__/word-lookup-retry-focus.test.tsx
// T-0461 — 낱말 뜻 창의 「뜻 다시 불러오기」: 누른 단추가 사라져도 키보드 초점이 <body> 로 떨어지지 않고 창 안에 남는다.
//   실제 WordLookupPopover 를 esbuild 로 묶어 127.0.0.1 정적 서버 + Playwright chromium 에 마운트한다.
//   대역: @/lib/library/reader-queries(lookupWord — 호출마다 테스트가 풀거나 거부) · @/lib/supabase/client. 실제 Auth · DB · 네트워크 없음.
//   LOOKUP_CSS(앱 CSS) · LOOKUP_SHOTS(저장 폴더)를 주면 PC 1280 · 1440 을 찍는다.
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import type { AddressInfo } from 'node:net'
import type { Browser, Page } from '@playwright/test'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

const here = path.dirname(fileURLToPath(import.meta.url))
const web = path.resolve(here, '../../../../..')
const req = createRequire(path.join(web, 'package.json'))
const { chromium } = req('@playwright/test') as typeof import('@playwright/test')
const esbuild = createRequire(req.resolve('vite'))('esbuild') as {
  build: (o: Record<string, unknown>) => Promise<{ outputFiles: { text: string }[] }>
}
const CSS = process.env.LOOKUP_CSS ? fs.readFileSync(path.resolve(process.env.LOOKUP_CSS), 'utf8') : ''
const SHOTS = process.env.LOOKUP_SHOTS ? path.resolve(process.env.LOOKUP_SHOTS) : null

const DOUBLES: Record<string, string> = {
  '@/lib/library/reader-queries': `const w = window
w.__lookups = []
export function lookupWord(_client, surface) {
  return new Promise((resolve, reject) => { w.__lookups.push({ surface, resolve, reject }) })
}`,
  '@/lib/supabase/client': `export function createClient() { return {} }`,
}

const ENTRY = `import { createElement, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { WordLookupPopover } from '__popover__'
window.__closes = []
const rect = { left: 200, top: 120, right: 260, bottom: 140, width: 60, height: 20, x: 200, y: 120, toJSON() {} }
let setSurface = null
function Host({ nonmodal }) {
  const [surface, set] = useState('resilient')
  setSurface = set
  return createElement('div', null,
    createElement('button', { type: 'button', id: 'opener' }, 'opener'),
    createElement('p', null, 'Some reading text before the popover.'),
    createElement(WordLookupPopover, { surface, anchorRect: rect, onClose: (r) => window.__closes.push(r), desktopLearner: true, nonmodalFocus: nonmodal }))
}
let root = null
window.__mount = (nonmodal) => { root = createRoot(document.getElementById('root')); flushSync(() => root.render(createElement(Host, { nonmodal }))) }
window.__setSurface = (s) => flushSync(() => setSurface(s))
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
        b.onResolve({ filter: /^__popover__$/ }, () => ({ path: path.join(web, 'src/components/library/reader/WordLookupPopover.tsx') }))
        b.onResolve({ filter: new RegExp(`^(${names})$`) }, (a) => ({ path: a.path, namespace: 'double' }))
        b.onLoad({ filter: /.*/, namespace: 'double' }, (a) => ({ contents: DOUBLES[a.path]!, loader: 'jsx', resolveDir: web }))
        b.onResolve({ filter: /^@\// }, (a) => b.resolve('./src/' + a.path.slice(2), { resolveDir: web, kind: a.kind }))
      },
    }],
  })
  const js = out.outputFiles[0]!.text
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><style>${CSS}</style></head><body><div id="root"></div><script>${js.replace(/<\/script/g, '<\\/script')}</script></body></html>`
}

const found = (surface: string, meaning: string) => ({
  found: true, surface, resolvedWord: surface, meaningKo: meaning, pos: 'adjective', cefrLevel: 'B2', vLevel: 6, exampleEn: null,
  matchVia: 'direct', wordRegister: null, collocations: null, exampleKo: null, derived: null, synonyms: null, antonyms: null, lang: 'en',
})

type Pending = { surface: string; resolve: (v: unknown) => void; reject: (e: unknown) => void }
type W = Window & { __ready?: boolean; __mount: (n: boolean) => void; __setSurface: (s: string) => void; __lookups: Pending[]; __closes: string[] }
let server: http.Server
let browser: Browser
let page: Page
let url = ''
let external = 0
const errors: string[] = []

const settle = () => page.waitForTimeout(30)
const mount = async (nonmodal: boolean) => {
  await page.goto(url)
  await page.waitForFunction(() => (window as unknown as W).__ready, undefined, { timeout: 10_000 }).catch(() => { throw new Error('not ready: ' + errors.join(' | ')) })
  await page.evaluate((n) => (window as unknown as W).__mount(n), nonmodal)
  await settle()
}
const reject = async (i: number) => { await page.evaluate((j) => (window as unknown as W).__lookups[j]!.reject(new Error('lookupWord failed: timeout')), i); await settle() }
const resolve = async (i: number, v: unknown) => { await page.evaluate(([j, x]) => (window as unknown as W).__lookups[j as number]!.resolve(x), [i, v] as const); await settle() }
const lookups = () => page.evaluate(() => (window as unknown as W).__lookups.map((l) => l.surface))
const active = () => page.evaluate(() => {
  const a = document.activeElement as HTMLElement | null
  return a === document.body ? 'body' : a?.getAttribute('role') === 'dialog' ? 'dialog' : a?.closest('[role="dialog"]') ? 'inside' : a?.id || a?.tagName || 'none'
})
const retryBtn = () => page.getByRole('button', { name: /뜻 다시 불러오기/ })
/** 실패 화면까지: 열기 → 첫 조회 거부 */
const toFailed = async (nonmodal: boolean) => {
  await mount(nonmodal)
  await reject(0)
  expect(await retryBtn().count()).toBe(1)
}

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

describe('WordLookupPopover — 뜻 다시 불러오기 뒤 키보드 초점(비모달)', () => {
  it('(a) 실패 → 「뜻 다시 불러오기」 Enter → 단추가 사라져도 초점은 창(body 아님) · 창은 열린 채', async () => {
    await toFailed(true)
    if (SHOTS) for (const w of [1280, 1440]) {
      await page.setViewportSize({ width: w, height: 900 })
      await retryBtn().focus()
      await page.screenshot({ path: path.join(SHOTS, `lookup-failed-retry-focus-${w}.png`), fullPage: true })
    }
    await page.setViewportSize({ width: 1280, height: 900 })
    await retryBtn().focus()
    await page.keyboard.press('Enter')
    await settle()
    expect(await lookups()).toEqual(['resilient', 'resilient'])
    // 효과 안의 상태 갱신은 다음 렌더에 반영된다 — 「찾는 중…」이 그려질 때까지 기다린다
    await page.locator('[role="dialog"]').getByText('찾는 중…').waitFor({ timeout: 2000 })
    expect(await active()).toBe('dialog')
    expect(await page.evaluate(() => (window as unknown as W).__closes)).toEqual([])
  })

  it('(b) 다시 읽기가 풀리면 뜻이 보이고 초점은 창 안 · Tab 이 창 안 조작(발음 · 닫기)에 닿는다', async () => {
    await toFailed(true)
    await retryBtn().focus()
    await page.keyboard.press('Enter')
    await settle()
    await resolve(1, found('resilient', '회복력 있는'))
    expect(await page.getByText('회복력 있는').count()).toBeGreaterThan(0)
    expect(await active()).toBe('dialog')
    await page.keyboard.press('Tab')
    expect(await active()).toBe('inside')
    if (CSS) {
      const focused = page.locator(':focus')
      const ring = await focused.evaluate((el) => { const c = getComputedStyle(el); return `${c.boxShadow}|${c.outlineStyle}` })
      expect(ring).not.toBe('none|none')
    }
    if (SHOTS) for (const w of [1280, 1440]) {
      await page.setViewportSize({ width: w, height: 900 })
      await settle()
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
      await page.screenshot({ path: path.join(SHOTS, `lookup-after-retry-${w}.png`), fullPage: true })
    }
  })

  it('(c) 다시 불러오기 뒤 Escape → onClose(escape) 정확히 1회', async () => {
    await toFailed(true)
    await retryBtn().focus()
    await page.keyboard.press('Enter')
    await settle()
    await page.keyboard.press('Escape')
    await settle()
    expect(await page.evaluate(() => (window as unknown as W).__closes)).toEqual(['escape'])
  })
})

describe('대조 — 그대로인 것', () => {
  it('(d) 비모달이 아니면 창은 초점 대상이 아니다(tabindex 없음) · 다시 불러오기는 그대로 다시 읽는다', async () => {
    await toFailed(false)
    expect(await page.locator('[role="dialog"]').getAttribute('tabindex')).toBeNull()
    await retryBtn().click()
    await settle()
    expect(await lookups()).toEqual(['resilient', 'resilient'])
    expect(await active()).not.toBe('dialog')
    expect(await page.evaluate(() => (window as unknown as W).__closes)).toEqual([])
  })

  it('(e) 다시 읽는 중 낱말이 바뀌면 옛 낱말의 늦은 결과는 보이지 않는다', async () => {
    await toFailed(true)
    await retryBtn().focus()
    await page.keyboard.press('Enter')
    await settle()
    await page.evaluate(() => (window as unknown as W).__setSurface('brave'))
    await settle()
    expect(await lookups()).toEqual(['resilient', 'resilient', 'brave'])
    await resolve(1, found('resilient', '회복력 있는'))
    expect(await page.getByText('회복력 있는').count()).toBe(0)
    await resolve(2, found('brave', '용감한'))
    expect(await page.getByText('용감한').count()).toBeGreaterThan(0)
  })
})
