// apps/web/src/components/hub/portal/__tests__/portal-article-start-failure.test.tsx
// T-0493 — /hub 「새로 발행된 글」 행: 학습 시작 서버 동작이 거절돼도 끝없는 로딩이 아니라 안내(role=alert) + 다시 누를 수 있음,
//   빠른 두 번 누름은 동작 1회. 기존 { ok:false } 안내 · 성공 이동은 그대로.
// 실제 PortalArticles 를 chromium 에 마운트한다. 선언한 대역: @/lib/articles/start-learning(호출 기록 · 테스트가 응답) ·
//   next/navigation(이동 기록) · @/lib/analytics/client(기록만). 실제 Auth · DB 0, 외부 요청 0.
// HUB_CSS · HUB_SHOTS 를 주면 PC 1280 · 1440 을 찍고 잰다.
import { createRequire } from 'node:module'
import fs from 'node:fs'
import http from 'node:http'
import { resolve } from 'node:path'
import type { AddressInfo } from 'node:net'
import { chromium, type Browser, type Page } from '@playwright/test'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

const WEB = resolve(__dirname, '../../../../..')
const SRC = resolve(WEB, 'src/components/hub/portal/PortalArticles.tsx')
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
  '@/lib/articles/start-learning': `export function startArticleLearning(id) { return new Promise((resolve, reject) => { window.__calls.push({ id, resolve, reject }) }) }`,
  'next/navigation': `export function useRouter() { return { push: (u) => window.__nav.push(u), replace() {}, refresh() {}, prefetch() {}, back() {} } }`,
  '@/lib/analytics/client': `export function track(e) { window.__track.push(e.name) }`,
}

const ENTRY = `import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { PortalArticles } from '__src__'
window.__calls = []; window.__nav = []; window.__track = []
const articles = [
  { id: 'a1', title: 'How Cities Learn to Breathe', cefr: 'B1', minutes: 4 },
  { id: 'a2', title: 'The Quiet Science of Sleep', cefr: 'B2', minutes: 6 },
]
window.__mount = () => {
  const root = createRoot(document.getElementById('root'))
  flushSync(() => root.render(createElement('main', { style: { maxWidth: '720px', margin: '40px auto', padding: '0 24px' } }, createElement(PortalArticles, { articles }))))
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
        b.onResolve({ filter: /^__src__$/ }, () => ({ path: SRC }))
        b.onResolve({ filter: /^(@\/lib\/articles\/start-learning|next\/navigation|@\/lib\/analytics\/client)$/ }, (a) => ({ path: a.path, namespace: 'double' }))
        b.onLoad({ filter: /.*/, namespace: 'double' }, (a) => ({ contents: DOUBLES[a.path]!, loader: 'jsx', resolveDir: WEB }))
        b.onResolve({ filter: /^@\// }, async (a) => b.resolve('./src/' + a.path.slice(2), { resolveDir: WEB, kind: a.kind }))
      },
    }],
  })
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><style>${CSS}</style></head><body><div id="root"></div><script>${out.outputFiles[0]!.text.replace(/<\/script/g, '<\\/script')}</script></body></html>`
}

type Call = { id: string; resolve: (v: unknown) => void; reject: (e: unknown) => void }
type W = Window & { __calls: Call[]; __nav: string[]; __track: string[]; __mount: () => void; __ready?: boolean }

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
const calls = () => page.evaluate(() => (window as unknown as W).__calls.map((c) => c.id))
const nav = () => page.evaluate(() => [...(window as unknown as W).__nav])
const settle = async (i: number, how: 'resolve' | 'reject', v?: unknown) => {
  await page.evaluate(([j, h, x]) => {
    const c = (window as unknown as W).__calls[j as number]!
    if (h === 'reject') c.reject(new Error('Failed to fetch'))
    else c.resolve(x)
  }, [i, how, v] as const)
  await tick()
}
const row = () => page.getByRole('button', { name: /How Cities Learn to Breathe/ })
const alerts = () => page.locator('[role="alert"]')

describe('/hub 새로 발행된 글 — 학습 시작 실패 (T-0493)', () => {
  it('(a) 반례: 동작 거절 → 안내 role=alert · 행 다시 활성 · 다시 누르면 두 번째 호출', async () => {
    await row().click()
    await tick()
    expect(await calls()).toEqual(['a1'])
    expect(await row().isDisabled()).toBe(true)
    await settle(0, 'reject')
    expect(await alerts().count()).toBe(1)
    expect(await alerts().first().innerText()).toContain('글을 열지 못했어요')
    expect(await row().isDisabled()).toBe(false)
    expect(await nav()).toEqual([])
    await row().click()
    await tick()
    expect(await calls()).toEqual(['a1', 'a1'])
    await settle(1, 'resolve', { ok: true, textId: 't1' })
    expect(await nav()).toEqual(['/text/t1?mode=read'])
  })

  it('(a) 반례: 성공인데 textId 가 비면 이동하지 않고 같은 안내', async () => {
    await row().click()
    await tick()
    await settle(0, 'resolve', { ok: true, textId: '' })
    expect(await nav()).toEqual([])
    expect(await alerts().count()).toBe(1)
    expect(await row().isDisabled()).toBe(false)
  })

  it('(b) 대조: { ok:false, error } → 그 문구 그대로 · 다시 활성', async () => {
    await row().click()
    await tick()
    await settle(0, 'resolve', { ok: false, error: '아직 학습할 수 없는 스크립트예요' })
    expect(await alerts().first().innerText()).toBe('아직 학습할 수 없는 스크립트예요')
    expect(await row().isDisabled()).toBe(false)
  })

  it('(b) 대조: { ok:true } → 이동 1회 · 안내 없음', async () => {
    await row().click()
    await tick()
    await settle(0, 'resolve', { ok: true, textId: 't9' })
    expect(await nav()).toEqual(['/text/t9?mode=read'])
    expect(await alerts().count()).toBe(0)
  })

  it('(c) 기다리는 동안 빠른 두 번 누름 → 동작 1회', async () => {
    await row().evaluate((el: HTMLElement) => { el.click(); el.click() })
    await tick()
    expect(await calls()).toEqual(['a1'])
    expect(pageErrors).toEqual([])
  })

  it.skipIf(!SHOTS)('PC 1280 · 1440 — 거절 뒤 안내 · 다시 초점 · 64px · 가로 넘침 0', async () => {
    fs.mkdirSync(SHOTS!, { recursive: true })
    const m: Record<string, unknown>[] = []
    for (const width of [1280, 1440]) {
      await fresh(width)
      await row().focus()
      await page.keyboard.press('Enter')
      await tick()
      await settle(0, 'reject')
      await row().focus()
      const box = (await row().boundingBox())!
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      const ring = await page.evaluate(() => {
        const a = document.activeElement as HTMLElement
        const cs = getComputedStyle(a)
        return { focusVisible: a.matches(':focus-visible'), outlineStyle: cs.outlineStyle, outlineWidth: cs.outlineWidth }
      })
      expect(await alerts().count()).toBe(1)
      expect(box.height).toBeGreaterThanOrEqual(44)
      expect(over).toBeLessThanOrEqual(0)
      expect(ring.focusVisible && ring.outlineStyle !== 'none').toBe(true)
      expect(pageErrors).toEqual([])
      m.push({ width, alert_count: 1, row_h: box.height, overflow_x: over, focus_ring: ring, page_errors: pageErrors.length, app_css_bytes: CSS.length })
      await page.screenshot({ path: resolve(SHOTS!, `pc${width}-start-rejected-alert-focus.png`) })
    }
    fs.writeFileSync(resolve(SHOTS!, 'pc-measurements.json'), JSON.stringify(m, null, 2))
  })
})
