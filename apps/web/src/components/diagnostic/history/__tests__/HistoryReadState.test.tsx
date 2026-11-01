// apps/web/src/components/diagnostic/history/__tests__/HistoryReadState.test.tsx
// 실제 HistoryReadState + HistoryTimeline 을 chromium 에 마운트해 읽기 실패 → 다시 불러오기 → 실패/빈/기록을 본다.
// router.refresh 이중은 Next 처럼 새 서버 prop 이 올 때까지 transition 을 붙잡는다(Suspense) — window.__serve 로 응답.
// 실제 Auth · RSC · DB 요청은 0. HISTORY_SHOTS_DIR 을 주면 PC 1280/1440 화면과 측정값을 남긴다.
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import { join, resolve } from 'node:path'
import type { AddressInfo } from 'node:net'
import { chromium, type Browser, type Page } from '@playwright/test'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

const WEB = resolve(__dirname, '../../../../..')
const SHOTS = process.env.HISTORY_SHOTS_DIR ? resolve(process.env.HISTORY_SHOTS_DIR) : null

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
}

// 페이지와 같은 모양: 돌아가기 링크 + HistoryReadState(성공이면 HistoryTimeline). read 는 서버 prop 을 흉내 낸다.
const ENTRY = `import { createElement as h, Suspense, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { HistoryReadState } from '@/components/diagnostic/history/HistoryReadState'
import { HistoryTimeline } from '@/components/diagnostic/HistoryTimeline'
window.__refreshes = 0; window.__nav = 0
let setHost = null
let waiting = null
function Page({ read }) {
  return h('div', { style: { maxWidth: '720px', margin: '0 auto', padding: '32px 16px', display: 'flex', flexDirection: 'column', gap: '20px' } },
    h('a', { href: '/diagnostic', onClick: (e) => { e.preventDefault(); window.__nav++ }, className: 'inline-flex min-h-11 items-center font-display text-[13px] font-[600] text-[var(--p)]' }, '진단으로 돌아가기'),
    h('h1', { className: 'font-editorial text-[44px] text-[var(--t1)]' }, 'V-Level 변천사'),
    h(HistoryReadState, { unavailable: read.status !== 'ok' },
      read.status === 'ok' ? h('div', { 'data-testid': 'timeline' }, h(HistoryTimeline, { snapshots: read.snapshots })) : null))
}
function Gate({ slot }) {
  if (!slot.done) throw slot.promise
  return h(Page, { read: slot.read })
}
function Host({ initial }) {
  const [slot, set] = useState({ read: initial, done: true })
  setHost = set
  return h(Suspense, { fallback: h('p', null, 'fallback') }, h(Gate, { slot }))
}
window.__router = {
  refresh() {
    window.__refreshes++
    const slot = { read: null, done: false }
    slot.promise = new Promise((r) => { waiting = (read) => { slot.read = read; slot.done = true; r() } })
    setHost(slot)
  },
  push() {}, replace() {}, prefetch() {}, back() {},
}
window.__serve = (read) => { const w = waiting; waiting = null; w(read) }
window.__waiting = () => waiting !== null
let root = null
window.__mount = (read) => { if (root) root.unmount(); root = createRoot(document.getElementById('root')); flushSync(() => root.render(h(Host, { initial: read }))) }
window.__ready = true`

async function buildHtml(css: string): Promise<string> {
  const out = await esbuild.build({
    stdin: { contents: ENTRY, resolveDir: WEB, loader: 'jsx' },
    bundle: true,
    write: false,
    format: 'iife',
    jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"development"' },
    nodePaths: [resolve(WEB, 'node_modules')],
    loader: { '.tsx': 'tsx', '.ts': 'ts' },
    plugins: [{
      name: 'doubles',
      setup(b) {
        b.onResolve({ filter: /^next\/navigation$/ }, (a) => ({ path: a.path, namespace: 'double' }))
        b.onLoad({ filter: /.*/, namespace: 'double' }, (a) => ({ contents: DOUBLES[a.path], loader: 'jsx', resolveDir: WEB }))
        b.onResolve({ filter: /^@\// }, async (a) => b.resolve('./src/' + a.path.slice(2), { resolveDir: WEB, kind: a.kind }))
      },
    }],
  })
  const js = out.outputFiles[0].text
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><style>${css}</style></head><body style="background:var(--bg2)"><div id="root"></div><script>${js.replace(/<\/script/g, '<\\/script')}</script></body></html>`
}

/** 실제 globals.css + tailwind(이 범위) — 초점 · 44px 를 실제 스타일로 잰다. */
function buildCss(): string {
  const dir = fs.mkdtempSync(join(os.tmpdir(), 'history-css-'))
  const tokens = resolve(WEB, '../../packages/design-tokens/src').split('\\').join('/')
  const input = join(dir, 'in.css')
  fs.writeFileSync(input, fs.readFileSync(resolve(WEB, 'src/app/globals.css'), 'utf8').replaceAll('@vocaflow/design-tokens/', tokens + '/'))
  const cfg = join(dir, 'tw.config.cjs')
  const content = [
    resolve(WEB, 'src/components/diagnostic/**/*.tsx'),
    resolve(WEB, 'src/components/ui/press/*.tsx'),
    join(dir, 'entry.jsx'),
  ].map((p) => p.split('\\').join('/'))
  fs.writeFileSync(join(dir, 'entry.jsx'), ENTRY)
  fs.writeFileSync(cfg, `const base = require(${JSON.stringify(resolve(WEB, 'tailwind.config.ts'))});\nmodule.exports = { ...(base.default ?? base), content: ${JSON.stringify(content)} };\n`)
  const outCss = join(dir, 'out.css')
  execFileSync(process.execPath, [resolve(WEB, 'node_modules/tailwindcss/lib/cli.js'), '-c', cfg, '-i', input, '-o', outCss], { cwd: WEB, stdio: 'ignore' })
  const css = fs.readFileSync(outCss, 'utf8')
  fs.rmSync(dir, { recursive: true, force: true })
  return css
}

const ROW = {
  id: 's1', v_level: 4, previous_v_level: 3, v_level_delta: 1, taken_reason: 'diagnostic', taken_at: '2026-10-30T00:00:00Z',
  snapshot_type: 'diagnostic', triggered_by: 'diagnostic', v_level_meta: {}, snapshot_meta: {},
}
const ROWS = { status: 'ok', snapshots: [ROW] }
const EMPTY = { status: 'ok', snapshots: [] }
const FAIL = { status: 'unavailable' }
const EMPTY_TEXT = '아직 V-Level 기록이 없어요'

let server: http.Server
let browser: Browser
let page: Page
let url = ''
let external = 0
const measured: Record<string, unknown> = {}

beforeAll(async () => {
  const html = await buildHtml(buildCss())
  server = http.createServer((_q, s) => { s.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); s.end(html) })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()))
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`
  browser = await chromium.launch()
  page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  await page.route('**/*', (r) => (r.request().url().startsWith(url) ? r.continue() : (external++, r.abort())))
}, 180_000)

afterAll(async () => {
  await browser?.close()
  server?.close()
  if (SHOTS) fs.writeFileSync(join(SHOTS, 'pc-measurements.json'), JSON.stringify(measured, null, 2))
  expect(external).toBe(0)
})

beforeEach(async () => {
  await page.goto(url)
  await page.waitForFunction(() => (window as unknown as { __ready?: boolean }).__ready)
})

type W = Window & { __refreshes: number; __nav: number; __mount: (r: object) => void; __serve: (r: object) => void; __waiting: () => boolean }
const mount = (r: object) => page.evaluate((x) => (window as unknown as W).__mount(x), r)
const tick = () => page.evaluate(() => new Promise((r) => setTimeout(r, 30)))
const serve = async (r: object) => { await page.evaluate((x) => (window as unknown as W).__serve(x), r); await tick() }
const refreshes = () => page.evaluate(() => (window as unknown as W).__refreshes)
const body = () => page.evaluate(() => document.body.innerText)
const retry = () => page.getByTestId('history-read-retry')
const failure = () => page.getByTestId('history-read-failure')

const focusInfo = () => page.evaluate(() => {
  const el = document.activeElement as HTMLElement
  const cs = getComputedStyle(el)
  const transparent = (c: string) => c === 'transparent' || /rgba\(.*,\s*0\)$/.test(c)
  const outline = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 && !transparent(cs.outlineColor)
  const shadow = cs.boxShadow !== 'none' && !transparent(cs.boxShadow)
  const r = el.getBoundingClientRect()
  return { tag: el.tagName, testid: el.getAttribute('data-testid'), text: (el.textContent || '').trim(), visible: outline || shadow, outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`, h: r.height, w: r.width }
})
async function tabTo(text: string) {
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press('Tab')
    if ((await focusInfo()).text.includes(text)) return focusInfo()
  }
  throw new Error(`Tab 으로 「${text}」에 닿지 못했다`)
}

describe('HistoryReadState 마운트', () => {
  it('실패는 빈 기록 · 다시 진단 안내 없이 일반 읽기 실패', async () => {
    await mount(FAIL)
    const text = await body()
    expect(text).toContain('진단 기록을 불러오지 못했어요')
    expect(text).not.toContain(EMPTY_TEXT)
    expect(text).not.toContain('진단을 완료하면')
    expect(await page.getByTestId('timeline').count()).toBe(0)
  })

  for (const [name, next, check] of [
    ['기록', ROWS, async () => { expect(await page.getByTestId('timeline').count()).toBe(1); expect(await body()).not.toContain(EMPTY_TEXT) }],
    ['빈 기록', EMPTY, async () => { expect(await body()).toContain(EMPTY_TEXT) }],
  ] as const) {
    it(`실패 → 다시 불러오기 → ${name}: refresh 1번, 진행 중 연타 무시, 새 prop 이 대신하고 초점은 상태 문장`, async () => {
      await mount(FAIL)
      await retry().focus()
      await page.keyboard.press('Enter')
      await page.keyboard.press('Enter')
      // aria-disabled 버튼 — Playwright click 은 기다리기만 하므로 실제 DOM click 을 직접 보낸다
      await page.evaluate(() => document.querySelector<HTMLButtonElement>('[data-testid="history-read-retry"]')!.click())
      await tick()
      expect(await page.evaluate(() => (window as unknown as W).__waiting())).toBe(true)
      expect(await retry().getAttribute('aria-disabled')).toBe('true')
      expect(await retry().getAttribute('aria-busy')).toBe('true')
      expect((await focusInfo()).testid).toBe('history-read-retry')
      expect(await refreshes()).toBe(1)
      await serve(next)
      expect(await failure().count()).toBe(0)
      await check()
      expect((await focusInfo()).testid).toBe('history-read-status')
      expect(await refreshes()).toBe(1)
    })
  }

  it('같은 프레임 두 번 클릭 → refresh 1번', async () => {
    await mount(FAIL)
    await page.evaluate(() => { const b = document.querySelector<HTMLButtonElement>('[data-testid="history-read-retry"]')!; b.click(); b.click() })
    await tick()
    expect(await refreshes()).toBe(1)
    await serve(FAIL)
  })

  it('실패 → 또 실패: 실패를 그대로, 초점 유지, 다시 시도 가능', async () => {
    await mount(FAIL)
    await retry().focus()
    await page.keyboard.press('Enter')
    await serve(FAIL)
    expect(await body()).toContain('다시 시도했지만 아직 불러오지 못했어요')
    expect(await body()).not.toContain(EMPTY_TEXT)
    expect((await focusInfo()).testid).toBe('history-read-retry')
    expect(await retry().getAttribute('aria-disabled')).toBe('false')
    await page.keyboard.press('Enter')
    await serve(ROWS)
    expect(await page.getByTestId('timeline').count()).toBe(1)
    expect(await refreshes()).toBe(2)
  })

  it('진행 중에도 돌아가기 링크는 살아 있다', async () => {
    await mount(FAIL)
    await retry().click()
    await page.getByText('진단으로 돌아가기').click()
    expect(await page.evaluate(() => (window as unknown as W).__nav)).toBe(1)
    await serve(FAIL)
  })
})

describe('PC 1280/1440 — 키보드 · 초점 · 44px · overflow', () => {
  for (const width of [1280, 1440]) {
    it(`${width}: 실패 → Tab → Enter → 기록`, async () => {
      await page.setViewportSize({ width, height: 900 })
      await page.goto(url)
      await page.waitForFunction(() => (window as unknown as { __ready?: boolean }).__ready)
      await mount(FAIL)
      if (SHOTS) await page.screenshot({ path: join(SHOTS, `pc-${width}-1-failure.png`), fullPage: true })
      const back = await tabTo('진단으로 돌아가기')
      const r = await tabTo('다시 불러오기')
      for (const f of [back, r]) {
        expect(f.visible).toBe(true)
        expect(f.h).toBeGreaterThanOrEqual(44)
        expect(f.w).toBeGreaterThanOrEqual(44)
      }
      if (SHOTS) await page.screenshot({ path: join(SHOTS, `pc-${width}-2-retry-focus.png`), fullPage: true })
      await page.keyboard.press('Enter')
      await tick()
      if (SHOTS) await page.screenshot({ path: join(SHOTS, `pc-${width}-3-pending.png`), fullPage: true })
      await serve(ROWS)
      const status = await focusInfo()
      expect(status.testid).toBe('history-read-status')
      expect(status.visible).toBe(true)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(overflow).toBeLessThanOrEqual(0)
      if (SHOTS) await page.screenshot({ path: join(SHOTS, `pc-${width}-4-recovered.png`), fullPage: true })
      measured[width] = { back, retry: r, status, overflow, refreshes: await refreshes() }
    })
  }
})
