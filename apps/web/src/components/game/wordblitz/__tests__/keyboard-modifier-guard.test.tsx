// apps/web/src/components/game/wordblitz/__tests__/keyboard-modifier-guard.test.tsx
// T-0476 — WordBlitz 숫자 키 답하기는 맨 숫자만이다. Ctrl/⌘/Alt+숫자(브라우저 탭 전환 등) · 자동 반복 · 한글 조합 중은
//   채점 기록(onCorrect/onWrong)을 만들지 않고, 브라우저 동작도 막지 않는다(defaultPrevented false).
// 실제 WordBlitzGame 을 chromium 에 마운트하고 실제 KeyboardEvent 를 window 에 보낸다. 대역은 next/link 하나.
// 실제 Auth · DB 0, 외부 요청 0. WBZ_CSS · WBZ_SHOTS 를 주면 PC 1280 · 1440 증거(Ctrl+2 뒤 같은 문항)를 찍는다.
import { createRequire } from 'node:module'
import fs from 'node:fs'
import http from 'node:http'
import { resolve } from 'node:path'
import type { AddressInfo } from 'node:net'
import { chromium, type Browser, type Page } from '@playwright/test'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

const WEB = resolve(__dirname, '../../../../..')
const SRC = resolve(WEB, 'src/components/game/wordblitz/WordBlitzGame.tsx')
const CSS = process.env.WBZ_CSS ? fs.readFileSync(resolve(process.env.WBZ_CSS), 'utf8') : ''
const SHOTS = process.env.WBZ_SHOTS ? resolve(process.env.WBZ_SHOTS) : null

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
  'next/link': `import { createElement, forwardRef } from 'react'
export default forwardRef(function Link({ href, prefetch, ...rest }, ref) { return createElement('a', { ...rest, href, ref }) })`,
}

const POOL = Array.from({ length: 12 }, (_, i) => ({
  en: ['apple', 'harbor', 'courage', 'balance', 'reduce', 'develop', 'ability', 'judgment', 'inclined', 'reserved', 'advantage', 'consequence'][i],
  ko: ['사과', '항구', '용기', '균형', '줄이다', '발전시키다', '능력', '판단', '경향이 있는', '내성적인', '이점', '결과'][i],
  pos: 'n',
}))

const ENTRY = `import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { WordBlitzGame } from '__src__'
window.__graded = []
const pool = ${JSON.stringify(POOL)}
window.__mount = () => {
  const root = createRoot(document.getElementById('root'))
  flushSync(() => root.render(createElement(WordBlitzGame, {
    wordPool: pool,
    enableSpeech: false,
    onCorrect: (w) => window.__graded.push('correct:' + w.en),
    onWrong: (w) => window.__graded.push('wrong:' + w.en),
  })))
}
window.__key = (init) => {
  const e = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init })
  window.dispatchEvent(e)
  return e.defaultPrevented
}
window.__ready = true`

async function buildHarness(): Promise<string> {
  const out = await esbuild.build({
    stdin: { contents: ENTRY, resolveDir: WEB, loader: 'jsx' },
    bundle: true, write: false, format: 'iife', jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"development"' },
    banner: { js: 'var process = { env: { NODE_ENV: "development" } };' },
    nodePaths: [resolve(WEB, 'node_modules')],
    loader: { '.tsx': 'tsx', '.ts': 'ts', '.css': 'empty', '.mp3': 'empty', '.ogg': 'empty', '.wav': 'empty' },
    plugins: [{
      name: 'doubles',
      setup(b) {
        b.onResolve({ filter: /^__src__$/ }, () => ({ path: SRC }))
        b.onResolve({ filter: /^next\/link$/ }, (a) => ({ path: a.path, namespace: 'double' }))
        b.onLoad({ filter: /.*/, namespace: 'double' }, (a) => ({ contents: DOUBLES[a.path]!, loader: 'jsx', resolveDir: WEB }))
        b.onResolve({ filter: /^@\// }, async (a) => b.resolve('./src/' + a.path.slice(2), { resolveDir: WEB, kind: a.kind }))
      },
    }],
  })
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><style>${CSS}</style></head><body><div id="root"></div><script>${out.outputFiles[0]!.text.replace(/<\/script/g, '<\\/script')}</script></body></html>`
}

type KeyInit = { key: string; ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean; repeat?: boolean; isComposing?: boolean }
type W = Window & { __graded: string[]; __mount: () => void; __key: (i: KeyInit) => boolean; __ready?: boolean }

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

const tick = (ms = 60) => page.evaluate((t) => new Promise((r) => setTimeout(r, t)), ms)
const graded = () => page.evaluate(() => [...(window as unknown as W).__graded])
const key = (init: KeyInit) => page.evaluate((i) => (window as unknown as W).__key(i), init)
const tiles = () => page.locator('section.wbz-tiles button')
const prompt = () => page.locator('section.wbz-tiles').getAttribute('aria-label')

beforeEach(async () => {
  pageErrors.length = 0
  await page.goto(url)
  await page.waitForFunction(() => (window as unknown as W).__ready, undefined, { timeout: 10_000 })
    .catch(() => { throw new Error('harness not ready: ' + pageErrors.join(' | ')) })
  await page.evaluate(() => (window as unknown as W).__mount())
  await page.waitForSelector('section.wbz-tiles button', { timeout: 5_000 })
    .catch(() => { throw new Error('no playing board: ' + pageErrors.join(' | ')) })
  await tick()
})

describe('WordBlitz 숫자 키 — 수식 키 · 반복 · 조합은 답이 아니다 (T-0476)', () => {
  it('대조: 맨 숫자 1 → 채점 1건, 기본 동작 막음', async () => {
    expect(await tiles().count()).toBeGreaterThanOrEqual(2)
    const prevented = await key({ key: '1' })
    await tick()
    expect(prevented).toBe(true)
    expect(await graded()).toHaveLength(1)
  })

  for (const mod of ['ctrlKey', 'metaKey', 'altKey'] as const) {
    it(`반례: ${mod}+2 → 채점 0건 · 같은 문항 그대로 · 브라우저 동작을 막지 않는다`, async () => {
      const before = await page.locator('section.wbz-tiles').innerText()
      const prevented = await key({ key: '2', [mod]: true })
      await tick(200)
      expect(prevented).toBe(false)
      expect(await graded()).toEqual([])
      expect(await page.locator('section.wbz-tiles').innerText()).toBe(before)
      expect(await page.locator('.wbz-tile--correct, .wbz-tile--wrong').count()).toBe(0)
    })
  }

  it('반례: 자동 반복(repeat) 1 → 채점 0건', async () => {
    const prevented = await key({ key: '1', repeat: true })
    await tick(200)
    expect(prevented).toBe(false)
    expect(await graded()).toEqual([])
  })

  it('반례: 한글 조합 중(isComposing) 1 → 채점 0건', async () => {
    await key({ key: '1', isComposing: true })
    await tick(200)
    expect(await graded()).toEqual([])
  })

  it('수식 키 뒤 맨 숫자는 그대로 답한다 · 처리 안 된 오류 없음', async () => {
    await key({ key: '2', ctrlKey: true })
    await tick()
    expect(await graded()).toEqual([])
    expect(await prompt()).toBeTruthy()
    await key({ key: '2' })
    await tick()
    expect(await graded()).toHaveLength(1)
    expect(pageErrors).toEqual([])
  })

  it.skipIf(!SHOTS)('PC 1280 · 1440 — Ctrl+2 뒤 같은 문항 · 보기 44px · 초점 링 · 가로 넘침 0 · 페이지 오류 0', async () => {
    fs.mkdirSync(SHOTS!, { recursive: true })
    const m: Record<string, unknown>[] = []
    for (const width of [1280, 1440]) {
      pageErrors.length = 0
      await page.setViewportSize({ width, height: 900 })
      await page.goto(url)
      await page.waitForFunction(() => (window as unknown as W).__ready, undefined, { timeout: 10_000 })
      await page.evaluate(() => (window as unknown as W).__mount())
      await page.waitForSelector('section.wbz-tiles button', { timeout: 5_000 })
      await tick()
      const before = await page.locator('section.wbz-tiles').innerText()
      await page.keyboard.press('Tab')
      while (!(await page.evaluate(() => !!document.activeElement?.closest('section.wbz-tiles')))) await page.keyboard.press('Tab')
      const prevented = await key({ key: '2', ctrlKey: true })
      await tick(200)
      const after = await page.locator('section.wbz-tiles').innerText()
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      const heights = await tiles().evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height))
      const ring = await page.evaluate(() => {
        const a = document.activeElement as HTMLElement
        const cs = getComputedStyle(a)
        return { focusVisible: a.matches(':focus-visible'), outline: `${cs.outlineStyle} ${cs.outlineWidth}`, boxShadow: cs.boxShadow }
      })
      const ringVisible = ring.focusVisible && ((ring.outline.split(' ')[0] !== 'none' && ring.outline.split(' ')[1] !== '0px') || ring.boxShadow !== 'none')
      expect(prevented).toBe(false)
      expect(after).toBe(before)
      expect(await graded()).toEqual([])
      expect(over).toBeLessThanOrEqual(0)
      expect(Math.min(...heights)).toBeGreaterThanOrEqual(44)
      expect(ringVisible).toBe(true)
      expect(pageErrors).toEqual([])
      m.push({ width, question_unchanged_after_ctrl2: after === before, graded_after_ctrl2: 0, ctrl2_default_prevented: prevented, overflow_x: over, option_heights: heights, focus_ring: ring, focus_ring_visible: ringVisible, page_errors: pageErrors.length, app_css_bytes: CSS.length })
      await page.screenshot({ path: resolve(SHOTS!, `pc${width}-after-ctrl2-focus.png`) })
    }
    fs.writeFileSync(resolve(SHOTS!, 'pc-measurements.json'), JSON.stringify(m, null, 2))
  })
})
