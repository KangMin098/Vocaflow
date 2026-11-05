// apps/web/src/components/practice/__tests__/article-outcome-unknown-banner.mounted.test.tsx
// 180-min path push — 결과 모름(outcomeUnknown) 뒤 DcpPlayer 의 빨간 「채점을 못 했어요 — 「제출」을 한 번 더 눌러 주세요」 가
// Bridge 의 「같은 답을 바로 다시 보내면 두 번 기록될 수 있어요」 와 충돌하지 않는지(재전송을 부추기지 않는지) 실제 Bridge → DcpPlayer 로 본다.
// 하네스는 article-receipt-link.mounted.test.tsx 와 같다(대역: 제출 · 인증 원천 · next/* · 서버 action). 실제 Auth · DB 0.
import { createRequire } from 'node:module'
import fs from 'node:fs'
import http from 'node:http'
import { resolve } from 'node:path'
import type { AddressInfo } from 'node:net'
import { chromium, type Browser, type Page } from '@playwright/test'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

const WEB = resolve(__dirname, '../../../..')
const CSS = process.env.RECEIPT_CSS ? fs.readFileSync(resolve(process.env.RECEIPT_CSS), 'utf8') : ''
const SHOTS = process.env.RECEIPT_SHOTS ? resolve(process.env.RECEIPT_SHOTS) : null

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

const DOUBLES: Record<string, string> = {
  'next/navigation': `export function useRouter() { return { push() {}, replace() {}, refresh() {}, prefetch() {}, back() {} } }
export function usePathname() { return '/practice/article/a' }
export function useSearchParams() { return new URLSearchParams() }`,
  'next/link': `import { createElement, forwardRef } from 'react'
export default forwardRef(function Link({ href, prefetch, ...rest }, ref) {
  return createElement('a', { ...rest, href: typeof href === 'string' ? href : String(href.pathname ?? ''), ref, onClick: (e) => { e.preventDefault() } })
})`,
  'next/image': `import { createElement } from 'react'
export default function Image({ src, alt, ...rest }) { return createElement('span', { 'data-img': src }) }`,
  'server-only': `export {}`,
  '@/lib/learner/article-practice-actions': `export async function submitArticlePractice() { window.__serverCalls++; throw new Error('server action must not be called') }`,
  '@/lib/learner/dcp-actions': `export async function gradeDcpItem() { window.__serverCalls++; throw new Error('server action must not be called') }
export async function recordDcpErrorCause() { return { ok: true } }`,
}

const ENTRY = `import { createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { ArticlePracticeBridge } from '@/components/practice/ArticlePracticeBridge'
import { StoryAuthSourceContext } from '@/components/library/story/use-story-auth-guard'
window.__serverCalls = 0
window.__submits = []
window.__reloads = []
const listeners = new Set()
const auth = { subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener) }, currentUserId: async () => 'owner-a', testOnlyKnownUserId: () => 'owner-a' }
window.__changeAccount = () => { for (const listener of listeners) listener({ event: 'SIGNED_IN', userId: 'owner-b' }) }
const submit = (...args) => new Promise((resolve, reject) => {
  window.__submits.push({ args: JSON.parse(JSON.stringify(args)), argc: args.length, resolve, reject })
})
const reloadGoals = (owner) => new Promise((resolve, reject) => { window.__reloads.push({ owner, resolve, reject }) })
let root = null
window.__mount = (props) => {
  if (!root) root = createRoot(document.getElementById('root'))
  flushSync(() => root.render(h(StoryAuthSourceContext.Provider, { value: auth },
    h('main', { style: { maxWidth: '760px', margin: '0 auto', padding: '24px 16px' } },
      h(ArticlePracticeBridge, { articleId: 'article-1', textId: 't1', ownerId: 'owner-a', vocab: { kind: 'unknown' }, submit, reloadGoals, ...props })))))
}
window.__settle = (i, value) => window.__submits[i].resolve(value)
window.__reject = (i) => window.__submits[i].reject(new TypeError('Failed to fetch'))
window.__settleReload = (i, value) => window.__reloads[i].resolve(value)
window.__ready = true`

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
        b.onResolve({ filter: /^(next\/navigation|next\/link|next\/image|server-only|@\/lib\/learner\/article-practice-actions|@\/lib\/learner\/dcp-actions)$/ }, (a) => ({ path: a.path, namespace: 'double' }))
        b.onLoad({ filter: /.*/, namespace: 'double' }, (a) => ({ contents: DOUBLES[a.path]!, loader: 'jsx', resolveDir: WEB }))
        b.onResolve({ filter: /^@\// }, async (a) => b.resolve('./src/' + a.path.slice(2), { resolveDir: WEB, kind: a.kind }))
      },
    }],
  })
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><style>${CSS}</style></head><body style="background:var(--bg2)"><div id="root"></div><script>${out.outputFiles[0]!.text.replace(/<\/script/g, '<\\/script')}</script></body></html>`
}

// 합성 문항 두 개(같은 글) — 영수증 응답 모양은 동결 인터페이스(receipt.attemptId === attempt_id)
const ITEM = (id: string, passage: string) => ({
  id, type: 'title', paragraphIdx: 0,
  payload: { passage, choices: ['one', 'two', 'three', 'four', 'five'], stemKo: '다음 글의 제목으로 가장 적절한 것은?', underline: null, summarySentence: null },
})
const ITEMS = [ITEM('11111111-1111-4111-8111-111111111111', 'PASSAGE-ONE sentence.'), ITEM('22222222-2222-4222-8222-222222222222', 'PASSAGE-TWO sentence.')]

let server: http.Server
let browser: Browser
let page: Page
let url = ''
let external = 0
const pageErrors: string[] = []

type Sub = { args: unknown[]; argc: number }
type W = Window & { __serverCalls: number; __submits: Sub[]; __mount: (p: Record<string, unknown>) => void; __settle: (i: number, v: unknown) => void; __reject: (i: number) => void; __changeAccount: () => void; __ready?: boolean }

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

async function fresh(props: Record<string, unknown> = { items: ITEMS }, width = 1280) {
  pageErrors.length = 0
  await page.setViewportSize({ width, height: 900 })
  await page.goto(url)
  await page.waitForFunction(() => (window as unknown as W).__ready, undefined, { timeout: 10_000 })
    .catch(() => { throw new Error('harness not ready: ' + pageErrors.join(' | ')) })
  await page.evaluate((p) => (window as unknown as W).__mount(p), props)
  await tick()
}
const tick = (ms = 60) => page.evaluate((t) => new Promise((r) => setTimeout(r, t)), ms)
const submits = () => page.evaluate(() => (window as unknown as W).__submits.map((s) => ({ args: s.args, argc: s.argc })))
const settle = async (i: number, v: unknown) => { await page.evaluate(([j, x]) => (window as unknown as W).__settle(j as number, x), [i, v] as const); await tick() }
const answer = async () => {
  await page.locator('[role="radio"]:not(input)').nth(1).click()
  await page.getByRole('button', { name: '제출', exact: true }).click()
  await tick()
}
const next = async () => {
  await page.getByRole('button', { name: /다음/ }).first().click()
  await tick()
}
void next

beforeEach(() => fresh())

const UNKNOWN = { ok: false, error: '제출한 답이 저장됐는지 확인하지 못했어요. 같은 답을 바로 다시 보내면 두 번 기록될 수 있어요.', outcomeUnknown: true }
const root = () => page.locator('#root').innerText()

describe('결과 모름 — 다시 제출하라는 빨간 안내를 띄우지 않는다', () => {
  it('전송 Promise 거부 → 결과 모름 안내 · 재제출 유도 없음 · 고른 답 유지', async () => {
    await answer()
    await page.evaluate(() => (window as unknown as W).__reject(0))
    await tick()
    const t = await root()
    expect(t).toContain('저장됐는지 확인하지 못했어요')
    expect(t).not.toContain('채점을 못 했어요')
    expect(t).not.toContain('한 번 더 눌러')
    expect(t).not.toContain('Failed to fetch')
    expect(await page.locator('[role="alert"]').count()).toBe(0)
    expect(await page.locator('[role="radio"]:not(input)').nth(1).getAttribute('aria-checked')).toBe('true')
    expect(await page.getByRole('button', { name: '제출', exact: true }).count()).toBe(1)
    expect(await submits()).toHaveLength(1)
    expect(pageErrors).toEqual([])
  })
  it('계정 전환 뒤 전송 Promise 거부 → 옛 안내 · 지문 · 재제출 유도 없음', async () => {
    await answer()
    await page.evaluate(() => {
      const w = window as unknown as W
      w.__changeAccount()
      w.__reject(0)
    })
    await tick()
    const t = await root()
    expect(t).toContain('로그인 상태가 바뀌었어요')
    expect(t).not.toContain('저장됐는지 확인하지 못했어요')
    expect(t).not.toContain('PASSAGE-ONE')
    expect(t).not.toContain('채점을 못 했어요')
    expect(t).not.toContain('한 번 더 눌러')
    expect(await page.getByRole('button', { name: '제출', exact: true }).count()).toBe(0)
    expect(await submits()).toHaveLength(1)
    expect(pageErrors).toEqual([])
  })
  it('outcomeUnknown → 중립 안내만 · 「채점을 못 했어요」 · 「한 번 더 눌러」 없음 · 고른 답 · 제출 단추는 그대로', async () => {
    await answer()
    await settle(0, UNKNOWN)
    const t = await root()
    expect(t).toContain('저장됐는지 확인하지 못했어요')
    expect(t).not.toContain('채점을 못 했어요')
    expect(t).not.toContain('한 번 더 눌러')
    expect(await page.locator('[role="alert"]').count()).toBe(0)
    expect(await page.getByRole('button', { name: '제출', exact: true }).count()).toBe(1)
    expect(await submits()).toHaveLength(1)
    expect(pageErrors).toEqual([])
  })
  it('대조 — 확정 실패(결과를 아는 오류)는 기존 빨간 안내 그대로', async () => {
    await answer()
    await settle(0, { ok: false, error: '제출을 처리하지 못해 이 답은 저장되지 않았어요. 다시 제출해 주세요.' })
    const t = await root()
    expect(t).toContain('채점을 못 했어요')
    expect(await page.locator('[role="alert"]').count()).toBeGreaterThan(0)
  })
})

describe('PC 1280 · 1440 (RECEIPT_CSS · RECEIPT_SHOTS 를 줄 때만)', () => {
  it.skipIf(!SHOTS)('결과 모름 — 중립 안내만 · 빨간 경고 없음 · 넘침 0', async () => {
    for (const width of [1280, 1440]) {
      await fresh({ items: ITEMS }, width)
      await answer()
      await settle(0, UNKNOWN)
      const m = await page.evaluate(() => ({ alerts: document.querySelectorAll('[role="alert"]').length, overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth }))
      expect(m).toEqual({ alerts: 0, overflow: false })
      await page.screenshot({ path: `${SHOTS}/outcome-unknown-${width}.png`, fullPage: true })
    }
  })
})
