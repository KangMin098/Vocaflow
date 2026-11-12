// apps/web/src/app/(main)/library/books/[bookId]/__tests__/enroll-cta-failure.test.tsx
//
// T-0471 — 도서 상세 「내 학습에 추가」: 실패 원문(RPC · DB · 'unknown')을 학습자에게 보이지 않고, 고정 한국어 문구를 role=alert 로 알린다.
//   단추는 44px 이상(이전 40px).
//   (a) enrollBook 이 Error 로 거부 → alert 고정 문구 · 원문 없음 · 단추 다시 사용 가능 · 이동 없음
//   (b) Error 아닌 값으로 거부 → 같은 고정 문구('unknown' 아님)
//   (c) PC 1280 · 1440(실제 앱 CSS): 단추 높이 ≥ 44 · 초점 링 · 가로 넘침 0(+ 실패 상태 화면 저장) — APP_CSS 필수
//   (d) ['t1'] 로 해결 → /text/t1 으로 정확히 1회 이동(Enter 두 번이어도)
//   (e) (a) 뒤 다시 눌러 해결 → alert 사라지고 이동
// 실제 UserPreviewClient 를 esbuild 로 묶어 chromium 에 마운트한다. 대역은 경계만: enroll(window 로 결과 지정) · next/navigation(push 기록) ·
//   next/link · supabase client · 무거운 자식(BookContentReader 는 footerSlot 만 · BookDetailClient · BookSupportVocabPanel). 외부 요청 0.
import fs from 'node:fs'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { chromium, type Browser, type Page } from '@playwright/test'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

const WEB = resolve(__dirname, '../../../../../../..')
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

const STUBS: Record<string, string> = {
  enroll: `export function enrollBook() {
    const w = window.__enroll; w.calls++
    const mode = w.plan.length > 1 ? w.plan.shift() : w.plan[0]
    if (mode === 'error') return Promise.reject(new Error('enrollBook failed: permission denied for function enroll_library_book'))
    if (mode === 'nonerror') return Promise.reject('boom')
    return new Promise((r) => setTimeout(() => r(['t1']), 30))
  }`,
  navigation: `export function useRouter() { return { push: (u) => { window.__pushed.push(u) }, refresh() {}, replace() {} } }`,
  link: `import { createElement } from 'react'
    export default function Link({ href, prefetch, ...p }) { return createElement('a', { href: typeof href === 'string' ? href : '#', ...p }) }`,
  client: `export function createClient() { return {} }`,
  reader: `import { createElement } from 'react'
    export function BookContentReader({ footerSlot }) { return createElement('section', { id: 'reader' }, footerSlot) }`,
  detail: `export function BookDetailClient() { return null }`,
  support: `export function BookSupportVocabPanel() { return null }`,
}
const STUB_MAP: Array<[RegExp, string]> = [
  [/^@\/lib\/library\/enroll$/, 'enroll'],
  [/^next\/navigation$/, 'navigation'],
  [/^next\/link$/, 'link'],
  [/^@\/lib\/supabase\/client$/, 'client'],
  [/^@\/components\/library\/reader\/BookContentReader$/, 'reader'],
  [/^@\/components\/library\/books\/BookDetailClient$/, 'detail'],
  [/^@\/components\/library\/books\/BookSupportVocabPanel$/, 'support'],
]

const ENTRY = `import { createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { UserPreviewClient } from '@/app/(main)/library/books/[bookId]/UserPreviewClient'
window.__enroll = window.__enroll || { calls: 0, plan: ['ok'] }
window.__pushed = []
createRoot(document.getElementById('root')).render(h('main', { style: { padding: 24, maxWidth: 760, margin: '0 auto' } },
  h(UserPreviewClient, {
    bookId: 'book-1', title: 'Great Expectations', author: 'Charles Dickens', cefrLevel: 'B2', cefrBand: 'B2', bookVLevel: 7,
    vLevelCentroid: null, cefrjLevel: null, cefrjConfidence: null, fleschKincaidGrade: null, fleschReadingEase: null, lemmaCoveragePct: null,
    totalWordCount: 1000, readingMinutes: 30, chapters: [], initialContent: null, chapterSets: [], composerSets: [], subscribedIds: [], isLoggedIn: !new URLSearchParams(location.search).has('guest'),
  })))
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
        for (const [re, key] of STUB_MAP) b.onResolve({ filter: re }, () => ({ path: key, namespace: 'stub' }))
        b.onLoad({ filter: /.*/, namespace: 'stub' }, (a) => ({ contents: STUBS[a.path], loader: 'jsx', resolveDir: WEB }))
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

async function open(plan: string[], isLoggedIn = true) {
  await page.goto(origin + '/' + (isLoggedIn ? '' : '?guest=1'))
  await page.evaluate((pl) => { (window as unknown as { __enroll: unknown }).__enroll = { calls: 0, plan: pl } }, plan)
  await page.waitForFunction(() => (window as unknown as { __ready?: boolean }).__ready)
}
const cta = () => page.getByRole('button', { name: /내 학습에 추가|추가 중/ })
const footer = () => page.locator('#reader')
const state = () => page.evaluate(() => ({ calls: (window as unknown as { __enroll: { calls: number } }).__enroll.calls, pushed: (window as unknown as { __pushed: string[] }).__pushed }))
const settle = () => page.waitForTimeout(150)

describe('「내 학습에 추가」 실패는 원문이 아니라 알림으로', () => {
  it('비로그인은 등록 요청 · 이동 없이 그 자리에서 이유를 보여 주고, 가입/로그인은 지금 위치로 돌아온다(J02)', async () => {
    await open(['error'], false)
    expect(await cta().innerText()).toContain('로그인')
    await cta().focus()
    await page.keyboard.press('Enter')
    await settle()
    expect(await state()).toEqual({ calls: 0, pushed: [] })
    const gate = footer().locator('[data-account-gate="enroll_book"]')
    expect(await gate.count()).toBe(1)
    // 초점이 설명 제목으로 옮겨 간다
    expect(await page.evaluate(() => document.activeElement?.tagName)).toBe('H2')
    expect(await gate.innerText()).toContain('장마다 어디까지 읽었는지')
    const ret = encodeURIComponent('/?guest=1')
    expect(await gate.getByRole('link', { name: /가입/ }).getAttribute('href')).toBe('/signup?next=' + ret)
    expect(await gate.getByRole('link', { name: /로그인/ }).getAttribute('href')).toBe('/login?next=' + ret)
    // 「지금은 둘러보기」 → 설명이 닫히고 초점은 원래 단추로(막다른 길 없음)
    await gate.getByRole('button', { name: '지금은 둘러보기' }).click()
    await settle()
    expect(await gate.count()).toBe(0)
    expect(await page.evaluate(() => document.activeElement?.textContent ?? '')).toContain('로그인하고 내 학습에 추가')
    expect(await state()).toEqual({ calls: 0, pushed: [] })
  })

  it('(a) Error 로 거부 → role=alert 고정 문구 · 원문 없음 · 단추 다시 사용 · 이동 없음', async () => {
    await open(['error'])
    await cta().focus()
    await page.keyboard.press('Enter')
    await settle()
    const alert = footer().locator('[role="alert"]')
    expect(await alert.count()).toBe(1)
    expect((await alert.innerText()).trim()).toBe('내 학습에 추가하지 못했어요 — 다시 눌러 주세요.')
    const t = await footer().innerText()
    expect(t).not.toContain('enrollBook failed')
    expect(t).not.toContain('permission denied')
    expect(await cta().isEnabled()).toBe(true)
    expect(await state()).toEqual({ calls: 1, pushed: [] })
  })

  it("(b) Error 아닌 값으로 거부 → 같은 고정 문구('unknown' 아님)", async () => {
    await open(['nonerror'])
    await cta().click()
    await settle()
    const t = await footer().innerText()
    expect(t).toContain('내 학습에 추가하지 못했어요')
    expect(t).not.toContain('unknown')
  })

  it('(d) 해결 → /text/t1 로 정확히 1회(Enter 두 번이어도)', async () => {
    await open(['ok'])
    await cta().focus()
    await page.keyboard.press('Enter')
    await page.keyboard.press('Enter')
    await page.waitForTimeout(300)
    expect(await state()).toEqual({ calls: 1, pushed: ['/text/t1'] })
  })

  it('(e) (a) 뒤 다시 눌러 해결 → alert 사라지고 이동', async () => {
    await open(['error', 'ok'])
    await cta().click()
    await settle()
    expect(await footer().locator('[role="alert"]').count()).toBe(1)
    await cta().click()
    await page.waitForTimeout(300)
    expect(await footer().locator('[role="alert"]').count()).toBe(0)
    expect(await state()).toEqual({ calls: 2, pushed: ['/text/t1'] })
    expect(pageErrors).toEqual([])
  })
})

describe.runIf(!!CSS)('(c) PC — 실제 앱 CSS 단추 44px', () => {
  for (const width of [1280, 1440]) {
    it(`${width}px — 단추 높이 ≥ 44 · 초점 링 · 가로 넘침 0`, async () => {
      await page.setViewportSize({ width, height: 900 })
      await open(['error'])
      await cta().focus()
      await page.keyboard.press('Enter')
      await settle()
      await cta().focus()
      await page.waitForTimeout(400)
      const m = await cta().evaluate((el) => {
        const r = el.getBoundingClientRect()
        const cs = getComputedStyle(el)
        return {
          w: r.width, h: r.height, focused: el === document.activeElement,
          ring: cs.boxShadow !== 'none' || (cs.outlineStyle !== 'none' && cs.outlineWidth !== '0px'),
          overflow: document.documentElement.scrollWidth > window.innerWidth,
        }
      })
      console.log(`[pc ${width}]`, JSON.stringify(m))
      expect(m.focused).toBe(true)
      expect(m.h).toBeGreaterThanOrEqual(44)
      expect(m.ring).toBe(true)
      expect(m.overflow).toBe(false)
      if (SHOTS) {
        fs.mkdirSync(SHOTS, { recursive: true })
        await page.screenshot({ path: resolve(SHOTS, `enroll-cta-failure-${width}.png`), fullPage: false })
      }
    }, 60_000)
  }
})
