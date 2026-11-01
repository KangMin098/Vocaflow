// apps/web/src/components/home/__tests__/TodayReading.open-recovery.test.tsx
// 실제 TodayReading 을 브라우저(chromium)에 마운트해 글 열기가 실패해도 행이 다시 눌리는지 본다.
// startArticleLearning · 라우터 · next/link 는 명시적 이중(double)이다 — 실제 Auth · action · DB 요청은 0.
// TODAY_READING_SRC 로 기준 커밋 원본을 넣으면 같은 시나리오로 기준선(거부 → 영구 비활성)을 잰다.
// TODAY_CSS(빌드한 앱 CSS) · TODAY_SHOTS(저장 폴더)를 주면 1280 · 1440 실패 → 재시도 화면을 찍는다.
import { createRequire } from 'node:module'
import fs from 'node:fs'
import http from 'node:http'
import { resolve } from 'node:path'
import type { AddressInfo } from 'node:net'
import { chromium, type Browser, type Page } from '@playwright/test'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

const WEB = resolve(__dirname, '../../../..')
const SRC = process.env.TODAY_READING_SRC ? resolve(process.env.TODAY_READING_SRC) : resolve(WEB, 'src/components/home/TodayReading.tsx')
const CSS = process.env.TODAY_CSS ? fs.readFileSync(resolve(process.env.TODAY_CSS), 'utf8') : ''
const SHOTS = process.env.TODAY_SHOTS ? resolve(process.env.TODAY_SHOTS) : null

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
  '@/lib/articles/start-learning': `export function startArticleLearning(id) { return window.__start(id) }`,
  'next/link': `import { createElement, forwardRef } from 'react'
export default forwardRef(function Link({ href, prefetch, ...rest }, ref) {
  return createElement('a', { ...rest, href, ref, onClick: (e) => { window.__native.push(href); e.preventDefault() } })
})`,
}

const ENTRY = `import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { TodayReading } from '__today__'
window.__calls = []; window.__pushes = []; window.__native = []; window.__errors = []
window.addEventListener('unhandledrejection', (e) => { window.__errors.push(String(e.reason && e.reason.message)); e.preventDefault() })
window.__start = (id) => new Promise((resolve, reject) => { window.__calls.push({ id, resolve, reject }) })
window.__router = { push: (d) => window.__pushes.push(d), replace() {}, refresh() {}, prefetch() {}, back() {} }
let root = null
window.__mount = (candidates) => { if (!root) root = createRoot(document.getElementById('root')); flushSync(() => root.render(createElement('div', { style: { maxWidth: '720px', margin: '32px auto' } }, createElement(TodayReading, { candidates })))) }
window.__unmount = () => { flushSync(() => root.unmount()); root = null }
window.__ready = true`

async function buildHarness(): Promise<string> {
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
        b.onResolve({ filter: /^__today__$/ }, () => ({ path: SRC }))
        b.onResolve({ filter: /^(next\/navigation|next\/link|@\/lib\/articles\/start-learning)$/ }, (a) => ({ path: a.path, namespace: 'double' }))
        b.onLoad({ filter: /.*/, namespace: 'double' }, (a) => ({ contents: DOUBLES[a.path], loader: 'jsx', resolveDir: WEB }))
        b.onResolve({ filter: /^@\// }, async (a) => b.resolve('./src/' + a.path.slice(2), { resolveDir: WEB, kind: a.kind }))
      },
    }],
  })
  const js = out.outputFiles[0].text
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><style>${CSS}</style></head><body><div id="root"></div><script>${js.replace(/<\/script/g, '<\\/script')}</script></body></html>`
}

let server: http.Server
let browser: Browser
let page: Page
let url = ''
let external = 0

beforeAll(async () => {
  const html = await buildHarness()
  server = http.createServer((_q, s) => { s.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); s.end(html) })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()))
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`
  browser = await chromium.launch()
  page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  await page.route('**/*', (r) => (r.request().url().startsWith(url) ? r.continue() : (external++, r.abort())))
}, 120_000)

afterAll(async () => {
  await browser?.close()
  server?.close()
  expect(external).toBe(0)
})

interface Cand { kind: 'article' | 'book'; id: string; title: string; vLevel: number; register: string | null; cefrLevel: string | null }
const art = (id: string, title: string): Cand => ({ kind: 'article', id, title, vLevel: 5, register: 'expository', cefrLevel: 'B2' })
const book = (id: string, title: string): Cand => ({ kind: 'book', id, title, vLevel: 5, register: null, cefrLevel: 'B1' })
const LIST = [art('A', 'Bald eagle returns to the river'), book('K', 'Anne of the Island'), art('C', 'How bridges carry weight')]

type W = Window & {
  __ready?: boolean
  __calls: { id: string; resolve: (v: unknown) => void; reject: (e: unknown) => void }[]
  __pushes: string[]; __native: string[]; __errors: string[]
  __mount: (c: Cand[]) => void; __unmount: () => void
}
const state = () => page.evaluate(() => { const w = window as unknown as W; return { calls: w.__calls.map((c) => c.id), pushes: [...w.__pushes], native: [...w.__native] } })
const mount = (c: Cand[]) => page.evaluate((x) => (window as unknown as W).__mount(x), c)
const settle = (i: number, how: 'ok' | 'notok' | 'throw' | 'badId') =>
  page.evaluate(([n, h]) => {
    const c = (window as unknown as W).__calls[n as number]
    if (h === 'throw') c.reject(new Error('fetch failed: ECONNRESET at 10.0.0.7 /_next/action secret-stack'))
    else if (h === 'ok') c.resolve({ ok: true, textId: 'T-' + c.id })
    else if (h === 'badId') c.resolve({ ok: true, textId: '' })
    else c.resolve({ ok: false, error: '스크립트를 찾을 수 없어요' })
  }, [i, how] as const)
const row = (title: string) => page.getByRole('button', { name: new RegExp(title) })
const alerts = () => page.getByRole('alert')
const tick = () => page.evaluate(() => new Promise((r) => setTimeout(r, 30)))

beforeEach(async () => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto(url)
  await page.waitForFunction(() => (window as unknown as W).__ready)
  await mount(LIST)
})

describe('TodayReading — 글 열기 실패에서 다시 고를 수 있다', () => {
  it('거부(전송 실패) → 안전한 알림 · 같은 행 다시 활성 · 이동 0 · 원 예외 문구 미노출', async () => {
    await row('Bald eagle').focus()
    await page.keyboard.press('Enter')
    await tick()
    expect(await row('Bald eagle').getAttribute('aria-disabled')).toBe('true')
    await settle(0, 'throw')
    await tick()
    expect(await row('Bald eagle').getAttribute('aria-disabled')).toBeNull()
    expect((await state()).pushes).toEqual([])
    const text = await alerts().innerText()
    expect(text).toContain('열지 못했어요')
    expect(text).not.toMatch(/ECONNRESET|10\.0\.0\.7|secret|fetch failed/)
    // 전송 뒤 모르는 실패 — "만들어지지 않았다" 고 주장하지 않는다
    expect(text).not.toMatch(/저장되지 않|만들어지지 않|생성되지 않/)
    expect(await page.evaluate(() => (window as unknown as W).__errors)).toEqual([])
    expect(await row('Bald eagle').getAttribute('aria-describedby')).toBeTruthy()
  })

  it('명시적 실패 → 서버 문구 그대로 · 다시 누르기 전까지 남는다', async () => {
    await row('Bald eagle').click()
    await settle(0, 'notok')
    await tick()
    expect(await alerts().innerText()).toBe('스크립트를 찾을 수 없어요')
    await page.waitForTimeout(200)
    expect(await alerts().count()).toBe(1)
    expect((await state()).calls).toEqual(['A'])
  })

  it('실패 뒤 의도적 재시도(키보드) → action 한 번 더 · 이동 한 번 · 자동 재시도 0', async () => {
    await row('Bald eagle').focus()
    await page.keyboard.press('Enter')
    await settle(0, 'throw')
    await tick()
    await page.waitForTimeout(200)
    expect((await state()).calls).toEqual(['A'])
    expect(await page.evaluate(() => document.activeElement?.tagName === 'BUTTON' && (document.activeElement.textContent ?? '').includes('Bald eagle'))).toBe(true)
    await page.keyboard.press('Space')
    await tick()
    expect(await alerts().count()).toBe(0)
    await settle(1, 'ok')
    await tick()
    expect(await state()).toEqual({ calls: ['A', 'A'], pushes: ['/text/T-A?mode=read'], native: [] })
  })

  it('같은 틱의 중복 클릭 · Enter · Space 는 action 1', async () => {
    await page.evaluate(() => {
      const b = [...document.querySelectorAll('button')].find((x) => x.textContent?.includes('Bald eagle'))!
      b.click(); b.click()
      b.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
      b.click()
    })
    await row('Bald eagle').focus().catch(() => {})
    await page.keyboard.press('Enter')
    await page.keyboard.press('Space')
    await tick()
    expect((await state()).calls).toEqual(['A'])
    await settle(0, 'ok')
    await tick()
    expect((await state()).pushes).toEqual(['/text/T-A?mode=read'])
  })

  it('성공이지만 textId 가 비면 이동하지 않고 실패로 다룬다', async () => {
    await row('Bald eagle').click()
    await settle(0, 'badId')
    await tick()
    expect((await state()).pushes).toEqual([])
    expect(await alerts().count()).toBe(1)
    expect(await row('Bald eagle').getAttribute('aria-disabled')).toBeNull()
  })

  it('진행 중 행이 사라지면(목록 교체) 늦은 성공이 이동하지 않는다', async () => {
    await row('Bald eagle').click()
    await mount([art('Z', 'A different article'), LIST[1]])
    await settle(0, 'ok')
    await tick()
    expect((await state()).pushes).toEqual([])
  })

  it('진행 중 같은 id 의 종류가 바뀌면 늦은 성공이 이동하지 않는다', async () => {
    await row('Bald eagle').click()
    await mount([{ ...LIST[0], kind: 'book' }, LIST[1], LIST[2]])
    await settle(0, 'ok')
    await tick()
    expect((await state()).pushes).toEqual([])
  })

  it('진행 중 언마운트 → 늦은 성공 · 거부 모두 이동 0, 처리 안 된 거부 0', async () => {
    await row('Bald eagle').click()
    await row('How bridges').click()
    await page.evaluate(() => (window as unknown as W).__unmount())
    await settle(0, 'ok')
    await settle(1, 'throw')
    await tick()
    expect((await state()).pushes).toEqual([])
    expect(await page.evaluate(() => (window as unknown as W).__errors)).toEqual([])
  })

  it('도서는 원래대로 직결 링크 · 빈 목록은 아무것도 그리지 않는다', async () => {
    const link = page.getByRole('link', { name: /Anne of the Island/ })
    expect(await link.getAttribute('href')).toBe('/library/books/K')
    await link.click()
    expect(await state()).toEqual({ calls: [], pushes: [], native: ['/library/books/K'] })
    await mount([])
    expect(await page.locator('section[aria-label="오늘 읽을 것"]').count()).toBe(0)
  })

  it('행은 44px 이상 · 초점 링 클래스 · 가로 넘침 0', async () => {
    for (const name of ['Bald eagle', 'How bridges']) {
      const b = row(name)
      if (CSS) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44)
      expect(await b.getAttribute('class')).toContain('focus-visible:ring-2')
    }
    if (CSS) expect((await page.getByRole('link', { name: /Anne/ }).boundingBox())!.height).toBeGreaterThanOrEqual(44)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
  })

  it.skipIf(!SHOTS)('PC 1280 · 1440 실패 → 재시도 화면', async () => {
    fs.mkdirSync(SHOTS!, { recursive: true })
    for (const width of [1280, 1440]) {
      await page.setViewportSize({ width, height: 900 })
      await page.goto(url)
      await page.waitForFunction(() => (window as unknown as W).__ready)
      await mount(LIST)
      await row('Bald eagle').focus()
      await page.keyboard.press('Enter')
      await settle(0, 'throw')
      await tick()
      expect(await row('Bald eagle').getAttribute('aria-disabled')).toBeNull()
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
      await page.screenshot({ path: resolve(SHOTS!, `pc${width}-failure-focus.png`) })
      await page.keyboard.press('Enter')
      await tick()
      await page.screenshot({ path: resolve(SHOTS!, `pc${width}-retry-pending.png`) })
      await settle(1, 'ok')
      await tick()
      expect((await state()).pushes).toEqual(['/text/T-A?mode=read'])
    }
  })
})
