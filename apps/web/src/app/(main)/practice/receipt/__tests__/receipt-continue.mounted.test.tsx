// apps/web/src/app/(main)/practice/receipt/__tests__/receipt-continue.mounted.test.tsx
// RECEIPT-LEARNING-CONTINUE-20261103 — 실제 ReceiptViewerGate + ReceiptContinueLinks 를 chromium 에 마운트(통제된 인증 원천).
//   같은 사람(same)일 때만 링크가 보이고, 확인 중 · 다른 계정으로 바뀌면 숨는다. RC_CSS(실제 앱 CSS)를 주면 PC 1280 · 1440 에서
//   키보드 Tab 순서 · 44px · 초점 표시 · 넘침을 재고, RC_SHOTS 에 화면을 남긴다. 실제 Auth · DB 0.
import fs from 'node:fs'
import { createRequire } from 'node:module'
import http from 'node:http'
import { resolve } from 'node:path'
import type { AddressInfo } from 'node:net'
import { chromium, type Browser, type Page } from '@playwright/test'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

const WEB = resolve(__dirname, '../../../../../..')
const GATE = resolve(WEB, 'src/app/(main)/practice/receipt/[attemptId]/ReceiptViewerGate.tsx')
const LINKS = resolve(WEB, 'src/app/(main)/practice/receipt/[attemptId]/ReceiptContinueLinks.tsx')
const CSS = process.env.RC_CSS ? fs.readFileSync(resolve(process.env.RC_CSS), 'utf8') : ''
const SHOTS = process.env.RC_SHOTS ? resolve(process.env.RC_SHOTS) : null

const vitestRequire = createRequire(createRequire(resolve(WEB, 'package.json')).resolve('vitest/package.json'))
interface Resolved { path: string; namespace?: string }
interface PluginBuild {
  onResolve(o: { filter: RegExp }, cb: (a: { path: string; kind: string }) => Resolved | Promise<Resolved> | undefined): void
  onLoad(o: { filter: RegExp; namespace: string }, cb: (a: { path: string }) => { contents: string; loader: string; resolveDir: string }): void
  resolve(p: string, o: { resolveDir: string; kind: string }): Promise<Resolved>
}
const esbuild = createRequire(vitestRequire.resolve('vite'))('esbuild') as {
  build(o: Record<string, unknown> & { plugins: { name: string; setup(b: PluginBuild): void }[] }): Promise<{ outputFiles: { text: string }[] }>
}

const LINK_DOUBLE = [
  "import { createElement, forwardRef } from 'react'",
  'export default forwardRef(function Link({ href, prefetch, ...rest }, ref) { return createElement("a", { ...rest, href, "data-prefetch": String(prefetch), ref }) })',
].join('\n')

const TEXT = '22222222-2222-4222-8222-222222222222'
const SET = '33333333-3333-4333-8333-333333333333'
const NEXT = { textHref: `/text/${TEXT}`, wordsHref: `/wordvault/browse?filter=${encodeURIComponent(`set:${SET}`)}&from=${encodeURIComponent(`/text/${TEXT}`)}` }

const ENTRY = [
  "import { createElement as h } from 'react'",
  "import { createRoot } from 'react-dom/client'",
  "import { flushSync } from 'react-dom'",
  "import { ReceiptViewerGate } from '__gate__'",
  "import { ReceiptContinueLinks } from '__links__'",
  "import { StoryAuthSourceContext } from '@/components/library/story/use-story-auth-guard'",
  'let listener = null',
  'let baseline = null',
  'const auth = { subscribe(l) { listener = l; return () => { listener = null } }, currentUserId: () => new Promise((r) => { baseline = r }) }',
  'window.__event = (event, userId) => listener && listener({ event, userId })',
  'window.__baseline = (uid) => baseline && baseline(uid)',
  'window.__mount = (viewerId, next) => {',
  "  const root = createRoot(document.getElementById('root'))",
  "  const LINK = 'inline-flex min-h-[44px] w-fit items-center gap-1 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] px-4 font-display text-[13px] font-[700] text-[var(--t1)] no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]'",
  '  flushSync(() => root.render(h(StoryAuthSourceContext.Provider, { value: auth },',
  "    h('div', { style: { maxWidth: 520, margin: '40px auto' } },",
  '      h(ReceiptViewerGate, { viewerId },',
  "        h('p', { 'data-testid': 'private' }, '그때 받은 피드백'),",
  "        h('div', { className: 'flex flex-wrap gap-2' },",
  "          h('a', { href: '/practice/article/x', className: LINK, 'data-testid': 'receipt-practice-again' }, '이 글의 연습 다시 열기'),",
  '          h(ReceiptContinueLinks, { next })))))))',
  '}',
  'window.__ready = true',
].join('\n')

async function buildHtml(): Promise<string> {
  const out = await esbuild.build({
    stdin: { contents: ENTRY, resolveDir: WEB, loader: 'jsx' },
    bundle: true, write: false, format: 'iife', jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"development"' },
    nodePaths: [resolve(WEB, 'node_modules')],
    loader: { '.tsx': 'tsx', '.ts': 'ts' },
    plugins: [{
      name: 'doubles',
      setup(b) {
        b.onResolve({ filter: /^__gate__$/ }, () => ({ path: GATE }))
        b.onResolve({ filter: /^__links__$/ }, () => ({ path: LINKS }))
        b.onResolve({ filter: /^next\/link$/ }, (a) => ({ path: a.path, namespace: 'double' }))
        b.onLoad({ filter: /.*/, namespace: 'double' }, () => ({ contents: LINK_DOUBLE, loader: 'jsx', resolveDir: WEB }))
        b.onResolve({ filter: /^@\// }, async (a) => b.resolve('./src/' + a.path.slice(2), { resolveDir: WEB, kind: a.kind }))
      },
    }],
  })
  const js = out.outputFiles[0]!.text.replace(/<\/script/g, '<\\/script')
  return `<!DOCTYPE html><html lang="ko" data-skin="tines"><head><meta charset="utf-8"><style>${CSS}</style></head><body><div id="root"></div><script>${js}</script></body></html>`
}

type W = Window & { __event: (e: string, uid: string | null) => void; __baseline: (uid: string | null) => void; __mount: (v: string, n: unknown) => void; __ready?: boolean }
let server: http.Server
let browser: Browser
let page: Page
let url = ''
let external = 0
const pageErrors: string[] = []

beforeAll(async () => {
  const html = await buildHtml()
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

const tick = (ms = 40) => page.evaluate((t) => new Promise((r) => setTimeout(r, t)), ms)
const mount = async (next: unknown = NEXT) => { await page.evaluate(([n]) => (window as unknown as W).__mount('user-a', n), [next] as const); await tick() }
const baseline = async (uid: string | null) => { await page.evaluate((u) => (window as unknown as W).__baseline(u), uid); await tick() }
const event = async (e: string, uid: string | null) => { await page.evaluate(([x, u]) => (window as unknown as W).__event(x as string, u as string | null), [e, uid] as const); await tick() }
const links = () => page.locator('[data-testid="receipt-read-text"], [data-testid="receipt-scope-words"]').count()

beforeEach(async () => {
  pageErrors.length = 0
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto(url)
  await page.waitForFunction(() => (window as unknown as W).__ready, undefined, { timeout: 10_000 })
})

describe('지난 기록의 이어 가기 링크 — 같은 사람 동안만(실제 Gate · 통제된 인증)', () => {
  it('확인 중 숨김 → 같은 사람 보임(정확한 주소 · prefetch=false) → 다른 계정으로 바뀌면 곧바로 숨김', async () => {
    await mount()
    expect(await links()).toBe(0)
    await baseline('user-a')
    expect(await page.getByTestId('receipt-read-text').getAttribute('href')).toBe(NEXT.textHref)
    expect(await page.getByTestId('receipt-scope-words').getAttribute('href')).toBe(NEXT.wordsHref)
    expect(await page.getByTestId('receipt-read-text').getAttribute('data-prefetch')).toBe('false')
    expect(await page.getByTestId('receipt-scope-words').getAttribute('data-prefetch')).toBe('false')
    await event('SIGNED_IN', 'user-b')
    expect(await links()).toBe(0)
    expect(await page.getByTestId('private').count()).toBe(0)
    expect(pageErrors).toEqual([])
  })

  it('단어 링크 없음(vocab unknown) → 내 글만', async () => {
    await mount({ textHref: NEXT.textHref, wordsHref: null })
    await baseline('user-a')
    expect(await page.getByTestId('receipt-read-text').count()).toBe(1)
    expect(await page.getByTestId('receipt-scope-words').count()).toBe(0)
  })

  it.runIf(!!CSS)('PC 1280 · 1440 — Tab 순서(연습 → 내 글 → 단어) · 44px · 초점 표시 · 넘침 없음', async () => {
    await mount()
    await baseline('user-a')
    for (const w of [1280, 1440]) {
      await page.setViewportSize({ width: w, height: 900 })
      await tick()
      await page.getByTestId('receipt-practice-again').focus()
      for (const id of ['receipt-read-text', 'receipt-scope-words']) {
        await page.keyboard.press('Tab')
        const f = await page.evaluate(() => {
          const el = document.activeElement as HTMLElement
          const cs = getComputedStyle(el)
          return { id: el.getAttribute('data-testid'), h: el.getBoundingClientRect().height, ring: `${cs.boxShadow}|${cs.outlineStyle}` }
        })
        expect(f.id).toBe(id)
        expect(f.h).toBeGreaterThanOrEqual(44)
        expect(f.ring).not.toBe('none|none')
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
      if (SHOTS) await page.screenshot({ path: resolve(SHOTS, `receipt-continue-${w}.png`), fullPage: true })
    }
  })
})
