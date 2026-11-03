// apps/web/src/components/ui/__tests__/zoomable-image-keyboard.test.tsx
//
// T-0446 — 공용 ZoomableImage(삽화 확대)는 키보드로도 연다 · 초점을 잃지 않는다 · 닫기 44px.
//   (a) Tab 으로 썸네일에 닿는다 (b) Enter · Space 로 열린다 (c) 열리면 초점이 닫기 버튼
//   (d) 닫기 버튼 ≥ 44×44 (e) Esc 로 닫히고 초점이 썸네일로 돌아온다 (f) 마우스 열기 · 오버레이 닫기 · 스크롤 잠금 복원(회귀)
//   (g) PC 1280 · 1440: 초점 링 · 가로 넘침 0 · 페이지 오류 0(+ 화면 저장).
// 실제 ZoomableImage 를 esbuild 로 묶어 chromium 에 마운트한다(이중 없음 · 외부 요청 0). 이미지는 data: SVG.
//   ZOOM_SRC 로 기준 커밋 원본을 넣으면 같은 시나리오로 기준선을 잰다. APP_CSS(컴파일된 앱 CSS) 필수 · SHOTS 가 있으면 화면 저장.
import fs from 'node:fs'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { chromium, type Browser, type Page } from '@playwright/test'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

const WEB = resolve(__dirname, '../../../..')
const TARGET = 'src/components/ui/ZoomableImage.tsx'
const vitestRequire = createRequire(createRequire(resolve(WEB, 'package.json')).resolve('vitest/package.json'))
interface Resolved { path: string }
interface PluginBuild {
  onResolve(o: { filter: RegExp }, cb: (a: { path: string; kind: string }) => Resolved | Promise<Resolved>): void
  resolve(p: string, o: { resolveDir: string; kind: string }): Promise<Resolved>
}
const esbuild = createRequire(vitestRequire.resolve('vite'))('esbuild') as {
  build(o: Record<string, unknown> & { plugins: { name: string; setup(b: PluginBuild): void }[] }): Promise<{ outputFiles: { text: string }[] }>
}

const SVG = `data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200"><rect width="320" height="200" fill="#c9a66b"/><circle cx="160" cy="100" r="60" fill="#542f9c"/></svg>')}`
const ENTRY = `import { createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { ZoomableImage } from '@/components/ui/ZoomableImage'
createRoot(document.getElementById('root')).render(h('main', { style: { padding: 24 } },
  h('a', { href: '#', id: 'before' }, '앞 링크'),
  h('p', null, '본문 앞'),
  h(ZoomableImage, { src: ${JSON.stringify(SVG)}, alt: '항구의 등불 삽화', className: 'w-[320px] rounded-[var(--r-md)]' }),
  h('a', { href: '#', id: 'after' }, '뒤 링크')))
window.__ready = true`

async function build(css: string): Promise<string> {
  const override = process.env.ZOOM_SRC
  const out = await esbuild.build({
    stdin: { contents: ENTRY, resolveDir: WEB, loader: 'jsx' },
    bundle: true, write: false, format: 'iife', jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"development"' },
    nodePaths: [resolve(WEB, 'node_modules')],
    loader: { '.tsx': 'tsx', '.ts': 'ts' },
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
  page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : (external++, r.abort())))
}, 120_000)
afterAll(async () => {
  await browser?.close()
  server?.close()
  expect(external).toBe(0)
})
beforeEach(async () => {
  errors.length = 0
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto(origin + '/')
  await page.waitForFunction(() => (window as unknown as { __ready?: boolean }).__ready)
  await page.waitForSelector('main img')
})

const thumb = () => page.locator('main > img').first()
const dialog = () => page.locator('[data-image-lightbox]')
const active = () => page.evaluate(() => { const el = document.activeElement as HTMLElement | null; return el ? { tag: el.tagName, label: el.getAttribute('aria-label'), id: el.id } : null })
async function tabToThumb(): Promise<boolean> {
  await page.focus('#before')
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press('Tab')
    if (await thumb().evaluate((el) => el === document.activeElement)) return true
  }
  return false
}

describe('키보드로 연다 · 초점을 잃지 않는다', () => {
  it('(a) Tab 으로 썸네일에 닿는다(이름 있는 버튼 역할)', async () => {
    expect(await tabToThumb()).toBe(true)
    expect(await thumb().getAttribute('role')).toBe('button')
    expect(await thumb().getAttribute('aria-label')).toBe('항구의 등불 삽화 확대')
  })

  it('(b) Enter 로 열린다 · Space 로도 열린다', async () => {
    expect(await tabToThumb()).toBe(true)
    await page.keyboard.press('Enter')
    expect(await dialog().count()).toBe(1)
    await page.keyboard.press('Escape')
    expect(await dialog().count()).toBe(0)
    expect(await tabToThumb()).toBe(true)
    await page.keyboard.press(' ')
    expect(await dialog().count()).toBe(1)
  })

  it('(c) 열리면 초점이 닫기 버튼 · Tab 이 뒤 화면으로 새지 않는다', async () => {
    await thumb().focus()
    await page.keyboard.press('Enter')
    expect(await active()).toMatchObject({ tag: 'BUTTON', label: '닫기' })
    await page.keyboard.press('Tab')
    expect(await active()).toMatchObject({ tag: 'BUTTON', label: '닫기' })
    await page.keyboard.press('Shift+Tab')
    expect(await active()).toMatchObject({ tag: 'BUTTON', label: '닫기' })
  })

  it('(d) 닫기 버튼 ≥ 44×44', async () => {
    await thumb().click()
    const r = await page.getByRole('button', { name: '닫기' }).evaluate((el) => { const b = el.getBoundingClientRect(); return { w: b.width, h: b.height } })
    expect(r.w).toBeGreaterThanOrEqual(44)
    expect(r.h).toBeGreaterThanOrEqual(44)
  })

  it('(e) Esc 로 닫히고 초점이 썸네일로 돌아온다 · 닫기 버튼도 같다', async () => {
    await thumb().focus()
    await page.keyboard.press('Enter')
    await page.keyboard.press('Escape')
    expect(await dialog().count()).toBe(0)
    expect(await thumb().evaluate((el) => el === document.activeElement)).toBe(true)
    await page.keyboard.press('Enter')
    await page.keyboard.press('Enter') // 초점이 닫기 버튼 → Enter 로 닫기
    expect(await dialog().count()).toBe(0)
    expect(await thumb().evaluate((el) => el === document.activeElement)).toBe(true)
  })
})

describe('회귀 — 마우스 동작 · 스크롤 잠금', () => {
  it('(f) 클릭으로 열고 오버레이 클릭으로 닫는다 · body overflow 복원', async () => {
    const before = await page.evaluate(() => document.body.style.overflow)
    await thumb().click()
    expect(await dialog().count()).toBe(1)
    expect(await page.evaluate(() => document.body.style.overflow)).toBe('hidden')
    await page.mouse.click(8, 8)
    expect(await dialog().count()).toBe(0)
    expect(await page.evaluate(() => document.body.style.overflow)).toBe(before)
    expect(errors).toEqual([])
  })
})

describe.skipIf(!CSS)('(g) PC 1280 · 1440 — 실제 앱 CSS', () => {
  it.each([1280, 1440])('%ipx: 썸네일 · 닫기 초점 링 보임 · 가로 넘침 0 · 페이지 오류 0', async (width) => {
    await page.setViewportSize({ width, height: 800 })
    await page.reload()
    await page.waitForSelector('main img')
    const reached = await tabToThumb()
    const ring = await thumb().evaluate((el) => { const cs = getComputedStyle(el); return { style: cs.outlineStyle, width: cs.outlineWidth } })
    const ov1 = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, vw: innerWidth }))
    if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: resolve(SHOTS, `pc-${width}-${LABEL}-thumb-focus.png`) }) }
    await page.keyboard.press('Enter')
    const open = await dialog().count()
    const close = open ? await page.getByRole('button', { name: '닫기' }).evaluate((el) => { const b = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { w: b.width, h: b.height, boxShadow: cs.boxShadow, focused: el === document.activeElement } }) : null
    if (SHOTS) await page.screenshot({ path: resolve(SHOTS, `pc-${width}-${LABEL}-lightbox-open.png`) })
    const ov2 = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, vw: innerWidth }))
    const m = { reached, ring, open, close, ov1, ov2, errors: [...errors] }
    if (SHOTS) fs.writeFileSync(resolve(SHOTS, `measure-${LABEL}-${width}.json`), JSON.stringify(m, null, 2))
    expect(reached).toBe(true)
    expect(ring.style).not.toBe('none')
    expect(parseFloat(ring.width)).toBeGreaterThan(0)
    expect(open).toBe(1)
    expect(close!.focused).toBe(true)
    expect(close!.boxShadow).not.toBe('none')
    expect(close!.w).toBeGreaterThanOrEqual(44)
    expect(close!.h).toBeGreaterThanOrEqual(44)
    expect(ov1.doc).toBeLessThanOrEqual(ov1.vw)
    expect(ov2.doc).toBeLessThanOrEqual(ov2.vw)
    expect(errors).toEqual([])
  })
})
