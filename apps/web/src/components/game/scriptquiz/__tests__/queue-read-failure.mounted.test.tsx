// apps/web/src/components/game/scriptquiz/__tests__/queue-read-failure.mounted.test.tsx
// 실제 ScriptQuizQueue 를 chromium 에 마운트해 읽기 실패 → 다시 불러오기 → 채워진/빈/또 실패를 본다.
// router.refresh 이중은 Next 처럼 새 서버 prop 이 올 때까지 transition 을 붙잡는다(Suspense) — window.__serve 로 응답.
// 실제 Auth · RSC · DB 요청은 0. SQ_SHOTS_DIR 을 주면 PC 1280/1440 화면과 측정값을 남긴다.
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
const SHOTS = process.env.SQ_SHOTS_DIR ? resolve(process.env.SQ_SHOTS_DIR) : null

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
export default forwardRef(function Link({ href, prefetch, ...rest }, ref) {
  return createElement('a', { ...rest, href, ref, onClick: (e) => { window.__nav.push(href); e.preventDefault() } })
})`,
  'next/image': `import { createElement } from 'react'
export default function Image({ src, alt, width, height, sizes, priority, fill, ...rest }) { return createElement('span', { ...rest, 'data-img': src }) }`,
}

// hub 는 서버 prop 을 흉내 낸다: { status:'ok', queue, hasCatalog } | { status:'unavailable', partial } —
// unavailable 에도 일부 채워진 대기열(partial)을 넘겨, 실패 화면이 그것을 새지 않는지 본다.
const ENTRY = `import { createElement as h, Suspense, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { ScriptQuizQueue } from '@/components/game/scriptquiz/ScriptQuizQueue'
window.__refreshes = 0; window.__nav = []
let setHost = null
let waiting = null
function View({ hub }) {
  return hub.status === 'ok'
    ? h(ScriptQuizQueue, { queue: hub.queue, hasCatalog: hub.hasCatalog })
    : h(ScriptQuizQueue, { queue: hub.partial, hasCatalog: true, loadFailed: true })
}
function Gate({ slot }) {
  if (!slot.done) throw slot.promise
  return h(View, { hub: slot.hub })
}
function Host({ initial }) {
  const [slot, set] = useState({ hub: initial, done: true })
  setHost = set
  return h(Suspense, { fallback: h('p', null, 'fallback') }, h(Gate, { slot }))
}
window.__router = {
  refresh() {
    window.__refreshes++
    const slot = { hub: null, done: false }
    slot.promise = new Promise((r) => { waiting = (hub) => { slot.hub = hub; slot.done = true; r() } })
    setHost(slot)
  },
  push() {}, replace() {}, prefetch() {}, back() {},
}
window.__serve = (hub) => { const w = waiting; waiting = null; w(hub) }
window.__waiting = () => waiting !== null
let root = null
window.__mount = (hub) => { if (root) root.unmount(); root = createRoot(document.getElementById('root')); flushSync(() => root.render(h(Host, { initial: hub }))) }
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
        b.onResolve({ filter: /^(next\/navigation|next\/link|next\/image)$/ }, (a) => ({ path: a.path, namespace: 'double' }))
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
  const dir = fs.mkdtempSync(join(os.tmpdir(), 'sq-css-'))
  const tokens = resolve(WEB, '../../packages/design-tokens/src').split('\\').join('/')
  const input = join(dir, 'in.css')
  fs.writeFileSync(input, fs.readFileSync(resolve(WEB, 'src/app/globals.css'), 'utf8').replaceAll('@vocaflow/design-tokens/', tokens + '/'))
  const cfg = join(dir, 'tw.config.cjs')
  const content = [resolve(WEB, 'src/components/game/scriptquiz/*.tsx'), resolve(WEB, 'src/components/ui/*.{ts,tsx}')].map((p) => p.split('\\').join('/'))
  fs.writeFileSync(cfg, `const base = require(${JSON.stringify(resolve(WEB, 'tailwind.config.ts'))});\nmodule.exports = { ...(base.default ?? base), content: ${JSON.stringify(content)} };\n`)
  const outCss = join(dir, 'out.css')
  execFileSync(process.execPath, [resolve(WEB, 'node_modules/tailwindcss/lib/cli.js'), '-c', cfg, '-i', input, '-o', outCss], { cwd: WEB, stdio: 'ignore' })
  const css = fs.readFileSync(outCss, 'utf8')
  fs.rmSync(dir, { recursive: true, force: true })
  return css
}

const CH = { chapterIdx: 2, chapterTitle: 'Chapter 2', questionCount: 8, readAt: '2026-10-20T00:00:00Z', attemptedAt: null, lastAccuracy: null }
const POPULATED = {
  books: [{ bookId: 'book-1', bookTitle: 'Pride and Prejudice', bookVLevel: 8, readChapters: [CH], confirmed: 0, nextToRead: null, unreadHidden: 3 }],
  next: { bookId: 'book-1', bookTitle: 'Pride and Prejudice', chapter: CH },
  unconfirmed: 1,
  readTotal: 1,
}
const EMPTY = { books: [], next: null, unconfirmed: 0, readTotal: 0 }
const OK = { status: 'ok', queue: POPULATED, hasCatalog: true }
const OK_EMPTY = { status: 'ok', queue: EMPTY, hasCatalog: true }
const FAIL = { status: 'unavailable', partial: POPULATED }
const CHAPTER_HREF = '/scriptquiz/play?book=book-1&ch=2'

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

type W = Window & { __refreshes: number; __nav: string[]; __mount: (r: object) => void; __serve: (r: object) => void; __waiting: () => boolean }
const mount = (r: object) => page.evaluate((x) => (window as unknown as W).__mount(x), r)
const tick = () => page.evaluate(() => new Promise((r) => setTimeout(r, 30)))
const serve = async (r: object) => { await page.evaluate((x) => (window as unknown as W).__serve(x), r); await tick() }
const refreshes = () => page.evaluate(() => (window as unknown as W).__refreshes)
const body = () => page.evaluate(() => document.body.innerText)
const hrefs = () => page.$$eval('a', (as) => as.map((a) => a.getAttribute('href')))
const retry = () => page.getByTestId('sq-queue-retry')
const domClick = () => page.evaluate(() => document.querySelector<HTMLButtonElement>('[data-testid="sq-queue-retry"]')!.click())

const focusInfo = () => page.evaluate(() => {
  const el = document.activeElement as HTMLElement
  const cs = getComputedStyle(el)
  const transparent = (c: string) => c === 'transparent' || /rgba\(.*,\s*0\)$/.test(c)
  const outline = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 && !transparent(cs.outlineColor)
  const shadow = cs.boxShadow !== 'none' && !transparent(cs.boxShadow)
  const r = el.getBoundingClientRect()
  return { tag: el.tagName, testid: el.getAttribute('data-testid'), href: el.getAttribute('href'), text: (el.textContent || '').trim(), visible: outline || shadow, h: r.height, w: r.width }
})
async function tabTo(text: string) {
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press('Tab')
    if ((await focusInfo()).text.includes(text)) return focusInfo()
  }
  throw new Error(`Tab 으로 「${text}」에 닿지 못했다`)
}

describe('ScriptQuizQueue 읽기 실패 마운트', () => {
  it('실패는 넘겨받은 일부 대기열 · 통계 · 챕터/샘플 링크 · 빈 상태 문구를 하나도 그리지 않는다', async () => {
    await mount(FAIL)
    const text = await body()
    expect(text).toContain('확인 대기열을 불러오지 못했어요')
    for (const s of ['Pride and Prejudice', '읽은 1챕터', '아직 읽은 챕터가 없어요', '준비된 챕터 퀴즈가 없어요', '읽은 챕터를 다 확인했어요', '샘플 체험', '확인 시작']) {
      expect(text).not.toContain(s)
    }
    expect(await hrefs()).toEqual(['/library/books'])
  })

  for (const [name, next, check] of [
    ['채워진 대기열', OK, async () => { expect(await hrefs()).toContain(CHAPTER_HREF); expect(await body()).toContain('읽은 1챕터 · 확인 안 한 1개') }],
    ['진짜 빈 대기열', OK_EMPTY, async () => { expect(await body()).toContain('아직 읽은 챕터가 없어요') }],
  ] as const) {
    it(`실패 → 다시 불러오기 → ${name}: refresh 1번, 진행 중 연타 무시, 새 prop 이 그대로 그려진다`, async () => {
      await mount(FAIL)
      await retry().focus()
      await page.keyboard.press('Enter')
      await page.keyboard.press('Enter')
      await domClick()
      await tick()
      expect(await page.evaluate(() => (window as unknown as W).__waiting())).toBe(true)
      expect(await retry().getAttribute('aria-disabled')).toBe('true')
      expect(await retry().getAttribute('aria-busy')).toBe('true')
      expect(await retry().textContent()).toContain('불러오는 중')
      expect((await focusInfo()).testid).toBe('sq-queue-retry')
      expect(await refreshes()).toBe(1)
      await serve(next)
      expect(await page.getByTestId('sq-queue-read-failure').count()).toBe(0)
      await check()
      expect(await refreshes()).toBe(1)
    })
  }

  it('같은 프레임 두 번 클릭 → refresh 1번', async () => {
    await mount(FAIL)
    await page.evaluate(() => { const b = document.querySelector<HTMLButtonElement>('[data-testid="sq-queue-retry"]')!; b.click(); b.click() })
    await tick()
    expect(await refreshes()).toBe(1)
    await serve(FAIL)
  })

  it('실패 → 또 실패: 정직하게 남고 다시 시도 가능, 자동 재시도 없음', async () => {
    await mount(FAIL)
    await retry().focus()
    await page.keyboard.press('Enter')
    await serve(FAIL)
    expect(await body()).toContain('다시 시도했지만 아직 불러오지 못했어요')
    expect(await hrefs()).toEqual(['/library/books'])
    expect(await retry().getAttribute('aria-disabled')).toBe('false')
    await page.evaluate(() => new Promise((r) => setTimeout(r, 300)))
    expect(await refreshes()).toBe(1)
    await page.keyboard.press('Enter')
    await serve(OK)
    expect(await hrefs()).toContain(CHAPTER_HREF)
    expect(await refreshes()).toBe(2)
  })

  it('진행 중에도 책 읽으러 가기 링크는 살아 있다', async () => {
    await mount(FAIL)
    await domClick()
    await page.getByText('책 읽으러 가기').click()
    expect(await page.evaluate(() => (window as unknown as W).__nav)).toEqual(['/library/books'])
    await serve(FAIL)
  })
})

describe('PC 1280/1440 — 키보드 · 초점 · 44px · overflow', () => {
  for (const width of [1280, 1440]) {
    it(`${width}: 실패 → Tab → Enter(진행 중) → 채워진 대기열`, async () => {
      await page.setViewportSize({ width, height: 900 })
      await page.goto(url)
      await page.waitForFunction(() => (window as unknown as { __ready?: boolean }).__ready)
      await mount(FAIL)
      if (SHOTS) await page.screenshot({ path: join(SHOTS, `pc-${width}-1-failure.png`), fullPage: true })
      const r = await tabTo('다시 불러오기')
      const escape = await tabTo('책 읽으러 가기')
      await page.keyboard.press('Shift+Tab')
      expect((await focusInfo()).testid).toBe('sq-queue-retry')
      for (const f of [r, escape]) {
        expect(f.visible).toBe(true)
        expect(f.h).toBeGreaterThanOrEqual(44)
        expect(f.w).toBeGreaterThanOrEqual(44)
      }
      if (SHOTS) await page.screenshot({ path: join(SHOTS, `pc-${width}-2-retry-focus.png`), fullPage: true })
      await page.keyboard.press('Enter')
      await tick()
      if (SHOTS) await page.screenshot({ path: join(SHOTS, `pc-${width}-3-pending.png`), fullPage: true })
      await serve(OK)
      expect(await hrefs()).toContain(CHAPTER_HREF)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(overflow).toBeLessThanOrEqual(0)
      if (SHOTS) await page.screenshot({ path: join(SHOTS, `pc-${width}-4-populated.png`), fullPage: true })
      measured[width] = { retry: r, escape, overflow, refreshes: await refreshes() }
    })
  }
})
