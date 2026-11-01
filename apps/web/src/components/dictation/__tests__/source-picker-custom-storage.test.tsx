// apps/web/src/components/dictation/__tests__/source-picker-custom-storage.test.tsx
// 실제 SourcePicker 를 브라우저(chromium)에 마운트해 붙여넣기 → 받아쓰기 준비가 저장 실패 때 이동하지 않는지 본다.
// 라우터 · next/link 는 이중(double), sessionStorage 는 Storage.prototype 을 감싸 실패를 주입한다 — 실제 Auth · DB 요청 0.
// PICKER_CSS(빌드한 앱 CSS) · PICKER_SHOTS(저장 폴더)를 주면 1280 · 1440 실패 → 재시도 화면을 찍는다.
import { createRequire } from 'node:module'
import fs from 'node:fs'
import http from 'node:http'
import { resolve } from 'node:path'
import type { AddressInfo } from 'node:net'
import { chromium, type Browser, type Page } from '@playwright/test'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

const WEB = resolve(__dirname, '../../../..')
const PICKER = resolve(WEB, 'src/components/dictation/SourcePicker.tsx')
const CSS = process.env.PICKER_CSS ? fs.readFileSync(resolve(process.env.PICKER_CSS), 'utf8') : ''
const SHOTS = process.env.PICKER_SHOTS ? resolve(process.env.PICKER_SHOTS) : null
const KEY = 'vocaflow:dictation:custom'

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
export default forwardRef(function Link({ href, prefetch, ...rest }, ref) { return createElement('a', { ...rest, href, ref }) })`,
}

// 저장 이중: mode 에 따라 setItem 실패(quota · 권한) · 되읽기 throw · 되읽기 불일치를 낸다
const ENTRY = `import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { SourcePicker } from '__picker__'
window.__pushes = []
window.__router = { push: (d) => window.__pushes.push(d), replace() {}, refresh() {}, prefetch() {}, back() {} }
window.__mode = 'ok'
const set0 = Storage.prototype.setItem, get0 = Storage.prototype.getItem
Storage.prototype.setItem = function (k, v) {
  if (window.__mode === 'quota') throw new DOMException('full', 'QuotaExceededError')
  if (window.__mode === 'denied') throw new DOMException('denied', 'SecurityError')
  return set0.call(this, k, v)
}
Storage.prototype.getItem = function (k) {
  if (window.__mode === 'readThrow') throw new DOMException('denied', 'SecurityError')
  if (window.__mode === 'readStale') return window.__stale
  return get0.call(this, k)
}
window.__raw = (k) => get0.call(sessionStorage, k)
let root = null
window.__mount = () => { root = createRoot(document.getElementById('root')); flushSync(() => root.render(createElement('div', { style: { maxWidth: '640px', margin: '32px auto' } }, createElement(SourcePicker, { catalog: { books: [], scripts: [], sets: [] } })))) }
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
        b.onResolve({ filter: /^__picker__$/ }, () => ({ path: PICKER }))
        b.onResolve({ filter: /^(next\/navigation|next\/link)$/ }, (a) => ({ path: a.path, namespace: 'double' }))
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

const A = { title: '옛 글', script: 'An older text that was pasted a while ago.' }
const B_TITLE = '새 글'
const B_SCRIPT = 'The new text the learner just chose to dictate today.'

type W = Window & { __ready?: boolean; __pushes: string[]; __mode: string; __stale: string | null; __raw: (k: string) => string | null; __mount: () => void }
const pushes = () => page.evaluate(() => [...(window as unknown as W).__pushes])
const raw = () => page.evaluate((k) => (window as unknown as W).__raw(k), KEY)
const setMode = (m: string) => page.evaluate((x) => { (window as unknown as W).__mode = x }, m)
const alertBox = () => page.locator('#dictation-quickpaste-storage-error')
const ready = () => page.getByRole('button', { name: '받아쓰기 준비' })

/** 키보드로 스크립트 탭 → 붙여넣기 열기 → 제목 · 본문 입력 */
async function openAndFill(title = B_TITLE, script = B_SCRIPT) {
  await page.getByRole('tab', { name: /스크립트|Texts/ }).click()
  const open = page.getByRole('button', { name: /붙여넣어 바로 받아쓰기/ })
  await open.focus()
  await page.keyboard.press('Enter')
  await page.getByLabel('붙여넣을 글의 제목').fill(title)
  await page.getByLabel('붙여넣을 영어 스크립트').fill(script)
}

beforeEach(async () => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto(url)
  await page.waitForFunction(() => (window as unknown as W).__ready)
  await page.evaluate(() => sessionStorage.clear())
  await page.evaluate(() => (window as unknown as W).__mount())
})

const seedA = () => page.evaluate(([k, v]) => sessionStorage.setItem(k, v), [KEY, JSON.stringify(A)] as const)

describe('SourcePicker 붙여넣기 — 넘기지 못하면 이동하지 않는다', () => {
  for (const mode of ['quota', 'denied']) {
    it(`옛 A + B 쓰기 실패(${mode}) → 이동 0, B · 제목 유지, A 그대로, 알림 · 재시도 가능`, async () => {
      await seedA()
      await openAndFill()
      await setMode(mode)
      await ready().focus()
      await page.keyboard.press('Enter')
      expect(await pushes()).toEqual([])
      expect(await alertBox().isVisible()).toBe(true)
      expect(await alertBox().getAttribute('role')).toBe('alert')
      expect(await ready().getAttribute('aria-describedby')).toBe('dictation-quickpaste-storage-error')
      expect(await page.getByLabel('붙여넣을 영어 스크립트').inputValue()).toBe(B_SCRIPT)
      expect(await page.getByLabel('붙여넣을 글의 제목').inputValue()).toBe(B_TITLE)
      // 저장 실패는 글 길이 오류가 아니다
      expect(await page.getByLabel('붙여넣을 영어 스크립트').getAttribute('aria-invalid')).toBe('false')
      expect(await raw()).toBe(JSON.stringify(A))
      // 초점은 버튼에 남아 그대로 다시 누를 수 있다
      expect(await page.evaluate(() => document.activeElement?.textContent)).toBe('받아쓰기 준비')
    })
  }

  it('이전 값 없음 + 쓰기 실패 → 이동 0, 저장 0', async () => {
    await openAndFill()
    await setMode('quota')
    await ready().click()
    expect(await pushes()).toEqual([])
    expect(await raw()).toBeNull()
    expect(await alertBox().isVisible()).toBe(true)
  })

  it('쓰기 성공 · 되읽기 throw → 이동 0', async () => {
    await openAndFill()
    await setMode('readThrow')
    await ready().click()
    expect(await pushes()).toEqual([])
    expect(await alertBox().isVisible()).toBe(true)
  })

  it('쓰기 성공 · 되읽기가 옛 A → 이동 0', async () => {
    await openAndFill()
    await page.evaluate((a) => { (window as unknown as W).__stale = a; (window as unknown as W).__mode = 'readStale' }, JSON.stringify(A))
    await ready().click()
    expect(await pushes()).toEqual([])
    expect(await alertBox().isVisible()).toBe(true)
  })

  it('실패 뒤 다시 누르면(성공) 정확한 B 로 한 번 이동하고 알림이 사라진다', async () => {
    await seedA()
    await openAndFill()
    await setMode('quota')
    await ready().focus()
    await page.keyboard.press('Enter')
    expect(await pushes()).toEqual([])
    // 저절로 재시도하지 않는다
    await page.waitForTimeout(100)
    expect(await pushes()).toEqual([])
    await setMode('ok')
    await page.keyboard.press('Enter')
    expect(await pushes()).toEqual(['/dictate/setup?custom=1'])
    expect(JSON.parse((await raw())!)).toEqual({ title: B_TITLE, script: B_SCRIPT })
    expect(await alertBox().count()).toBe(0)
  })

  it('정상: A 위에 B 를 넣으면 정확한 B 로 한 번 이동', async () => {
    await seedA()
    await openAndFill()
    await ready().click()
    expect(await pushes()).toEqual(['/dictate/setup?custom=1'])
    expect(JSON.parse((await raw())!)).toEqual({ title: B_TITLE, script: B_SCRIPT })
  })

  it('제목이 비면 「붙여넣은 글」 · 앞뒤 공백은 잘라 넣는다', async () => {
    await openAndFill('  ', `   ${B_SCRIPT}   `)
    await ready().click()
    expect(JSON.parse((await raw())!)).toEqual({ title: '붙여넣은 글', script: B_SCRIPT })
  })

  it('20자 미만(공백 제외)은 저장 · 이동 0, 길이 오류만', async () => {
    await openAndFill(B_TITLE, '   short text here   ')
    await ready().click()
    expect(await pushes()).toEqual([])
    expect(await raw()).toBeNull()
    expect(await alertBox().count()).toBe(0)
    expect(await page.getByLabel('붙여넣을 영어 스크립트').getAttribute('aria-invalid')).toBe('true')
  })

  it('취소 · 받아쓰기 준비 버튼은 44px 이상, 초점 표시 클래스가 있다', async () => {
    await openAndFill()
    for (const name of ['취소', '받아쓰기 준비']) {
      const btn = page.getByRole('button', { name, exact: true })
      const box = await btn.boundingBox()
      if (CSS) expect(box!.height).toBeGreaterThanOrEqual(44)
      expect(await btn.getAttribute('class')).toContain('focus-visible:ring-2')
      expect(await btn.getAttribute('class')).toContain('min-h-[44px]')
    }
  })

  it.skipIf(!SHOTS)('PC 1280 · 1440 실패 → 재시도 화면', async () => {
    fs.mkdirSync(SHOTS!, { recursive: true })
    for (const width of [1280, 1440]) {
      await page.setViewportSize({ width, height: 900 })
      await page.goto(url)
      await page.waitForFunction(() => (window as unknown as W).__ready)
      await page.evaluate(() => { sessionStorage.clear(); (window as unknown as W).__pushes.length = 0 })
      await seedA()
      await page.evaluate(() => (window as unknown as W).__mount())
      await openAndFill()
      await setMode('quota')
      await ready().focus()
      await page.keyboard.press('Enter')
      expect(await pushes()).toEqual([])
      await page.screenshot({ path: resolve(SHOTS!, `pc${width}-failure-focus.png`) })
      await setMode('ok')
      await page.keyboard.press('Enter')
      expect(await pushes()).toEqual(['/dictate/setup?custom=1'])
      await page.screenshot({ path: resolve(SHOTS!, `pc${width}-retry-success.png`) })
    }
  })
})
