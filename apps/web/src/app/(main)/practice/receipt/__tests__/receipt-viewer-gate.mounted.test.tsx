// apps/web/src/app/(main)/practice/receipt/__tests__/receipt-viewer-gate.mounted.test.tsx
// T-0503 F04 — 실제 ReceiptViewerGate(useStoryAuthGuard)를 chromium 에 마운트하고 통제된 인증 원천으로 A→B · 로그아웃 · 늦은 기준선 ·
//   낡은 props 를 만든다. 실제 Auth · DB 0. uid 는 비교에만 쓰고 화면에 나오지 않는다.
import { createRequire } from 'node:module'
import http from 'node:http'
import { resolve } from 'node:path'
import type { AddressInfo } from 'node:net'
import { chromium, type Browser, type Page } from '@playwright/test'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

const WEB = resolve(__dirname, '../../../../../..')
const GATE = resolve(WEB, 'src/app/(main)/practice/receipt/[attemptId]/ReceiptViewerGate.tsx')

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
  'export default forwardRef(function Link({ href, prefetch, ...rest }, ref) { return createElement("a", { ...rest, href, ref }) })',
].join('\n')

// 통제된 인증 원천 — 구독 리스너와 기준선(currentUserId) 응답을 테스트가 쥔다
const ENTRY = [
  "import { createElement as h } from 'react'",
  "import { createRoot } from 'react-dom/client'",
  "import { flushSync } from 'react-dom'",
  "import { ReceiptViewerGate } from '__gate__'",
  "import { StoryAuthSourceContext } from '@/components/library/story/use-story-auth-guard'",
  'let listener = null',
  'let baseline = null',
  'const auth = {',
  '  subscribe(l) { listener = l; return () => { listener = null } },',
  '  currentUserId: () => new Promise((resolve) => { baseline = resolve }),',
  '}',
  'window.__event = (event, userId) => listener && listener({ event, userId })',
  'window.__baseline = (uid) => baseline && baseline(uid)',
  'let root = null',
  'window.__mount = (viewerId) => {',
  "  if (!root) root = createRoot(document.getElementById('root'))",
  '  flushSync(() => root.render(h(StoryAuthSourceContext.Provider, { value: auth },',
  "    h(ReceiptViewerGate, { viewerId }, h('p', { 'data-testid': 'private' }, 'PRIVATE-QUESTION-AND-FEEDBACK'), h('a', { href: '/practice/article/x', 'data-testid': 'private-link' }, 'again')))))",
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
        b.onResolve({ filter: /^next\/link$/ }, (a) => ({ path: a.path, namespace: 'double' }))
        b.onLoad({ filter: /.*/, namespace: 'double' }, () => ({ contents: LINK_DOUBLE, loader: 'jsx', resolveDir: WEB }))
        b.onResolve({ filter: /^@\// }, async (a) => b.resolve('./src/' + a.path.slice(2), { resolveDir: WEB, kind: a.kind }))
      },
    }],
  })
  const js = out.outputFiles[0]!.text.replace(/<\/script/g, '<\\/script')
  return '<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"></head><body><div id="root"></div><script>' + js + '</script></body></html>'
}

type W = Window & { __event: (e: string, uid: string | null) => void; __baseline: (uid: string | null) => void; __mount: (viewerId: string) => void; __ready?: boolean }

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
const mount = async (viewerId: string) => { await page.evaluate((v) => (window as unknown as W).__mount(v), viewerId); await tick() }
const baseline = async (uid: string | null) => { await page.evaluate((u) => (window as unknown as W).__baseline(u), uid); await tick() }
const event = async (e: string, uid: string | null) => { await page.evaluate(([x, u]) => (window as unknown as W).__event(x as string, u as string | null), [e, uid] as const); await tick() }
const shown = () => page.getByTestId('private').count()
const hidden = () => page.getByTestId('receipt-viewer-hidden').getAttribute('data-viewer')

beforeEach(async () => {
  pageErrors.length = 0
  await page.goto(url)
  await page.waitForFunction(() => (window as unknown as W).__ready, undefined, { timeout: 10_000 })
})

describe('F04 — 지난 기록은 같은 사람으로 확인된 동안만 (실제 ReceiptViewerGate · 통제된 인증 원천)', () => {
  it('확인 전에는 숨김 → 기준선 A → 보임 → 다른 탭에서 B 로 바뀜 → 곧바로 숨김(요청 없이)', async () => {
    await mount('user-a')
    expect(await shown()).toBe(0)
    expect(await hidden()).toBe('checking')
    await baseline('user-a')
    expect(await shown()).toBe(1)
    await event('SIGNED_IN', 'user-b')
    expect(await shown()).toBe(0)
    expect(await page.getByTestId('private-link').count()).toBe(0)
    expect(await hidden()).toBe('changed')
    expect(await page.locator('#root').innerText()).not.toContain('user-')
  })
  it('보이던 중 로그아웃 → 숨김', async () => {
    await mount('user-a')
    await baseline('user-a')
    await event('SIGNED_OUT', null)
    expect(await shown()).toBe(0)
    expect(await hidden()).toBe('changed')
  })
  it('늦은 기준선: 기다리는 사이 B 이벤트가 오면 늦게 온 A 기준선으로 되살리지 않는다', async () => {
    await mount('user-a')
    await event('SIGNED_IN', 'user-b')
    await baseline('user-a')
    expect(await shown()).toBe(0)
  })
  it('기준선이 B 면 처음부터 숨김', async () => {
    await mount('user-a')
    await baseline('user-b')
    expect(await shown()).toBe(0)
    expect(await hidden()).toBe('changed')
  })
  it('낡은 props: 같은 화면에서 viewer 가 A→B 로 바뀌면(브라우저는 A) 숨김', async () => {
    await mount('user-a')
    await baseline('user-a')
    expect(await shown()).toBe(1)
    await mount('user-b')
    await baseline('user-a')
    expect(await shown()).toBe(0)
    expect(pageErrors).toEqual([])
  })
})
