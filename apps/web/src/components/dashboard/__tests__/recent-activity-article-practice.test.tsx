// apps/web/src/components/dashboard/__tests__/recent-activity-article-practice.test.tsx
// T-0336 — 실제 RecentActivity 를 chromium 에 마운트(StoryAuthSourceContext 로 인증 원천 주입)해
// 주인 결속(checking · same · 로그아웃 · A→B) · 붙잡힌 링크 핸들러 · 읽기 연습 칸 · 일부 실패 · 키보드를 본다.
// 라우터 · next/link · 인증 원천은 명시적 이중이다 — 실제 Auth · DB · 외부 요청 0.
import { createRequire } from 'node:module'
import http from 'node:http'
import { resolve } from 'node:path'
import type { AddressInfo } from 'node:net'
import { chromium, type Browser, type Page } from '@playwright/test'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

const WEB = resolve(__dirname, '../../../..')

interface Resolved { path: string; namespace?: string }
interface PluginBuild {
  onResolve(o: { filter: RegExp }, cb: (a: { path: string; kind: string }) => Resolved | Promise<Resolved>): void
  onLoad(o: { filter: RegExp; namespace: string }, cb: (a: { path: string }) => { contents: string; loader: string; resolveDir: string }): void
  resolve(p: string, o: { resolveDir: string; kind: string }): Promise<Resolved>
}
const vitestRequire = createRequire(createRequire(resolve(WEB, 'package.json')).resolve('vitest/package.json'))
const esbuild = createRequire(vitestRequire.resolve('vite'))('esbuild') as {
  build(o: Record<string, unknown> & { plugins: { name: string; setup(b: PluginBuild): void }[] }): Promise<{ outputFiles: { text: string }[] }>
}

const DOUBLES: Record<string, string> = {
  'next/navigation': `export function useRouter() { return window.__router }`,
  '@/lib/supabase/client': `export function createClient() { throw new Error('real supabase client blocked in harness') }`,
  'next/link': `import { createElement, forwardRef } from 'react'
export default forwardRef(function Link({ href, prefetch, onClick, ...rest }, ref) {
  return createElement('a', { ...rest, href, ref, onClick: (e) => {
    onClick && onClick(e)
    if (!e.defaultPrevented) { window.__native.push(href); e.preventDefault() }
  } })
})`,
}

const ENTRY = `import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { RecentActivity } from '@/components/dashboard/RecentActivity'
import { StoryAuthSourceContext } from '@/components/library/story/use-story-auth-guard'
window.__native = []; window.__refresh = 0
window.__router = { push() {}, replace() {}, refresh: () => { window.__refresh += 1 }, prefetch() {}, back() {} }
const listeners = new Set(); let pendingBaseline = []
window.__authSource = {
  subscribe(l) { listeners.add(l); return () => listeners.delete(l) },
  currentUserId() { return new Promise((r) => pendingBaseline.push(r)) },
}
window.__baseline = (uid) => { const p = pendingBaseline; pendingBaseline = []; p.forEach((r) => r(uid)) }
window.__emit = (event, userId) => listeners.forEach((l) => l({ event, userId }))
let root = null
window.__mount = (data) => { if (!root) root = createRoot(document.getElementById('root')); flushSync(() => root.render(createElement(StoryAuthSourceContext.Provider, { value: window.__authSource }, createElement('div', { style: { maxWidth: '1100px', padding: '24px' } }, createElement(RecentActivity, { data }))))) }
window.__keep = () => { const a = document.querySelector('a[href^="/practice/article/"]'); const k = Object.keys(a).find((x) => x.startsWith('__reactProps$')); window.__kept = a[k].onClick }
window.__callKept = () => { let prevented = false; window.__kept({ button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, get defaultPrevented() { return prevented }, preventDefault() { prevented = true } }); return prevented }
window.__ready = true`

export async function buildRecentActivityHarness(css = ''): Promise<string> {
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
        b.onResolve({ filter: /^(next\/navigation|next\/link|@\/lib\/supabase\/client)$/ }, (a) => ({ path: a.path, namespace: 'double' }))
        b.onLoad({ filter: /.*/, namespace: 'double' }, (a) => ({ contents: DOUBLES[a.path], loader: 'jsx', resolveDir: WEB }))
        b.onResolve({ filter: /^@\// }, async (a) => b.resolve('./src/' + a.path.slice(2), { resolveDir: WEB, kind: a.kind }))
      },
    }],
  })
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><style>${css}</style></head><body><div id="root"></div><script>${out.outputFiles[0].text.replace(/<\/script/g, '<\\/script')}</script></body></html>`
}

const A = '11111111-1111-4111-8111-111111111111'
const B = '22222222-2222-4222-8222-222222222222'
export const MIXED = {
  failed: false,
  partial: false,
  viewerId: 'user-A',
  items: [
    { id: 'lr:1', source: 'record', module: 'flashcard', href: null, textTitle: 'Vocab T', score: null, isCorrect: true, relativeTime: '1분 전', createdAt: '2026-11-01T08:59:00Z' },
    { id: 'pa:1', source: 'reading_practice', module: null, href: `/practice/article/${A}`, textTitle: 'Lincoln at Gettysburg', score: null, isCorrect: true, relativeTime: '2분 전', createdAt: '2026-11-01T08:58:00Z' },
    { id: 'pa:2', source: 'reading_practice', module: null, href: `/practice/article/${A}`, textTitle: 'Lincoln at Gettysburg', score: null, isCorrect: false, relativeTime: '3분 전', createdAt: '2026-11-01T08:57:00Z' },
    { id: 'pa:3', source: 'reading_practice', module: null, href: `/practice/article/${B}`, textTitle: 'River Towns', score: null, isCorrect: true, relativeTime: '4분 전', createdAt: '2026-11-01T08:56:00Z' },
    { id: 'pa:4', source: 'practice_record', module: null, href: null, textTitle: '연습 기록', score: null, isCorrect: true, relativeTime: '5분 전', createdAt: '2026-11-01T08:55:00Z' },
  ],
}

let server: http.Server
let browser: Browser
let page: Page
let url = ''
let external = 0

beforeAll(async () => {
  const html = await buildRecentActivityHarness()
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

type W = Window & { __mount(d: unknown): void; __baseline(u: string | null): void; __emit(e: string, u: string | null): void; __keep(): void; __callKept(): boolean; __native: string[]; __refresh: number }
const w = <T,>(f: (x: W) => T) => page.evaluate(`(${f.toString()})(window)`) as Promise<T>
const mount = (d: unknown) => page.evaluate((x) => (window as unknown as W).__mount(x), d)
const baseline = (u: string | null) => page.evaluate((x) => (window as unknown as W).__baseline(x), u)
const tick = () => page.evaluate(() => new Promise((r) => setTimeout(r, 30)))
const links = () => page.locator('a[href^="/practice/article/"]')

beforeEach(async () => {
  await page.goto(url)
  await page.waitForFunction(() => (window as unknown as { __ready?: boolean }).__ready)
})

describe('RecentActivity — 읽기 연습 칸과 주인 결속', () => {
  it('확인 전(checking)에는 개인 칸 · 링크 0, 같은 사람으로 확인되면 5칸 · 시도마다 따로 · 제목 링크', async () => {
    await mount(MIXED)
    expect(await page.locator('[data-auth="checking"]').count()).toBe(1)
    expect(await links().count()).toBe(0)
    await baseline('user-A')
    await tick()
    const lis = page.locator('ul[role="list"] > li')
    expect(await lis.count()).toBe(5)
    expect(await links().count()).toBe(3)
    expect(await links().evaluateAll((as) => as.map((a) => [a.getAttribute('href'), a.textContent]))).toEqual([
      [`/practice/article/${A}`, '읽기 연습Lincoln at Gettysburg✓ 맞힘· 2분 전다시 연습 →'],
      [`/practice/article/${A}`, '읽기 연습Lincoln at Gettysburg✗ 다시 볼 것· 3분 전다시 연습 →'],
      [`/practice/article/${B}`, '읽기 연습River Towns✓ 맞힘· 4분 전다시 연습 →'],
    ])
    expect(await page.locator('li[data-source="practice_record"] a').count()).toBe(0)
    expect(await page.locator('li[data-source="practice_record"]').textContent()).toBe('연습 기록✓ 맞힘· 5분 전')
  })

  it('같은 사람이면 클릭 · Tab+Enter 로 다시 연습이 열린다(브라우저 링크 이동 1회씩)', async () => {
    await mount(MIXED)
    await baseline('user-A')
    await tick()
    await links().first().click()
    await links().nth(2).focus()
    await page.keyboard.press('Enter')
    expect(await w((x) => x.__native)).toEqual([`/practice/article/${A}`, `/practice/article/${B}`])
  })

  it('로그아웃되면 칸 · 링크를 숨기고, 붙잡아 둔 A 링크 핸들러도 이동을 막는다', async () => {
    await mount(MIXED)
    await baseline('user-A')
    await tick()
    await w((x) => x.__keep())
    await page.evaluate(() => (window as unknown as W).__emit('SIGNED_OUT', null))
    await tick()
    expect(await links().count()).toBe(0)
    expect(await page.locator('[data-auth="changed"]').count()).toBe(1)
    expect(await w((x) => x.__callKept())).toBe(true)
    expect(await w((x) => x.__native)).toEqual([])
  })

  it('A→B 전환(늦은 A props 포함): B 화면에서 A 의 칸 · 링크 0, 붙잡힌 A 핸들러 이동 0', async () => {
    await mount(MIXED)
    await baseline('user-A')
    await tick()
    await w((x) => x.__keep())
    await page.evaluate(() => (window as unknown as W).__emit('SIGNED_IN', 'user-B'))
    await tick()
    expect(await links().count()).toBe(0)
    // 늦게 도착한 A 의 서버 props 를 다시 그려도 브라우저 신원은 B — 새 경계는 A 를 확인하지 못한다
    await mount({ ...MIXED })
    await tick()
    expect(await links().count()).toBe(0)
    expect(await w((x) => x.__callKept())).toBe(true)
    // B 의 서버 props 로 바뀌면 새 경계 — 기준선이 B 면 B 의 칸만
    await mount({ ...MIXED, viewerId: 'user-B', items: [MIXED.items[4]] })
    await baseline('user-B')
    await tick()
    expect(await page.locator('ul[role="list"] > li').count()).toBe(1)
    expect(await links().count()).toBe(0)
    expect(await w((x) => x.__callKept())).toBe(true)
    expect(await w((x) => x.__native)).toEqual([])
  })

  it('일부 실패(partial)는 기존 칸을 유지하고 「일부를 못 불러왔어요」 + 다시 시도(router.refresh)', async () => {
    await mount({ ...MIXED, partial: true, items: [MIXED.items[0]] })
    await baseline('user-A')
    await tick()
    expect(await page.locator('ul[role="list"] > li').count()).toBe(1)
    expect(await page.getByRole('status').textContent()).toContain('읽기 연습 기록 일부를 못 불러왔어요')
    await page.getByRole('status').getByRole('button', { name: '다시 시도' }).click()
    expect(await w((x) => x.__refresh)).toBe(1)
  })

  it('기존 전체 실패 화면은 그대로', async () => {
    await mount({ items: [], failed: true, partial: false, viewerId: 'user-A' })
    expect(await page.getByRole('alert').textContent()).toContain('최근 학습 활동을 불러오지 못했어요')
  })
})
