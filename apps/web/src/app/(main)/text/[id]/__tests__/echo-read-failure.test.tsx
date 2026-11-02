// apps/web/src/app/(main)/text/[id]/__tests__/echo-read-failure.test.tsx
// T-0407 — EchoMatch 페이지가 읽기 실패를 「페이지 없음(404)」 · 「연습할 문장이 없어요」 로 말하지 않는다.
// 서버 페이지: Supabase 서버 클라이언트 · notFound · 플레이어는 대역(double) — 실제 Auth · DB 요청 0.
// 재시도: 실제 read-failure.tsx 를 chromium 에 마운트(router.refresh 대역은 Next 처럼 새 prop 이 올 때까지 transition 을 붙잡는다).
// ECHO_SHOTS_DIR 을 주면 PC 1280/1440 화면과 측정값을 남긴다.
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import { join, resolve } from 'node:path'
import type { AddressInfo } from 'node:net'
import { chromium, type Browser, type Page } from '@playwright/test'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

type R = { data: unknown; error: unknown }
const st = vi.hoisted(() => ({
  text: null as unknown as { data: unknown; error: unknown } | 'throw',
  book: { data: { title: 'A Book' }, error: null } as { data: unknown; error: unknown },
  chapter: null as unknown as { data: unknown; error: unknown } | 'throw',
  chunk: null as unknown as { data: unknown; error: unknown } | 'throw',
  notFound: 0,
  calls: [] as string[],
}))

vi.mock('next/navigation', () => ({
  notFound: () => {
    st.notFound++
    throw new Error('NEXT_NOT_FOUND')
  },
  useRouter: () => ({ refresh: () => {}, push: () => {} }),
}))
vi.mock('@/components/echo/EchoMatchPlayerDynamic', () => ({
  EchoMatchPlayerDynamic: ({ sentences }: { sentences: { text: string }[] }) => (
    <div data-testid="echo-player" data-count={sentences.length}>
      {sentences.length === 0 ? '연습할 문장이 없어요. 본문을 확인해주세요.' : sentences.map((s) => s.text).join(' | ')}
    </div>
  ),
}))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    from: (table: string) => {
      st.calls.push(table)
      const pick = (): R | 'throw' => (table === 'texts' ? st.text : table === 'library_books' ? st.book : table === 'library_chapters_master' ? st.chapter : st.chunk)
      const q: Record<string, unknown> = {}
      for (const m of ['select', 'eq']) q[m] = () => q
      q.maybeSingle = () => {
        const r = pick()
        return r === 'throw' ? Promise.reject(new Error('fetch failed')) : Promise.resolve(r)
      }
      return q
    },
  }),
}))

import EchoModePage from '../echo/page'

const USER_TEXT = { id: 't-user', title: 'My text', content: 'First sentence here. Second sentence here.', chapter_title: null, chapter_idx: null, library_book_id: null }
const BOOK_TEXT = { id: 't-book', title: 'Ch', content: null, chapter_title: 'Chapter 1', chapter_idx: 1, library_book_id: 'book-1' }
const CHUNK = 'Alpha sentence of the chapter. Beta sentence of the chapter.'
const MASTER = { chapter_title: 'Chapter 1', sentence_offsets: [0, 31], content_hash: 'h1' }
const FAILED = '따라읽기 본문을 불러오지 못했어요'
const EMPTY = '연습할 문장이 없어요'

async function render(id = 't-book') {
  try {
    return renderToStaticMarkup(await EchoModePage({ params: { id } }))
  } catch (e) {
    if (e instanceof Error && e.message === 'NEXT_NOT_FOUND') return 'NOT_FOUND'
    throw e
  }
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.spyOn(console, 'log').mockImplementation(() => {})
  st.text = { data: BOOK_TEXT, error: null }
  st.book = { data: { title: 'A Book' }, error: null }
  st.chapter = { data: MASTER, error: null }
  st.chunk = { data: { content: CHUNK }, error: null }
  st.notFound = 0
  st.calls = []
})

function expectFailure(html: string, id = 't-book') {
  expect(html).toContain(FAILED)
  expect(html).toContain('role="alert"')
  expect(html).toContain('다시 불러오기')
  expect(html).toContain(`href="/text/${id}?mode=read"`)
  expect(html).not.toContain('data-testid="echo-player"')
  expect(html).not.toContain(EMPTY)
  expect(html).not.toContain('Alpha sentence')
  expect(st.notFound).toBe(0)
}

describe('EchoModePage 읽기 상태', () => {
  it('도서 장 + library_chapters_master 오류 → 읽기 실패(빈 문장 · 플레이어 아님)', async () => {
    st.chapter = { data: null, error: { message: 'timeout' } }
    expectFailure(await render())
  })
  it('도서 장 + 장 조회 throw → 읽기 실패', async () => {
    st.chapter = 'throw'
    expectFailure(await render())
  })
  it('도서 장 + content_chunks 오류 → 읽기 실패(부분 본문 없음)', async () => {
    st.chunk = { data: null, error: { message: 'timeout' } }
    expectFailure(await render())
  })
  it('도서 장 + content_chunks throw → 읽기 실패', async () => {
    st.chunk = 'throw'
    expectFailure(await render())
  })
  it('texts 조회 오류 · throw → 404 가 아니라 읽기 실패', async () => {
    st.text = { data: null, error: { message: 'timeout' } }
    expectFailure(await render())
    st.text = 'throw'
    expectFailure(await render())
  })

  it('회귀: 오류 없이 행이 없으면 지금처럼 404', async () => {
    st.text = { data: null, error: null }
    expect(await render()).toBe('NOT_FOUND')
    expect(st.notFound).toBe(1)
  })
  it('회귀: 사용자 글은 t.content 문장으로 플레이어(도서 조회 없음)', async () => {
    st.text = { data: USER_TEXT, error: null }
    const html = await render('t-user')
    expect(html).toContain('data-testid="echo-player"')
    expect(html).toContain('First sentence here.')
    expect(html).not.toContain(FAILED)
    expect(st.calls).toEqual(['texts'])
  })
  it('회귀: 정상 도서 장은 chunk 본문으로 플레이어', async () => {
    const html = await render()
    expect(html).toContain('Alpha sentence of the chapter.')
    expect(html).not.toContain(FAILED)
  })
  it('회귀: 오류 없이 chunk 행이 없으면 예전 fallback(t.content=null → 기존 빈 문장 표시) 그대로', async () => {
    st.chunk = { data: null, error: null }
    const html = await render()
    expect(html).toContain('data-testid="echo-player"')
    expect(html).not.toContain(FAILED)
  })
})

// ── 실제 read-failure.tsx 재시도 (chromium) ──
const WEB = resolve(__dirname, '../../../../../..')
const SHOTS = process.env.ECHO_SHOTS_DIR ? resolve(process.env.ECHO_SHOTS_DIR) : null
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
  return createElement('a', { ...rest, href, ref, onClick: (e) => { e.preventDefault(); window.__nav.push(href) } })
})`,
}
// Host 가 서버 결과(실패 → 성공)를 흉내 낸다. refresh 는 새 결과가 올 때까지 Suspense 로 transition 을 붙잡는다.
const ENTRY = `import { createElement as h, Suspense, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { EchoReadFailure } from '@/app/(main)/text/[id]/echo/read-failure'
window.__refreshes = 0; window.__nav = []
let setHost = null
let waiting = null
function View({ ok }) {
  return ok ? h('p', { 'data-testid': 'player-stub' }, 'Alpha sentence of the chapter.') : h(EchoReadFailure, { textId: 't-book' })
}
function Gate({ slot }) { if (!slot.done) throw slot.promise; return h(View, { ok: slot.ok }) }
function Host() { const [slot, set] = useState({ ok: false, done: true }); setHost = set; return h(Suspense, { fallback: h('p', null, 'fallback') }, h(Gate, { slot })) }
window.__router = {
  refresh() {
    window.__refreshes++
    const slot = { ok: false, done: false }
    slot.promise = new Promise((r) => { waiting = (ok) => { slot.ok = ok; slot.done = true; r() } })
    setHost(slot)
  },
  push() {}, replace() {}, prefetch() {}, back() {},
}
window.__serve = (ok) => { const w = waiting; waiting = null; w(ok) }
window.__waiting = () => waiting !== null
let root = null
window.__mount = () => { if (root) root.unmount(); root = createRoot(document.getElementById('root')); flushSync(() => root.render(h('div', { style: { maxWidth: '768px', margin: '0 auto' } }, h(Host)))) }
window.__ready = true`

async function buildHtml(css: string): Promise<string> {
  const out = await esbuild.build({
    stdin: { contents: ENTRY, resolveDir: WEB, loader: 'jsx' },
    bundle: true, write: false, format: 'iife', jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"development"' },
    nodePaths: [resolve(WEB, 'node_modules')],
    loader: { '.tsx': 'tsx', '.ts': 'ts' },
    plugins: [{
      name: 'doubles',
      setup(b) {
        b.onResolve({ filter: /^(next\/navigation|next\/link)$/ }, (a) => ({ path: a.path, namespace: 'double' }))
        b.onLoad({ filter: /.*/, namespace: 'double' }, (a) => ({ contents: DOUBLES[a.path]!, loader: 'jsx', resolveDir: WEB }))
        b.onResolve({ filter: /^@\// }, async (a) => b.resolve('./src/' + a.path.slice(2), { resolveDir: WEB, kind: a.kind }))
      },
    }],
  })
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><style>${css}</style></head><body style="background:var(--bg)"><div id="root"></div><script>${out.outputFiles[0]!.text.replace(/<\/script/g, '<\\/script')}</script></body></html>`
}
function buildCss(): string {
  const dir = fs.mkdtempSync(join(os.tmpdir(), 'echo-css-'))
  const tokens = resolve(WEB, '../../packages/design-tokens/src').split('\\').join('/')
  const input = join(dir, 'in.css')
  fs.writeFileSync(input, fs.readFileSync(resolve(WEB, 'src/app/globals.css'), 'utf8').replaceAll('@vocaflow/design-tokens/', tokens + '/'))
  const cfg = join(dir, 'tw.config.cjs')
  const content = [resolve(WEB, 'src/app/(main)/text/[[]id]/echo/*.tsx').split('\\').join('/')]
  fs.writeFileSync(cfg, `const base = require(${JSON.stringify(resolve(WEB, 'tailwind.config.ts'))});\nmodule.exports = { ...(base.default ?? base), content: ${JSON.stringify(content)} };\n`)
  const outCss = join(dir, 'out.css')
  execFileSync(process.execPath, [resolve(WEB, 'node_modules/tailwindcss/lib/cli.js'), '-c', cfg, '-i', input, '-o', outCss], { cwd: WEB, stdio: 'ignore' })
  const css = fs.readFileSync(outCss, 'utf8')
  fs.rmSync(dir, { recursive: true, force: true })
  return css
}

describe('EchoReadFailure — 실제 컴포넌트 재시도 (chromium)', () => {
  let server: http.Server
  let browser: Browser
  let page: Page
  let url = ''
  let external = 0
  const measured: Record<string, unknown> = {}
  type W = Window & { __refreshes: number; __nav: string[]; __mount: () => void; __serve: (ok: boolean) => void; __waiting: () => boolean }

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
  const open = async (width = 1280) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto(url)
    await page.waitForFunction(() => (window as unknown as { __ready?: boolean }).__ready)
    await page.evaluate(() => (window as unknown as W).__mount())
  }
  const tick = () => page.evaluate(() => new Promise((r) => setTimeout(r, 40)))
  const refreshes = () => page.evaluate(() => (window as unknown as W).__refreshes)
  const serve = async (ok: boolean) => { await page.evaluate((x) => (window as unknown as W).__serve(x), ok); await tick() }
  const retry = () => page.getByTestId('echo-read-retry')
  const focusInfo = () => page.evaluate(() => {
    const el = document.activeElement as HTMLElement
    const cs = getComputedStyle(el)
    const transparent = (c: string) => c === 'transparent' || /rgba\(.*,\s*0\)$/.test(c)
    const outline = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 && !transparent(cs.outlineColor)
    const shadow = cs.boxShadow !== 'none' && !transparent(cs.boxShadow)
    const r = el.getBoundingClientRect()
    return { tag: el.tagName, testid: el.getAttribute('data-testid'), text: (el.textContent || '').trim(), visible: outline || shadow, h: r.height, w: r.width }
  })

  it('다시 불러오기: refresh 1번 · 진행 중 Enter 연타/같은 프레임 클릭 무시 · aria-busy · 초점 유지 → 새 결과가 대신한다', async () => {
    await open()
    expect(await page.textContent('body')).toContain(FAILED)
    await retry().focus()
    await page.keyboard.press('Enter')
    await page.keyboard.press('Enter')
    await page.evaluate(() => { const b = document.querySelector<HTMLButtonElement>('[data-testid="echo-read-retry"]')!; b.click(); b.click() })
    await tick()
    expect(await page.evaluate(() => (window as unknown as W).__waiting())).toBe(true)
    expect(await retry().getAttribute('aria-busy')).toBe('true')
    expect(await retry().getAttribute('aria-disabled')).toBe('true')
    expect(await retry().textContent()).toContain('불러오는 중')
    expect((await focusInfo()).testid).toBe('echo-read-retry')
    expect(await refreshes()).toBe(1)
    await serve(true)
    expect(await page.getByTestId('player-stub').count()).toBe(1)
    expect(await refreshes()).toBe(1)
  })

  it('또 실패하면 그대로 정직하게, 자동 재시도 없이 다시 누를 수 있다 · 진행 중에도 본문으로 링크', async () => {
    await open()
    await retry().focus()
    await page.keyboard.press('Enter')
    await page.getByRole('link', { name: '본문으로' }).click()
    expect(await page.evaluate(() => (window as unknown as W).__nav)).toEqual(['/text/t-book?mode=read'])
    await serve(false)
    expect(await page.textContent('body')).toContain('다시 시도했지만 아직 불러오지 못했어요')
    expect(await retry().getAttribute('aria-disabled')).toBe('false')
    await page.evaluate(() => new Promise((r) => setTimeout(r, 300)))
    expect(await refreshes()).toBe(1)
    await retry().focus()
    await page.keyboard.press('Enter')
    await serve(true)
    expect(await refreshes()).toBe(2)
    expect(await page.getByTestId('player-stub').count()).toBe(1)
  })

  for (const width of [1280, 1440]) {
    it(`PC ${width}: Tab 으로 본문으로 · 다시 불러오기 — 보이는 초점 · 44px · overflow 0`, async () => {
      await open(width)
      if (SHOTS) await page.screenshot({ path: join(SHOTS, `pc-${width}-1-failure.png`), fullPage: true })
      const seen: Record<string, Awaited<ReturnType<typeof focusInfo>>> = {}
      for (let i = 0; i < 10 && Object.keys(seen).length < 2; i++) {
        await page.keyboard.press('Tab')
        const f = await focusInfo()
        if (f.text.includes('본문으로')) seen.back = f
        if (f.testid === 'echo-read-retry') seen.retry = f
      }
      for (const k of ['back', 'retry']) {
        expect(seen[k]?.visible).toBe(true)
        expect(seen[k]!.h).toBeGreaterThanOrEqual(44)
        expect(seen[k]!.w).toBeGreaterThanOrEqual(44)
      }
      await retry().focus()
      if (SHOTS) await page.screenshot({ path: join(SHOTS, `pc-${width}-2-retry-focus.png`), fullPage: true })
      await page.keyboard.press('Enter')
      await tick()
      if (SHOTS) await page.screenshot({ path: join(SHOTS, `pc-${width}-3-pending.png`), fullPage: true })
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(overflow).toBeLessThanOrEqual(0)
      await serve(true)
      if (SHOTS) await page.screenshot({ path: join(SHOTS, `pc-${width}-4-recovered.png`), fullPage: true })
      measured[width] = { ...seen, overflow, refreshes: await refreshes() }
    })
  }
})
