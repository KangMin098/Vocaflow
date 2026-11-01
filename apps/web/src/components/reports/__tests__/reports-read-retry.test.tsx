// apps/web/src/components/reports/__tests__/reports-read-retry.test.tsx
// 실제 ReportsClient 를 브라우저(chromium)에 마운트해 읽기 실패 → 다시 불러오기 → 성공/빈/실패 흐름을 본다.
// router.refresh 이중은 Next 처럼 transition 안에서 새 서버 read prop 이 올 때까지 이전 화면을 붙잡는다(Suspense).
// generateWeeklyReport 이중은 호출 수만 센다 — 실제 Auth · server action · DB 요청은 0.
// REPORTS_SHOTS_DIR 을 주면 PC 1280/1440 화면과 측정값(JSON)을 그 폴더에 남긴다.
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import { join, resolve } from 'node:path'
import type { AddressInfo } from 'node:net'
import { chromium, type Browser, type Page } from '@playwright/test'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

const WEB = resolve(__dirname, '../../../..')
const SHOTS = process.env.REPORTS_SHOTS_DIR ? resolve(process.env.REPORTS_SHOTS_DIR) : null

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
  '@/lib/learner/weekly-report': `export async function generateWeeklyReport() { window.__generate++; return { ok: true } }`,
  'next/link': `import { createElement, forwardRef } from 'react'
export default forwardRef(function Link({ href, prefetch, ...rest }, ref) {
  return createElement('a', { ...rest, href, ref, onClick: (e) => { window.__nav.push(href); e.preventDefault() } })
})`,
  'next/image': `import { createElement } from 'react'
export default function Image({ src, alt, width, height, sizes, priority, ...rest }) { return createElement('span', { ...rest, 'data-img': src }) }`,
}

// Host 가 서버 read prop 을 가진다. refresh 는 새 결과 promise 를 상태에 넣고, Gate 가 그것을 throw 해
// transition 이 끝나지 않게 한다 — window.__serve(read) 로 서버 응답을 흉내 내면 새 prop 으로 다시 그린다.
const ENTRY = `import { createElement, Suspense, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { ReportsClient } from '@/components/reports/ReportsClient'
window.__generate = 0; window.__refreshes = 0; window.__nav = []
let setHost = null
let waiting = null
function Gate({ slot }) {
  if (slot.promise && !slot.done) throw slot.promise
  return createElement(ReportsClient, { read: slot.read })
}
function Host({ initial }) {
  const [slot, set] = useState({ read: initial, done: true })
  setHost = set
  return createElement(Suspense, { fallback: createElement('p', null, 'fallback') }, createElement(Gate, { slot }))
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
window.__mount = (read) => { if (root) root.unmount(); root = createRoot(document.getElementById('root')); flushSync(() => root.render(createElement(Host, { initial: read }))) }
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
        b.onResolve({ filter: /^(next\/navigation|next\/link|next\/image|@\/lib\/learner\/weekly-report)$/ }, (a) => ({ path: a.path, namespace: 'double' }))
        b.onLoad({ filter: /.*/, namespace: 'double' }, (a) => ({ contents: DOUBLES[a.path], loader: 'jsx', resolveDir: WEB }))
        b.onResolve({ filter: /^@\// }, async (a) => b.resolve('./src/' + a.path.slice(2), { resolveDir: WEB, kind: a.kind }))
      },
    }],
  })
  const js = out.outputFiles[0].text
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><style>${css}</style></head><body style="background:var(--bg2)"><div id="root"></div><script>${js.replace(/<\/script/g, '<\\/script')}</script></body></html>`
}

/** 실제 globals.css + tailwind(이 컴포넌트 범위) — 초점 · 44px 를 실제 스타일로 잰다. */
function buildCss(): string {
  const dir = fs.mkdtempSync(join(os.tmpdir(), 'reports-css-'))
  const tokens = resolve(WEB, '../../packages/design-tokens/src').split('\\').join('/')
  const input = join(dir, 'in.css')
  fs.writeFileSync(input, fs.readFileSync(resolve(WEB, 'src/app/globals.css'), 'utf8').replaceAll('@vocaflow/design-tokens/', tokens + '/'))
  const cfg = join(dir, 'tw.config.cjs')
  const content = [resolve(WEB, 'src/components/reports/*.tsx'), resolve(WEB, 'src/components/ui/press/*.tsx')].map((p) => p.split('\\').join('/'))
  fs.writeFileSync(cfg, `const base = require(${JSON.stringify(resolve(WEB, 'tailwind.config.ts'))});\nmodule.exports = { ...(base.default ?? base), content: ${JSON.stringify(content)} };\n`)
  const outCss = join(dir, 'out.css')
  execFileSync(process.execPath, [resolve(WEB, 'node_modules/tailwindcss/lib/cli.js'), '-c', cfg, '-i', input, '-o', outCss], { cwd: WEB, stdio: 'ignore' })
  const css = fs.readFileSync(outCss, 'utf8')
  fs.rmSync(dir, { recursive: true, force: true })
  return css
}

const REPORT = { week_start: '2026-10-26', total_minutes: 95, total_words: 30, total_reviews: 120, by_module: { flashcard: 4 }, empathetic_note: null, generated_at: '2026-11-01T00:00:00Z' }
const OK = { status: 'ok', reports: [REPORT] }
const EMPTY = { status: 'ok', reports: [] }
const ERR = { status: 'error' }
const UNAUTH = { status: 'unauthenticated' }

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

type W = Window & { __generate: number; __refreshes: number; __nav: string[]; __mount: (r: object) => void; __serve: (r: object) => void; __waiting: () => boolean }
const mount = (r: object) => page.evaluate((x) => (window as unknown as W).__mount(x), r)
const serve = async (r: object) => { await page.evaluate((x) => (window as unknown as W).__serve(x), r); await tick() }
const counts = () => page.evaluate(() => { const w = window as unknown as W; return { generate: w.__generate, refreshes: w.__refreshes } })
const tick = () => page.evaluate(() => new Promise((r) => setTimeout(r, 30)))
const body = () => page.evaluate(() => document.body.innerText)
const retry = () => page.getByTestId('reports-read-retry')
const failure = () => page.getByTestId('reports-read-failure')

/** 지금 초점의 실제 크기와 보이는 표시(outline 또는 box-shadow) */
const focusInfo = () => page.evaluate(() => {
  const el = document.activeElement as HTMLElement
  const cs = getComputedStyle(el)
  const transparent = (c: string) => c === 'transparent' || /rgba\(.*,\s*0\)$/.test(c)
  const outline = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 && !transparent(cs.outlineColor)
  const shadow = cs.boxShadow !== 'none' && !transparent(cs.boxShadow)
  const r = el.getBoundingClientRect()
  return { tag: el.tagName, text: (el.textContent || '').trim(), visible: outline || shadow, outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`, h: r.height, w: r.width }
})
async function tabTo(text: string) {
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press('Tab')
    if ((await focusInfo()).text.includes(text)) return focusInfo()
  }
  throw new Error(`Tab 으로 「${text}」에 닿지 못했다`)
}

describe('ReportsClient 읽기 상태', () => {
  it('성공한 [] 만 빈 상태 — 읽기 실패 영역 없음', async () => {
    await mount(EMPTY)
    expect(await body()).toContain('아직 리포트가 없어요')
    expect(await failure().count()).toBe(0)
  })

  it('조회 실패(error)는 빈 상태가 아니라 회복 가능한 읽기 실패', async () => {
    await mount(ERR)
    const text = await body()
    expect(text).toContain('리포트를 불러오지 못했어요')
    expect(text).toContain('리포트가 없다는 뜻은 아니에요')
    expect(text).not.toContain('아직 리포트가 없어요')
    expect(await failure().getAttribute('data-status')).toBe('error')
    expect(await page.getByRole('button', { name: '이번 주 갱신' }).count()).toBe(1)
  })

  it('로그인 확인 실패는 개인 리포트 · 생성 버튼을 보이지 않고 로그인 길을 준다', async () => {
    await mount(UNAUTH)
    const text = await body()
    expect(text).toContain('로그인을 확인하지 못해')
    expect(text).not.toContain('아직 리포트가 없어요')
    expect(await page.locator('article').count()).toBe(0)
    expect(await page.getByRole('button', { name: '이번 주 갱신' }).count()).toBe(0)
    expect(await page.getByRole('link', { name: '로그인하기' }).getAttribute('href')).toBe('/login?next=/reports')
  })

  for (const [name, next, expectText] of [
    ['성공 목록', OK, '10월 26일 주'],
    ['빈 목록', EMPTY, '아직 리포트가 없어요'],
  ] as const) {
    it(`실패 → 다시 불러오기 → ${name}: 읽기만 1번 · 생성 0번, 새 prop 이 실패를 대신한다`, async () => {
      await mount(ERR)
      await retry().focus()
      await page.keyboard.press('Enter')
      await tick()
      expect(await page.evaluate(() => (window as unknown as W).__waiting())).toBe(true)
      expect(await retry().isDisabled()).toBe(true)
      expect(await retry().getAttribute('aria-busy')).toBe('true')
      expect(await retry().textContent()).toContain('불러오는 중')
      await serve(next)
      expect(await body()).toContain(expectText)
      expect(await failure().count()).toBe(0)
      expect(await counts()).toEqual({ generate: 0, refreshes: 1 })
    })
  }

  it('실패 → 다시 불러오기 → 또 실패: 실패를 그대로 말하고 다시 시도할 수 있다', async () => {
    await mount(ERR)
    await retry().click()
    await serve(ERR)
    expect(await failure().getAttribute('data-status')).toBe('error')
    expect(await retry().isDisabled()).toBe(false)
    await retry().click()
    await serve(UNAUTH)
    expect(await failure().getAttribute('data-status')).toBe('unauthenticated')
    expect(await page.locator('article').count()).toBe(0)
    expect(await counts()).toEqual({ generate: 0, refreshes: 2 })
  })

  it('같은 프레임 두 번 클릭 · 진행 중 Enter 연타 — 읽기 요청은 1번', async () => {
    await mount(ERR)
    await page.evaluate(() => { const b = document.querySelector<HTMLButtonElement>('[data-testid="reports-read-retry"]')!; b.click(); b.click() })
    await retry().focus()
    await page.keyboard.press('Enter')
    await page.keyboard.press('Enter')
    await tick()
    expect(await counts()).toEqual({ generate: 0, refreshes: 1 })
    await serve(OK)
    expect(await counts()).toEqual({ generate: 0, refreshes: 1 })
  })

  it('생성은 따로 라벨된 「이번 주 갱신」 만 부른다', async () => {
    await mount(OK)
    await page.getByRole('button', { name: '이번 주 갱신' }).click()
    await tick()
    expect(await counts()).toEqual({ generate: 1, refreshes: 1 })
  })
})

describe('PC 1280/1440 — 키보드 · 초점 · 44px', () => {
  for (const width of [1280, 1440]) {
    it(`${width}: Tab 으로 다시 불러오기 · 로그인하기에 닿고 보이는 초점 · 44px, 실패 → 성공`, async () => {
      await page.setViewportSize({ width, height: 900 })
      await page.goto(url)
      await page.waitForFunction(() => (window as unknown as { __ready?: boolean }).__ready)
      await mount(UNAUTH)
      const login = await tabTo('로그인하기')
      await mount(ERR)
      if (SHOTS) await page.screenshot({ path: join(SHOTS, `pc-${width}-1-failure.png`), fullPage: true })
      const retryFocus = await tabTo('다시 불러오기')
      expect(retryFocus.tag).toBe('BUTTON')
      for (const f of [login, retryFocus]) {
        expect(f.visible).toBe(true)
        expect(f.h).toBeGreaterThanOrEqual(44)
        expect(f.w).toBeGreaterThanOrEqual(44)
      }
      if (SHOTS) await page.screenshot({ path: join(SHOTS, `pc-${width}-2-retry-focus.png`), fullPage: true })
      await page.keyboard.press('Enter')
      await tick()
      if (SHOTS) await page.screenshot({ path: join(SHOTS, `pc-${width}-3-pending.png`), fullPage: true })
      await serve(OK)
      expect(await body()).toContain('10월 26일 주')
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(overflow).toBeLessThanOrEqual(0)
      if (SHOTS) await page.screenshot({ path: join(SHOTS, `pc-${width}-4-success.png`), fullPage: true })
      expect(await counts()).toEqual({ generate: 0, refreshes: 1 })
      measured[width] = { login, retry: retryFocus, overflow, counts: await counts() }
    })
  }
})
