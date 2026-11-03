// apps/web/src/components/ui/__tests__/toast-error-persistence.test.tsx
//
// T-0463 — 공용 Toast: 오류 · 경고 알림은 학습자가 닫을 때까지 남는다(기본 duration 0). 성공 · 안내는 3초 그대로.
//   (a) error() — 10초 뒤에도 남는다 (b) warning() — 같다 (c) 닫기 버튼으로 닫힌다(200ms 퇴장 뒤)
//   (d) 회귀: success() · info() 는 3초 뒤 사라진다 · error 에 명시한 duration 은 따른다
//   (f) PC 1280 · 1440(실제 앱 CSS): 남아 있는 오류 알림의 닫기 버튼 ≥ 44px · Tab 초점 링 · 가로 넘침 0 · 페이지 오류 0
// 실제 ToastProvider/useToast 를 esbuild 로 묶어 chromium 에 마운트하고, 시계는 Playwright clock 으로 앞당긴다(실제 대기 없음).
//   TOAST_SRC 로 기준 커밋 원본을 넣으면 같은 시나리오로 기준선을 잰다. APP_CSS(필수) · SHOTS(화면 저장).
import fs from 'node:fs'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { chromium, type Browser, type Page } from '@playwright/test'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

const WEB = resolve(__dirname, '../../../..')
const TARGET = 'src/components/ui/Toast.tsx'
const vitestRequire = createRequire(createRequire(resolve(WEB, 'package.json')).resolve('vitest/package.json'))
interface Resolved { path: string }
interface PluginBuild {
  onResolve(o: { filter: RegExp }, cb: (a: { path: string; kind: string }) => Resolved | Promise<Resolved>): void
  resolve(p: string, o: { resolveDir: string; kind: string }): Promise<Resolved>
}
const esbuild = createRequire(vitestRequire.resolve('vite'))('esbuild') as {
  build(o: Record<string, unknown> & { plugins: { name: string; setup(b: PluginBuild): void }[] }): Promise<{ outputFiles: { text: string }[] }>
}

const ENTRY = `import { createElement as h, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { ToastProvider, useToast } from '@/components/ui/Toast'
function Bridge() { const t = useToast(); useEffect(() => { window.__toast = t; window.__ready = true }, [t]); return h('a', { href: '#', id: 'before' }, '앞 링크') }
createRoot(document.getElementById('root')).render(h(ToastProvider, null, h(Bridge)))`

async function build(css: string): Promise<string> {
  const override = process.env.TOAST_SRC
  const out = await esbuild.build({
    stdin: { contents: ENTRY, resolveDir: WEB, loader: 'jsx' },
    bundle: true, write: false, format: 'iife', jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"production"' },
    nodePaths: [resolve(WEB, 'node_modules')],
    loader: { '.tsx': 'tsx', '.ts': 'ts' },
    logLevel: 'silent',
    plugins: [{
      name: 'alias',
      setup(b) {
        b.onResolve({ filter: /^@\// }, async (a) => {
          const rel = 'src/' + a.path.slice(2)
          if (override && (rel === TARGET || rel + '.tsx' === TARGET)) return { path: resolve(override) }
          return b.resolve('./' + rel, { resolveDir: WEB, kind: a.kind })
        })
      },
    }],
  })
  const js = out.outputFiles[0].text
  return `<!DOCTYPE html><html lang="ko" data-skin="tines"><head><meta charset="utf-8"><style>${css}</style></head><body><div id="root"></div><script>${js.replace(/<\/script/g, '<\\/script')}</script></body></html>`
}

const CSS = process.env.APP_CSS ? fs.readFileSync(resolve(process.env.APP_CSS), 'utf8') : ''
const SHOTS = process.env.SHOTS ? resolve(process.env.SHOTS) : null
const LABEL = process.env.SHOT_LABEL ?? 'fixed'
type T = { error: (m: string, o?: Record<string, unknown>) => void; warning: (m: string) => void; success: (m: string) => void; info: (m: string) => void }
let browser: Browser
let page: Page
let server: http.Server
let origin = ''
let external = 0
const errors: string[] = []

beforeAll(async () => {
  const html = await build(CSS)
  server = http.createServer((_q, s) => { s.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); s.end(html) })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()))
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  browser = await chromium.launch()
}, 120_000)
afterAll(async () => {
  await browser?.close()
  server?.close()
  expect(external).toBe(0)
})
beforeEach(async () => {
  errors.length = 0
  await page?.close()
  page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : (external++, r.abort())))
  await page.clock.install()
  await page.goto(origin + '/')
  await page.clock.runFor(50)
  await page.waitForFunction(() => (window as unknown as { __ready?: boolean }).__ready)
})

const call = (fn: keyof T, msg: string, opts?: Record<string, unknown>) =>
  page.evaluate(([f, m, o]) => { (window as unknown as { __toast: T }).__toast[f as keyof T](m as string, o as never) }, [fn, msg, opts ?? null] as const)
const count = (type: string) => page.locator(`[data-learner-toast="${type}"]`).count()
const ERR = '재설정 링크를 보내지 못했어요. 잠시 뒤 다시 시도해 주세요.'

describe('오류 · 경고는 닫을 때까지 남는다', () => {
  it('(a) error() — 10초 뒤에도 남는다', async () => {
    await call('error', ERR)
    await page.clock.runFor(10_000)
    expect(await count('error')).toBe(1)
  })
  it('(b) warning() — 10초 뒤에도 남는다', async () => {
    await call('warning', '연결이 불안정해요')
    await page.clock.runFor(10_000)
    expect(await count('warning')).toBe(1)
  })
  it('(c) 닫기 버튼으로 닫힌다(200ms 퇴장 뒤)', async () => {
    await call('error', ERR)
    await page.clock.runFor(100)
    await page.getByRole('button', { name: '알림 닫기' }).click()
    await page.clock.runFor(250)
    expect(await count('error')).toBe(0)
  })
})

describe('(d) 회귀 — 성공 · 안내 3초 · 명시 duration 우선', () => {
  it('success() · info() 는 3초 뒤 사라진다(2.9초엔 남아 있다)', async () => {
    await call('success', '보냈어요')
    await call('info', '안내')
    await page.clock.runFor(2_900)
    expect(await count('success')).toBe(1)
    expect(await count('info')).toBe(1)
    await page.clock.runFor(200)
    expect(await count('success')).toBe(0)
    expect(await count('info')).toBe(0)
  })
  it('error 에 duration 2000 을 주면 2초 뒤 사라진다', async () => {
    await call('error', ERR, { duration: 2000 })
    await page.clock.runFor(2_100)
    expect(await count('error')).toBe(0)
  })
})

describe.skipIf(!CSS)('(f) PC 1280 · 1440 — 남아 있는 오류 알림(실제 앱 CSS)', () => {
  it.each([1280, 1440])('%ipx: 닫기 ≥ 44 · Tab 초점 링 · 가로 넘침 0 · 페이지 오류 0', async (width) => {
    await page.setViewportSize({ width, height: 800 })
    await call('error', ERR)
    await page.clock.runFor(10_000)
    await page.focus('#before')
    let reached = false
    for (let i = 0; i < 4 && !reached; i++) {
      await page.keyboard.press('Tab')
      reached = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') === '알림 닫기')
    }
    const m = await page.getByRole('button', { name: '알림 닫기' }).evaluate((el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { w: r.width, h: r.height, outline: `${cs.outlineStyle} ${cs.outlineWidth}`, inView: r.left >= 0 && r.right <= innerWidth } })
    const ov = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, vw: innerWidth }))
    const present = await count('error')
    if (SHOTS) {
      fs.mkdirSync(SHOTS, { recursive: true })
      await page.screenshot({ path: resolve(SHOTS, `pc-${width}-${LABEL}-error-toast-10s.png`) })
      fs.writeFileSync(resolve(SHOTS, `measure-${LABEL}-${width}.json`), JSON.stringify({ present, reached, ...m, ov, errors: [...errors] }, null, 2))
    }
    expect(present).toBe(1)
    expect(reached).toBe(true)
    expect(m.w).toBeGreaterThanOrEqual(44)
    expect(m.h).toBeGreaterThanOrEqual(44)
    expect(m.outline.startsWith('none')).toBe(false)
    expect(m.inView).toBe(true)
    expect(ov.doc).toBeLessThanOrEqual(ov.vw)
    expect(errors).toEqual([])
  })
})
