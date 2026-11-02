// apps/web/src/components/practice/__tests__/article-receipt-link.mounted.test.tsx
// T-0503 Core 2 — 실제 ArticlePracticeBridge → 실제 DcpPlayer 를 chromium 에 마운트해, 기존 피드백(onGraded · afterFeedback)에
// 「이 답의 기록 보기」 가 **같은 응답에서 확인된 영수증**일 때만 붙고, 보인 문항이 바뀐 거부는 같은 답을 다시 보내지 않게 하는지 본다.
// 대역: 제출(submit prop · 인자 기록) · 인증 원천 · next/link · next/image · 서버 action 모듈. 실제 Auth · DB 0.
// RECEIPT_CSS · RECEIPT_SHOTS 를 주면 실제 앱 CSS 로 PC 1280/1440 을 잰다.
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
const auth = { subscribe() { return () => {} }, currentUserId: async () => 'owner-a', testOnlyKnownUserId: () => 'owner-a' }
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
const A1 = '00000000-0000-4000-8000-00000000e001'
const A2 = '00000000-0000-4000-8000-00000000e002'
const OK = (attemptId: string, extra: Record<string, unknown> = {}) => ({ ok: true, correct: false, attemptId, answerKey: { answer: 2, explanation_ko: 'EXPLANATION' }, ...extra })

let server: http.Server
let browser: Browser
let page: Page
let url = ''
let external = 0
const pageErrors: string[] = []

type Sub = { args: unknown[]; argc: number }
type W = Window & { __serverCalls: number; __submits: Sub[]; __mount: (p: Record<string, unknown>) => void; __settle: (i: number, v: unknown) => void; __ready?: boolean }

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
const link = () => page.getByTestId('article-receipt-link')
const answer = async () => {
  await page.locator('[role="radio"]:not(input)').nth(1).click()
  await page.getByRole('button', { name: '제출', exact: true }).click()
  await tick()
}
const next = async () => {
  await page.getByRole('button', { name: /다음/ }).first().click()
  await tick()
}

beforeEach(() => fresh())

describe('Core 2 — 피드백의 「이 답의 기록 보기」', () => {
  it('확인된 영수증 → 그 시도의 기록 주소 하나', async () => {
    await answer()
    await settle(0, OK(A1, { receipt: { attemptId: A1 } }))
    expect(await link().count()).toBe(1)
    expect(await link().getAttribute('href')).toBe(`/practice/receipt/${A1}`)
    expect(await page.locator('#root').innerText()).toContain('EXPLANATION')
  })
  it('영수증 없는 결과(기존 제출 경로) → 링크 없음 · 기존 피드백은 그대로', async () => {
    await answer()
    await settle(0, OK(A1))
    expect(await link().count()).toBe(0)
    expect(await page.locator('#root').innerText()).toContain('EXPLANATION')
  })
  it('영수증 id 가 시도 id 와 다르면(화면 재대조) 링크 없음', async () => {
    await answer()
    await settle(0, OK(A1, { receipt: { attemptId: A2 } }))
    expect(await link().count()).toBe(0)
  })
  it('다음 문항의 결과에 영수증이 없으면 앞 문항의 링크가 남지 않는다', async () => {
    await answer()
    await settle(0, OK(A1, { receipt: { attemptId: A1 } }))
    expect(await link().count()).toBe(1)
    await next()
    await answer()
    await settle(1, OK(A2))
    expect(await link().count()).toBe(0)
  })
  it('보인 문항이 바뀜(presentationChanged) → 플레이어를 내리고 다시 열기만 · 같은 답 재전송 0', async () => {
    await answer()
    await settle(0, { ok: false, error: '문항이 그 사이 바뀌었어요. 이 답은 저장되지 않았어요.', presentationChanged: true })
    expect(await page.getByTestId('article-presentation-changed').getAttribute('role')).toBe('alert')
    expect(await page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.testid)).toBe('article-presentation-changed')
    expect(await page.getByTestId('article-presentation-reload').getAttribute('href')).toBe('/practice/article/article-1')
    expect(await page.getByRole('button', { name: '제출', exact: true }).count()).toBe(0)
    await tick(150)
    expect(await submits()).toHaveLength(1)
    expect(pageErrors).toEqual([])
  })
  it('F02 — 결과 모름: 플레이어 · 답 그대로 + 안내(role=status) · 링크 · 재전송 없음 · 다음 성공이 안내를 지운다', async () => {
    await answer()
    await settle(0, { ok: false, error: '제출한 답이 저장됐는지 확인하지 못했어요. 같은 답을 바로 다시 보내면 두 번 기록될 수 있어요.', outcomeUnknown: true })
    expect(await page.getByTestId('article-outcome-unknown').getAttribute('role')).toBe('status')
    expect(await page.getByRole('button', { name: '제출', exact: true }).count()).toBe(1)
    expect(await link().count()).toBe(0)
    await tick(150)
    expect(await submits()).toHaveLength(1)
    await page.getByRole('button', { name: '제출', exact: true }).click()
    await tick()
    await settle(1, OK(A1, { receipt: { attemptId: A1 } }))
    expect(await page.getByTestId('article-outcome-unknown').count()).toBe(0)
    expect(await link().count()).toBe(1)
  })
  it('F03 — 그 문항이 보였던 제시(로드 그대로)를 제출에 함께 싣는다 · 목표 없음이면 goal 자리는 비움', async () => {
    const SHOWN = { passage: 'PASSAGE-ONE sentence.', stem_ko: '다음 글의 제목으로 가장 적절한 것은?', choices: ['one', 'two', 'three', 'four', 'five'] }
    await fresh({ items: ITEMS, presentations: { [ITEMS[0]!.id]: SHOWN } })
    await answer()
    const s = await submits()
    expect(s[0]!.argc).toBe(5)
    expect(s[0]!.args[3]).toBeNull() // JSON 기록에서 undefined 는 null
    expect(s[0]!.args[4]).toEqual(SHOWN)
  })
  it('F03 — 제시를 모르는 문항은 기존 3인자 그대로(새로 읽어 채우지 않는다)', async () => {
    await fresh({ items: ITEMS, presentations: {} })
    await answer()
    expect((await submits())[0]!.argc).toBe(3)
  })
  it('목표 모드에서도 같은 규칙(목표 묶음 확인 + 같은 시도의 영수증)', async () => {
    const GOALS = { state: 'own', ownerId: 'owner-a', goals: [{ goalId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', revision: 1, previousRevision: null, templateId: 'C-RD1', templateVersion: 1, action: 'create', lifecycle: 'active', recordedAt: '2026-11-02T00:00:00.000Z', requestKey: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd' }], history: [] }
    await fresh({ items: ITEMS, goals: GOALS })
    await page.getByTestId('article-goal-picker').getByRole('radio', { name: /상태 기록 1번째 판/ }).check()
    await page.getByTestId('article-goal-start').click()
    await tick()
    await answer()
    await settle(0, OK(A1, { receipt: { attemptId: A1 }, goalBinding: { state: 'confirmed', goal: { goalId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', revision: 1 } } }))
    expect(await link().getAttribute('href')).toBe(`/practice/receipt/${A1}`)
    expect(await page.getByTestId('article-goal-attribution').getAttribute('data-state')).toBe('confirmed')
  })

  it.skipIf(!SHOTS)('PC 1280 · 1440 — 피드백의 기록 링크 키보드 초점 · 44px · 넘침 0', async () => {
    fs.mkdirSync(SHOTS!, { recursive: true })
    const m: Record<string, unknown>[] = []
    for (const width of [1280, 1440]) {
      await fresh({ items: ITEMS }, width)
      await answer()
      await settle(0, OK(A1, { receipt: { attemptId: A1 } }))
      await link().focus()
      await page.keyboard.press('Shift+Tab')
      await page.keyboard.press('Tab')
      const f = await page.evaluate(() => {
        const a = document.activeElement as HTMLElement
        const cs = getComputedStyle(a)
        return { testid: a.dataset.testid ?? null, focusVisible: a.matches(':focus-visible'), boxShadow: cs.boxShadow, h: a.getBoundingClientRect().height }
      })
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      await link().scrollIntoViewIfNeeded()
      await page.screenshot({ path: resolve(SHOTS!, `pc${width}-feedback-receipt-link-focus.png`) })
      expect(f.testid).toBe('article-receipt-link')
      expect(f.focusVisible).toBe(true)
      expect(f.boxShadow).not.toBe('none')
      expect(f.h).toBeGreaterThanOrEqual(44)
      expect(over).toBeLessThanOrEqual(0)
      expect(pageErrors).toEqual([])
      m.push({ width, focus: f, overflowX: over, pageErrors: pageErrors.length, appCssBytes: CSS.length })
    }
    fs.writeFileSync(resolve(SHOTS!, 'pc-measurements-feedback-link.json'), JSON.stringify(m, null, 2))
  })
})
