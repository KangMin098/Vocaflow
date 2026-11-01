// apps/web/src/components/dictation/__tests__/hub-recent-resume.test.tsx
// T-0364 — 실제 DictationHubClient 를 브라우저(chromium)에 마운트해 최근 목록의 행별 「이어서」를 본다.
// 라우터 · next/link · 세션 시작(useDictationSession) · 이 기기 캐시(storage)는 이중 — 실제 Auth · DB 요청 0.
// 시작 · 저장 호출은 이중이 센다(0 이어야 한다). HUB_CSS(빌드한 앱 CSS) · HUB_SHOTS 를 주면 PC 1280 · 1440 을 찍는다.
import { createRequire } from 'node:module'
import fs from 'node:fs'
import http from 'node:http'
import { resolve } from 'node:path'
import type { AddressInfo } from 'node:net'
import { chromium, type Browser, type Page } from '@playwright/test'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

const WEB = resolve(__dirname, '../../../..')
const HUB = resolve(WEB, 'src/components/dictation/DictationHubClient.tsx')
const CSS = process.env.HUB_CSS ? fs.readFileSync(resolve(process.env.HUB_CSS), 'utf8') : ''
const SHOTS = process.env.HUB_SHOTS ? resolve(process.env.HUB_SHOTS) : null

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
  'next/navigation': `export function useRouter() { return window.__router }`,
  'next/link': `import { createElement, forwardRef } from 'react'
export default forwardRef(function Link({ href, prefetch, ...rest }, ref) { return createElement('a', { ...rest, href, ref, onClick: (e) => { e.preventDefault(); window.__navs.push(href) } }) })`,
  '@/hooks/dictation/useDictationSession': `export class DictationStartError extends Error {}
export async function createDictationSession() { window.__starts++; throw new Error('double: start not allowed') }`,
  '@/lib/dictation/storage': `export function getResumableSession() { return undefined }
export function saveSession() { window.__saves++; return false }`,
}

const ROWS = [
  { id: 'sess-a', title: '세션 A 미완주', sourceKind: 'text', avgAccuracy: 80, completedItems: 2, totalItems: 5, completedAt: null, startedAt: '2026-11-01T03:00:00Z', canResume: true },
  { id: 'sess-b', title: '세션 B 미완주 아주 긴 제목이 들어가도 줄이 넘치지 않아야 한다 — The quick brown fox jumps over the lazy dog again and again', sourceKind: 'book', avgAccuracy: null, completedItems: 0, totalItems: 8, completedAt: null, startedAt: '2026-11-01T02:00:00Z', canResume: true },
  { id: 'sess-c', title: '세션 C 완주', sourceKind: 'daily', avgAccuracy: 95, completedItems: 5, totalItems: 5, completedAt: '2026-11-01T01:30:00Z', startedAt: '2026-11-01T01:00:00Z', canResume: false },
  { id: 'sess-d', title: '세션 D 옛 형식', sourceKind: 'custom', avgAccuracy: 60, completedItems: 1, totalItems: 4, completedAt: null, startedAt: '2026-10-01T00:00:00Z', canResume: false },
]
const DATA = {
  overview: { streak: 1, span: 6, weeklyAccuracy: 82, totalSentences: 12, totalSessions: 4, bestAccuracy: 95 },
  catalog: { books: [], scripts: [], sets: [] },
  weakness: [],
  recent: ROWS,
  daily: null,
  resumeSessionId: 'sess-a',
  failed: false,
}

const ENTRY = `import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { DictationHubClient } from '__hub__'
window.__navs = []; window.__pushes = []; window.__starts = 0; window.__saves = 0
window.__router = { push: (d) => window.__pushes.push(d), replace() {}, refresh() {}, prefetch() {}, back() {} }
window.__mount = (data) => { const root = createRoot(document.getElementById('root')); flushSync(() => root.render(createElement(DictationHubClient, { data, viewerId: 'u-1' }))) }
window.__ready = true`

async function buildHarness(): Promise<string> {
  const out = await esbuild.build({
    stdin: { contents: ENTRY, resolveDir: WEB, loader: 'jsx' },
    bundle: true,
    write: false,
    format: 'iife',
    jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"development"' },
    // 허브의 하위 모듈이 다른 process.env 값을 읽는다 — 브라우저에는 process 가 없다(빈 env 로 둔다)
    banner: { js: 'var process = { env: { NODE_ENV: "development" } };' },
    nodePaths: [resolve(WEB, 'node_modules')],
    loader: { '.tsx': 'tsx', '.ts': 'ts' },
    plugins: [{
      name: 'doubles',
      setup(b) {
        b.onResolve({ filter: /^__hub__$/ }, () => ({ path: HUB }))
        b.onResolve({ filter: /^(next\/navigation|next\/link|@\/hooks\/dictation\/useDictationSession|@\/lib\/dictation\/storage)$/ }, (a) => ({ path: a.path, namespace: 'double' }))
        b.onLoad({ filter: /.*/, namespace: 'double' }, (a) => ({ contents: DOUBLES[a.path]!, loader: 'jsx', resolveDir: WEB }))
        b.onResolve({ filter: /^@\// }, async (a) => b.resolve('./src/' + a.path.slice(2), { resolveDir: WEB, kind: a.kind }))
      },
    }],
  })
  const js = out.outputFiles[0]!.text
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><style>${CSS}</style></head><body><div id="root"></div><script>${js.replace(/<\/script/g, '<\\/script')}</script></body></html>`
}

let server: http.Server
let browser: Browser
let page: Page
let url = ''
let external = 0
const pageErrors: string[] = []

type W = Window & { __ready?: boolean; __navs: string[]; __pushes: string[]; __starts: number; __saves: number; __mount: (d: unknown) => void }
const counters = () => page.evaluate(() => { const w = window as unknown as W; return { navs: [...w.__navs], pushes: [...w.__pushes], starts: w.__starts, saves: w.__saves } })
const recentList = () => page.locator('section:has(h2:text("최근 받아쓰기")) ul')
const row = (title: string) => recentList().locator('li', { hasText: title })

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
  await page.evaluate((d) => (window as unknown as W).__mount(d), DATA)
})

describe('받아쓰기 허브 — 최근 목록에서 고른 미완주 세션으로 이어 간다', () => {
  it('A · B 는 자기 세션 URL · C 는 결과 그대로 · D 는 이어하기 없음 · 맨 위 이어하기 그대로', async () => {
    expect(await row('세션 A').getByRole('link', { name: /이어서/ }).getAttribute('href')).toBe('/dictate/session?sessionId=sess-a')
    expect(await row('세션 B').getByRole('link', { name: /이어서/ }).getAttribute('href')).toBe('/dictate/session?sessionId=sess-b')
    expect(await row('세션 C').getByRole('link').count()).toBe(1)
    expect(await row('세션 C').getByRole('link').getAttribute('href')).toBe('/dictate/results?sessionId=sess-c')
    expect(await row('세션 D').getByRole('link').count()).toBe(0)
    expect(await row('세션 D').textContent()).toContain('진행 중 · 1/4문장')
    // 행 순서 그대로
    const titles = await recentList().locator('li p.truncate').allTextContents()
    expect(titles.map((t) => t.slice(0, 4))).toEqual(['세션 A', '세션 B', '세션 C', '세션 D'])
    // 맨 위 전역 이어하기는 여전히 가장 최근(A) 하나
    const top = page.getByRole('link', { name: /풀던 받아쓰기가 남아 있어요/ })
    expect(await top.getAttribute('href')).toBe('/dictate/session?sessionId=sess-a')
    expect(await counters()).toEqual({ navs: [], pushes: [], starts: 0, saves: 0 })
  })

  it('키보드로 더 오래된 B 를 고르면 B 로만 이동 — 시작 · 저장 0', async () => {
    const b = row('세션 B').getByRole('link', { name: /이어서/ })
    await b.focus()
    expect(await page.evaluate(() => document.activeElement?.getAttribute('href'))).toBe('/dictate/session?sessionId=sess-b')
    await page.keyboard.press('Enter')
    expect(await counters()).toEqual({ navs: ['/dictate/session?sessionId=sess-b'], pushes: [], starts: 0, saves: 0 })
  })

  it('이어서 링크는 44px 이상 · 초점 표시 · 이름에 제목이 들어간다', async () => {
    const a = row('세션 A').getByRole('link', { name: /이어서/ })
    expect(await a.getAttribute('aria-label')).toBe('세션 A 미완주 이어서 풀기')
    const cls = (await a.getAttribute('class')) ?? ''
    expect(cls).toContain('min-h-[44px]')
    expect(cls).toContain('focus-visible:ring-2')
    if (CSS) {
      const box = (await a.boundingBox())!
      expect(box.height).toBeGreaterThanOrEqual(44)
      expect(box.width).toBeGreaterThanOrEqual(44)
    }
  })

  it.skipIf(!CSS)('긴 제목에도 가로 넘침 없음 · 이어서 링크가 행 안에 있다(1280 · 1440)', async () => {
    for (const width of [1280, 1440]) {
      await page.setViewportSize({ width, height: 900 })
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      expect(over).toBeLessThanOrEqual(0)
      const li = (await row('세션 B').boundingBox())!
      const link = (await row('세션 B').getByRole('link', { name: /이어서/ }).boundingBox())!
      expect(link.x + link.width).toBeLessThanOrEqual(li.x + li.width + 0.5)
    }
  })

  it.skipIf(!SHOTS)('PC 1280 · 1440 — B 에 키보드 초점', async () => {
    fs.mkdirSync(SHOTS!, { recursive: true })
    for (const width of [1280, 1440]) {
      await page.setViewportSize({ width, height: 900 })
      const b = row('세션 B').getByRole('link', { name: /이어서/ })
      await page.keyboard.press('Tab')
      await b.focus()
      await b.scrollIntoViewIfNeeded()
      await page.screenshot({ path: resolve(SHOTS!, `pc${width}-recent-row-b-focus.png`) })
    }
    expect(await counters()).toEqual({ navs: [], pushes: [], starts: 0, saves: 0 })
  })
})
