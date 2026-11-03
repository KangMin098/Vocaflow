// apps/web/src/components/library/books/__tests__/BookSupportVocabPanel-read-failure.test.tsx
//
// T-0465 — 「이 책의 말」 패널: 조회 실패를 「이 책에는 따로 안내할 고유 어휘가 없어요」로 말하지 않고, 실패를 빈 목록으로 캐시하지 않는다.
//   (a) RPC 가 error 로 해결 → 「불러오지 못했어요」 + 「다시 불러오기」 (b) RPC 가 던짐 → 같다
//   (c) 실패 뒤 「다시 불러오기」 → 2행 표시 · RPC 정확히 2회(자동 재시도 없음)
//   (d) 성공 [] → 기존 「고유 어휘가 없어요」 (e) 성공 행 → 목록 · 닫았다 열어도 다시 부르지 않음(RPC 1회)
//   (f) PC 1280 · 1440: 실제 앱 CSS — 실패 상태 다시 불러오기 44px · 초점 링 · 가로 넘침 0(+ 화면 저장)
// 실제 패널을 esbuild 로 묶어 chromium 에 마운트한다. 대역은 경계 하나: `@/lib/supabase/client`(window 로 결과 지정 · 호출 수 셈). 외부 요청 0.
//   APP_CSS(컴파일된 앱 CSS) · SHOTS(화면 저장) 선택.
import fs from 'node:fs'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { chromium, type Browser, type Page } from '@playwright/test'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

const WEB = resolve(__dirname, '../../../../..')
const vitestRequire = createRequire(createRequire(resolve(WEB, 'package.json')).resolve('vitest/package.json'))
interface Resolved { path?: string; namespace?: string }
interface PluginBuild {
  onResolve(o: { filter: RegExp; namespace?: string }, cb: (a: { path: string; kind: string }) => Resolved | Promise<Resolved>): void
  onLoad(o: { filter: RegExp; namespace: string }, cb: (a: { path: string }) => { contents: string; loader: string; resolveDir?: string }): void
  resolve(p: string, o: { resolveDir: string; kind: string }): Promise<Resolved>
}
const esbuild = createRequire(vitestRequire.resolve('vite'))('esbuild') as {
  build(o: Record<string, unknown> & { plugins: { name: string; setup(b: PluginBuild): void }[] }): Promise<{ outputFiles: { text: string }[] }>
}

const CLIENT_STUB = `export function createClient() {
  return {
    rpc(fn, args) {
      const w = window.__rpc
      w.calls.push({ fn, args })
      const mode = w.plan.length > 1 ? w.plan.shift() : w.plan[0]
      if (mode === 'throw') return Promise.reject(new Error('Failed to fetch'))
      if (mode === 'error') return Promise.resolve({ data: null, error: { code: 'PGRST301', message: 'timeout' } })
      if (mode === 'empty') return Promise.resolve({ data: [], error: null })
      return Promise.resolve({ data: [{ word: 'Pip', meaning_ko: '핍(인물)', occurrences: 41 }, { word: 'marshes', meaning_ko: '습지', occurrences: 12 }], error: null })
    },
  }
}`

const ENTRY = `import { createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { BookSupportVocabPanel } from '@/components/library/books/BookSupportVocabPanel'
window.__rpc = window.__rpc || { calls: [], plan: ['rows'] }
createRoot(document.getElementById('root')).render(h('main', { style: { padding: 24, maxWidth: 720 } },
  h('p', { id: 'before' }, '도서 상세'),
  h(BookSupportVocabPanel, { bookId: 'book-1' })))
window.__ready = true`

async function build(css: string): Promise<string> {
  const out = await esbuild.build({
    stdin: { contents: ENTRY, resolveDir: WEB, loader: 'jsx' },
    bundle: true, write: false, format: 'iife', jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"development"' },
    nodePaths: [resolve(WEB, 'node_modules')],
    loader: { '.tsx': 'tsx', '.ts': 'ts' },
    plugins: [{
      name: 'alias',
      setup(b) {
        b.onResolve({ filter: /^@\/lib\/supabase\/client$/ }, () => ({ path: 'client', namespace: 'stub' }))
        b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: CLIENT_STUB, loader: 'js', resolveDir: WEB }))
        b.onResolve({ filter: /^@\// }, async (a) => b.resolve('./src/' + a.path.slice(2), { resolveDir: WEB, kind: a.kind }))
      },
    }],
  })
  const js = out.outputFiles[0].text
  return `<!DOCTYPE html><html lang="ko" data-skin="tines"><head><meta charset="utf-8"><style>${css}</style></head><body><div id="root"></div><script>${js.replace(/<\/script/g, '<\\/script')}</script></body></html>`
}

const CSS = process.env.APP_CSS ? fs.readFileSync(resolve(process.env.APP_CSS), 'utf8') : ''
const SHOTS = process.env.SHOTS ? resolve(process.env.SHOTS) : null
let browser: Browser
let page: Page
let server: http.Server
let origin = ''
let external = 0
const pageErrors: string[] = []

beforeAll(async () => {
  const html = await build(CSS)
  server = http.createServer((_q, s) => { s.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); s.end(html) })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()))
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  browser = await chromium.launch()
  page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  page.on('pageerror', (e) => pageErrors.push(String(e)))
  await page.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : (external++, r.abort())))
}, 120_000)
afterAll(async () => {
  await browser?.close()
  server?.close()
  expect(external).toBe(0)
})
beforeEach(() => {
  pageErrors.length = 0
})

async function open(plan: string[]) {
  await page.goto(origin + '/')
  await page.evaluate((pl) => { (window as unknown as { __rpc: unknown }).__rpc = { calls: [], plan: pl } }, plan)
  await page.waitForFunction(() => (window as unknown as { __ready?: boolean }).__ready)
}
const header = () => page.getByRole('button', { name: /이 책의 말/ })
const panel = () => page.locator('section[aria-labelledby="support-vocab-title"]')
const retry = () => page.getByRole('button', { name: '다시 불러오기' })
const calls = () => page.evaluate(() => (window as unknown as { __rpc: { calls: unknown[] } }).__rpc.calls.length)
async function settle() {
  await page.waitForFunction(() => !document.body.textContent?.includes('불러오는 중이에요'))
  await page.waitForTimeout(50)
}

describe('「이 책의 말」 조회 실패는 「고유 어휘 없음」이 아니다', () => {
  it.each([
    ['(a) RPC 가 error 로 해결', 'error'],
    ['(b) RPC 가 던짐', 'throw'],
  ] as const)('%s → 불러오지 못함 · 다시 불러오기 · 「없어요」 아님', async (_n, mode) => {
    await open([mode])
    await header().click()
    await settle()
    const t = await panel().innerText()
    expect(t).toContain('이 책의 말을 불러오지 못했어요')
    expect(t).not.toContain('고유 어휘가 없어요')
    expect(await panel().locator('[role="status"]').count()).toBe(1)
    expect(await retry().count()).toBe(1)
    expect(await calls()).toBe(1)
  })

  it('(c) 실패 뒤 「다시 불러오기」(Enter) → 2행 · RPC 정확히 2회', async () => {
    await open(['error', 'rows'])
    await header().click()
    await settle()
    await page.waitForTimeout(300)
    expect(await calls()).toBe(1) // 자동 재시도 없음
    await retry().focus()
    await page.keyboard.press('Enter')
    await settle()
    const t = await panel().innerText()
    expect(t).toContain('marshes')
    expect(t).not.toContain('불러오지 못했어요')
    expect(await calls()).toBe(2)
  })

  it('(d) 성공 [] → 기존 「고유 어휘가 없어요」', async () => {
    await open(['empty'])
    await header().click()
    await settle()
    const t = await panel().innerText()
    expect(t).toContain('이 책에는 따로 안내할 고유 어휘가 없어요')
    expect(await retry().count()).toBe(0)
  })

  it('(e) 성공 행 → 목록 · 닫았다 열어도 다시 부르지 않음', async () => {
    await open(['rows'])
    await header().click()
    await settle()
    expect(await panel().innerText()).toContain('Pip')
    await header().click()
    await header().click()
    await settle()
    expect(await panel().innerText()).toContain('marshes')
    expect(await calls()).toBe(1)
    expect(pageErrors).toEqual([])
  })
})

describe.runIf(!!CSS)('(f) PC — 실제 앱 CSS 실패 상태', () => {
  for (const width of [1280, 1440]) {
    it(`${width}px — 다시 불러오기 44px · 초점 링 · 가로 넘침 0`, async () => {
      await page.setViewportSize({ width, height: 900 })
      await open(['error'])
      await header().focus()
      await page.keyboard.press('Enter')
      await settle()
      await page.keyboard.press('Tab')
      await page.waitForTimeout(400)
      const m = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement
        const r = el.getBoundingClientRect()
        const cs = getComputedStyle(el)
        return {
          text: (el.textContent ?? '').trim(), w: r.width, h: r.height,
          ring: cs.boxShadow !== 'none' || (cs.outlineStyle !== 'none' && cs.outlineWidth !== '0px'),
          overflow: document.documentElement.scrollWidth > window.innerWidth,
        }
      })
      console.log(`[pc ${width}]`, JSON.stringify(m))
      expect(m.text).toBe('다시 불러오기')
      expect(m.h).toBeGreaterThanOrEqual(44)
      expect(m.w).toBeGreaterThanOrEqual(44)
      expect(m.ring).toBe(true)
      expect(m.overflow).toBe(false)
      if (SHOTS) {
        fs.mkdirSync(SHOTS, { recursive: true })
        await page.screenshot({ path: resolve(SHOTS, `book-support-vocab-read-failure-${width}.png`), fullPage: false })
      }
    }, 60_000)
  }
})
