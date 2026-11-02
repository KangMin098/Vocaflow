// apps/web/src/components/practice/__tests__/article-goal-picker.mounted.test.tsx
// T-0503 Core 1 — 실제 ArticlePracticeBridge → 실제 DcpPlayer 를 chromium 에 마운트해, 첫 답 전에 학습자가 목표 · 「목표 없이」 를
// 직접 고르고, 고른 판이 그 연습 동안 고정돼 제출에 실리며, 거부 · 미설치 · 늦은 응답 · 화면 변경이 조용히 묶지 않은 제출로 바뀌지 않는지 본다.
// 대역(double): 제출(submit prop · 기존 개발용 주입 지점, 넘어온 인자를 그대로 기록) · 목표 다시 불러오기(reloadGoals prop) ·
//   인증 원천(StoryAuthSourceContext) · next/link · next/image · 서버 action 모듈. 실제 Auth · DB · 서버 action 요청 0.
// GOAL_CSS · GOAL_SHOTS 를 주면 실제 앱 CSS 로 PC 1280/1440 키보드 · 초점 · 44px · 넘침을 재고 화면을 남긴다.
import { createRequire } from 'node:module'
import fs from 'node:fs'
import http from 'node:http'
import { resolve } from 'node:path'
import type { AddressInfo } from 'node:net'
import { chromium, type Browser, type Page } from '@playwright/test'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

const WEB = resolve(__dirname, '../../../..')
const CSS = process.env.GOAL_CSS ? fs.readFileSync(resolve(process.env.GOAL_CSS), 'utf8') : ''
const SHOTS = process.env.GOAL_SHOTS ? resolve(process.env.GOAL_SHOTS) : null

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

// 합성 픽스처 — 이 계정의 저장 목표(서버 load 모양 그대로). G1 은 2번째 기록(진행 중), G2 진행 중, G3 멈춤
const G1 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1'
const G2 = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2'
const G3 = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc3'
const rev = (goalId: string, revision: number, lifecycle: 'active' | 'paused', action: 'create' | 'pause' | 'resume') => ({
  goalId, revision, previousRevision: revision > 1 ? revision - 1 : null, templateId: 'C-RD1', templateVersion: 1, action, lifecycle,
  recordedAt: '2026-11-02T00:00:00.000Z', requestKey: `dddddddd-dddd-4ddd-8ddd-ddddddddd${String(revision).padStart(3, '0')}`,
})
// history 에 각 목표의 처음 저장(create · 판 1) — 고르기 화면이 「처음 저장한 날」 단서를 새 조회 없이 여기서 읽는다
const created = (goalId: string, at: string) => ({ ...rev(goalId, 1, 'active', 'create'), recordedAt: at })
const GOALS = {
  state: 'own', ownerId: 'owner-a',
  goals: [rev(G1, 2, 'active', 'resume'), rev(G2, 1, 'active', 'create'), rev(G3, 2, 'paused', 'pause')],
  history: [created(G1, '2026-10-30T03:00:00.000Z'), rev(G1, 2, 'active', 'resume'), created(G2, '2026-11-01T03:00:00.000Z'), created(G3, '2026-10-28T03:00:00.000Z'), rev(G3, 2, 'paused', 'pause')],
}
const WORDING = '짧은 영어 글의 요지를 이해하고, 그 요지를 뒷받침하는 문장을 찾는다'
const ITEM = (id: string, passage: string) => ({
  id, type: 'title', paragraphIdx: 0,
  payload: { passage, choices: ['one', 'two', 'three', 'four', 'five'], stemKo: '다음 글의 제목으로 가장 적절한 것은?', underline: null, summarySentence: null },
})
const ITEMS_A = [ITEM('11111111-1111-4111-8111-111111111111', 'PASSAGE-A sentence one.')]
const ITEMS_TWO = [ITEM('11111111-1111-4111-8111-111111111111', 'PASSAGE-A sentence one.'), ITEM('33333333-3333-4333-8333-333333333333', 'PASSAGE-A2 sentence two.')]
const ITEMS_B = [ITEM('22222222-2222-4222-8222-222222222222', 'PASSAGE-B sentence one.')]
const OK = (extra: Record<string, unknown> = {}) => ({ ok: true, correct: true, attemptId: '99999999-9999-4999-8999-999999999999', answerKey: { explanation_ko: 'EXPLANATION' }, ...extra })

let server: http.Server
let browser: Browser
let page: Page
let url = ''
let external = 0
const pageErrors: string[] = []

type Sub = { args: unknown[]; argc: number }
type W = Window & { __serverCalls: number; __submits: Sub[]; __reloads: { owner: string }[]; __mount: (p: Record<string, unknown>) => void; __settle: (i: number, v: unknown) => void; __settleReload: (i: number, v: unknown) => void; __ready?: boolean }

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

async function fresh(props: Record<string, unknown> = { items: ITEMS_A, goals: GOALS }, width = 1280) {
  pageErrors.length = 0
  await page.setViewportSize({ width, height: 900 })
  await page.goto(url)
  await page.waitForFunction(() => (window as unknown as W).__ready, undefined, { timeout: 10_000 })
    .catch(() => { throw new Error('harness not ready: ' + pageErrors.join(' | ')) })
  await mount(props)
}
const mount = async (props: Record<string, unknown>) => {
  await page.evaluate((p) => (window as unknown as W).__mount(p), props)
  await tick()
}
const tick = (ms = 60) => page.evaluate((t) => new Promise((r) => setTimeout(r, t)), ms)
const submits = () => page.evaluate(() => (window as unknown as W).__submits.map((s) => ({ args: s.args, argc: s.argc })))
const reloads = () => page.evaluate(() => (window as unknown as W).__reloads.length)
const settle = async (i: number, v: unknown) => { await page.evaluate(([j, x]) => (window as unknown as W).__settle(j as number, x), [i, v] as const); await tick() }
const picker = () => page.locator('[data-testid="article-goal-picker"]')
const goalRadio = (name: RegExp) => picker().getByRole('radio', { name })
const start = () => page.getByTestId('article-goal-start')
const itemChoice = (n: number) => page.locator('[data-testid="article-goal-picker"] ~ *, main').locator('[role="radio"]:not(input)').nth(n - 1)
const submitBtn = () => page.getByRole('button', { name: '제출', exact: true })
const text = () => page.locator('#root').innerText()

async function answer() {
  await itemChoice(2).click()
  await submitBtn().click()
  await tick()
}

beforeEach(() => fresh())

describe('Core 1 — 첫 답 전 목표 고르기', () => {
  it('고르기 전에는 문항이 없고 자동 선택도 없다 · 진행 중인 목표만 + 「목표 없이」', async () => {
    expect(await picker().count()).toBe(1)
    expect(await text()).not.toContain('PASSAGE-A')
    expect(await start().isDisabled()).toBe(true)
    const radios = picker().getByRole('radio')
    expect(await radios.count()).toBe(3) // G1 · G2 · 목표 없이 (멈춘 G3 제외)
    for (let i = 0; i < 3; i++) expect(await radios.nth(i).isChecked()).toBe(false)
    // P3c — 같은 문구의 목표를 처음 저장한 날로 구별 · 판 번호는 목표 순번처럼 읽히지 않게
    expect(await picker().innerText()).toContain('2026년 10월 30일에 처음 저장 · 이 목표의 상태 기록 2번째 판')
    expect(await picker().innerText()).toContain('2026년 11월 1일에 처음 저장 · 이 목표의 상태 기록 1번째 판')
    expect(await picker().innerText()).not.toMatch(/\d번째 기록/)
    expect(await picker().innerText()).toContain(WORDING)
    expect(await page.evaluate(() => (window as unknown as W).__serverCalls)).toBe(0)
  })

  it('목표 G1 을 고르면 그 판(goalId · revision)이 제출에 그대로 실리고, 같은 영수증으로 확인된 묶음만 말한다', async () => {
    await goalRadio(/10월 30일/).check()
    await start().click()
    await tick()
    expect(await page.getByTestId('article-goal-current').getAttribute('data-goal')).toBe('goal')
    await answer()
    const s = await submits()
    expect(s).toHaveLength(1)
    expect(s[0]!.argc).toBe(4)
    expect(s[0]!.args[3]).toEqual({ goalId: G1, revision: 2 })
    await settle(0, OK({ goalBinding: { state: 'confirmed', goal: { goalId: G1, revision: 2 } } }))
    const att = page.getByTestId('article-goal-attribution')
    expect(await att.getAttribute('data-state')).toBe('confirmed')
    expect(await att.innerText()).toContain('목표를 이뤘다는 뜻은 아니에요')
  })

  it('확인되지 않은 묶음(돌려준 목표가 다름) → 「묶였는지 확인하지 못했어요」 · 목표를 이뤘다고 말하지 않음', async () => {
    await goalRadio(/10월 30일/).check()
    await start().click()
    await tick()
    await answer()
    await settle(0, OK({ goalBinding: { state: 'unconfirmed' } }))
    expect(await page.getByTestId('article-goal-attribution').getAttribute('data-state')).toBe('unconfirmed')
  })

  it('「목표 없이」 → 기존 3인자 제출 그대로(목표 인자 없음) · 묶음 표시 없음', async () => {
    await goalRadio(/목표 없이 연습하기/).check()
    await start().click()
    await tick()
    expect(await page.getByTestId('article-goal-current').getAttribute('data-goal')).toBe('none')
    await answer()
    const s = await submits()
    expect(s[0]!.argc).toBe(3)
    await settle(0, OK())
    expect(await page.getByTestId('article-goal-attribution').count()).toBe(0)
  })

  it('A → B 로 바꾼 뒤 시작하면 B 만 실린다', async () => {
    await goalRadio(/10월 30일/).check()
    await goalRadio(/11월 1일/).check()
    await start().click()
    await tick()
    await answer()
    expect((await submits())[0]!.args[3]).toEqual({ goalId: G2, revision: 1 })
  })

  for (const [why, copy, reloadsExpected] of [
    ['stale', '그 사이 바뀌었어요', 1],
    ['paused', '멈춤 상태예요', 1],
    ['unavailable', '지금 쓸 수 없어요', 1],
    ['not_installed', '아직 준비되지 않았어요', 0],
  ] as const) {
    it(`서버 거부(${why}) → 다시 고르기로 돌아가고 안내(role=alert) · 묶지 않은 제출로 다시 보내지 않음`, async () => {
      await goalRadio(/10월 30일/).check()
      await start().click()
      await tick()
      await answer()
      await settle(0, { ok: false, error: `이 답은 저장되지 않았어요. 고른 목표가 ${copy}`, goalRejected: why })
      expect(await picker().count()).toBe(1)
      expect(await page.getByTestId('article-goal-notice').innerText()).toContain(copy)
      expect(await page.getByTestId('article-goal-notice').getAttribute('role')).toBe('alert')
      // P2 — 사라진 플레이어 대신 안내로 초점(body 로 빠지지 않는다)
      expect(await page.evaluate(() => document.activeElement?.tagName)).not.toBe('BODY')
      expect(await page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.testid)).toBe('article-goal-notice')
      await tick(200)
      expect(await submits()).toHaveLength(1)
      expect(await reloads()).toBe(reloadsExpected)
      expect(await start().isDisabled()).toBe(true) // 다시 직접 골라야 한다
      // P3b — 「설치 전」 뒤에는 이 화면이 살아 있는 동안 「목표 없이」 만
      // 거부 뒤 고를 수 있는 것은 「목표 없이」 하나 — 설치 전이면 그대로, 그 밖에는 새 목록을 불러오는 동안
      expect(await picker().getByRole('radio').count()).toBe(1)
      if (why !== 'not_installed') expect(await picker().getAttribute('data-goals')).toBe('loading')
      if (why === 'not_installed') {
        expect(await picker().innerText()).toContain('이번에는 목표 없이 연습할 수 있어요')
        expect(await page.getByTestId('article-goal-reload').count()).toBe(0)
      }
    })
  }

  it('F02 — 결과 모름(outcomeUnknown)은 거부가 아니다: 플레이어 · 고른 목표 · 답이 그대로, 다시 고르기 · 다시 불러오기 · 재전송 0', async () => {
    await goalRadio(/10월 30일/).check()
    await start().click()
    await tick()
    await answer()
    await settle(0, { ok: false, error: '제출한 답이 저장됐는지 확인하지 못했어요. 같은 답을 바로 다시 보내면 두 번 기록될 수 있어요.', outcomeUnknown: true })
    expect(await picker().count()).toBe(0)
    expect(await page.getByTestId('article-goal-current').getAttribute('data-goal')).toBe('goal')
    expect(await page.getByTestId('article-outcome-unknown').innerText()).toContain('저장됐는지 확인하지 못했어요')
    expect(await text()).toContain('PASSAGE-A')
    await tick(200)
    expect(await submits()).toHaveLength(1)
    expect(await reloads()).toBe(0)
  })

  it('P3b — 「설치 전」 뒤 목표 없이 시작하면 3인자 제출 · 같은 거부로 다시 가지 않는다', async () => {
    await goalRadio(/10월 30일/).check()
    await start().click()
    await tick()
    await answer()
    await settle(0, { ok: false, error: '목표에 묶어 기록하는 기능이 아직 준비되지 않았어요. 이 답은 저장되지 않았어요.', goalRejected: 'not_installed' })
    await goalRadio(/목표 없이 연습하기/).check()
    await start().click()
    await tick()
    await answer()
    expect((await submits())[1]!.argc).toBe(3)
  })

  it('P3d — 중간 거부: 앞서 낸 답이 이미 저장됐다고 말한다(새로 시작은 처음 문항부터)', async () => {
    await mount({ items: ITEMS_TWO, goals: GOALS })
    await goalRadio(/10월 30일/).check()
    await start().click()
    await tick()
    await answer()
    await settle(0, { ok: true, correct: true, attemptId: '99999999-9999-4999-8999-999999999999', answerKey: { explanation_ko: 'EXPLANATION' }, goalBinding: { state: 'confirmed', goal: { goalId: G1, revision: 2 } } })
    await page.getByRole('button', { name: /다음/ }).first().click()
    await tick()
    await answer()
    await settle(1, { ok: false, error: '고른 목표가 그 사이 바뀌었어요. 이 답은 저장되지 않았어요. 목표를 다시 골라 주세요.', goalRejected: 'stale' })
    const n = await page.getByTestId('article-goal-notice').innerText()
    expect(n).toContain('앞서 낸 답 1개는 이미 저장됐어요')
    expect(n).toContain('처음 문항부터')
  })

  it('P3d — 첫 답에서 거부되면 「이미 저장」 을 말하지 않는다', async () => {
    await goalRadio(/10월 30일/).check()
    await start().click()
    await tick()
    await answer()
    await settle(0, { ok: false, error: '고른 목표가 그 사이 바뀌었어요. 이 답은 저장되지 않았어요.', goalRejected: 'stale' })
    expect(await page.getByTestId('article-goal-notice').innerText()).not.toContain('이미 저장')
  })

  it('응답 전 글 · 문항이 바뀌면 늦은 결과를 새 화면에 보이지 않고, 새 화면은 다시 고르기부터', async () => {
    await goalRadio(/10월 30일/).check()
    await start().click()
    await tick()
    await answer()
    await mount({ items: ITEMS_B, goals: GOALS })
    expect(await picker().count()).toBe(1)
    await settle(0, OK({ goalBinding: { state: 'confirmed', goal: { goalId: G1, revision: 2 } } }))
    expect(await page.getByTestId('article-goal-attribution').count()).toBe(0)
    expect(await text()).not.toContain('EXPLANATION')
    expect(await picker().count()).toBe(1)
    expect(pageErrors).toEqual([])
  })

  it('목표를 못 불러와도(unavailable) 「목표 없이」 연습은 된다 · 「없다」 고 말하지 않음 · 다시 불러오기', async () => {
    await mount({ items: ITEMS_A, goals: { state: 'unavailable' } })
    expect(await picker().innerText()).toContain('목표가 없다는 뜻은 아니에요')
    expect(await picker().getByRole('radio').count()).toBe(1)
    await page.getByTestId('article-goal-reload').click()
    await tick()
    expect(await reloads()).toBe(1)
    await page.evaluate(() => (window as unknown as W).__settleReload(0, { state: 'own', ownerId: 'owner-a', goals: [], history: [] }))
    await tick()
    expect(await picker().innerText()).toContain('진행 중인 저장 목표가 없어요')
    await goalRadio(/목표 없이 연습하기/).check()
    await start().click()
    await tick()
    expect(await text()).toContain('PASSAGE-A')
  })

  it('다시 불러오기 응답이 오기 전에 글이 바뀌면 그 응답을 버린다', async () => {
    await mount({ items: ITEMS_A, goals: { state: 'unavailable' } })
    await page.getByTestId('article-goal-reload').click()
    await tick()
    await mount({ items: ITEMS_B, goals: { state: 'unavailable' } })
    const late = { state: 'own', ownerId: 'owner-a', goals: [rev(G1, 2, 'active', 'resume')], history: [] }
    await page.evaluate((v) => (window as unknown as W).__settleReload(0, v), late)
    await tick()
    expect(await picker().getByRole('radio').count()).toBe(1)
  })

  it('다른 계정의 목록(ownerId 다름)은 고를 수 없다', async () => {
    await mount({ items: ITEMS_A, goals: { ...GOALS, ownerId: 'owner-b' } })
    expect(await picker().getByRole('radio').count()).toBe(1)
    expect(await picker().innerText()).toContain('불러오지 못했어요')
  })

  it('목표 목록을 주지 않으면 예전처럼 바로 문항(고르기 없음)', async () => {
    await mount({ items: ITEMS_A })
    expect(await picker().count()).toBe(0)
    expect(await text()).toContain('PASSAGE-A')
  })

  it('키보드만으로: Tab → 화살표로 고르기 → Tab → Enter 로 시작', async () => {
    await page.locator('body').focus()
    await page.keyboard.press('Tab')
    let guard = 0
    while (!(await page.evaluate(() => (document.activeElement as HTMLInputElement | null)?.type === 'radio')) && guard++ < 10) await page.keyboard.press('Tab')
    await page.keyboard.press('Space')
    await page.keyboard.press('ArrowDown')
    const checked = await page.evaluate(() => (document.activeElement as HTMLInputElement).value)
    await page.keyboard.press('Tab')
    expect(await page.evaluate(() => (document.activeElement as HTMLElement).dataset.testid)).toBe('article-goal-start')
    await page.keyboard.press('Enter')
    await tick()
    expect(await picker().count()).toBe(0)
    expect(checked).toBe(`${G2}#1`)
    expect(await text()).toContain('PASSAGE-A')
  })

  it.skipIf(!SHOTS)('PC 1280 · 1440 — 고르기 화면 · 초점 링 · 44px · 넘침 0 · 거부 안내', async () => {
    fs.mkdirSync(SHOTS!, { recursive: true })
    const m: Record<string, unknown>[] = []
    for (const width of [1280, 1440]) {
      await fresh({ items: ITEMS_A, goals: GOALS }, width)
      await page.keyboard.press('Tab')
      const focusRing = async () => page.evaluate(() => {
        const a = document.activeElement as HTMLElement
        const row = (a.closest('label') ?? a) as HTMLElement
        const cs = getComputedStyle(row)
        return { tag: a.tagName, focusVisible: a.matches(':focus-visible'), rowBoxShadow: cs.boxShadow, rowH: row.getBoundingClientRect().height }
      })
      const radioFocus = await focusRing()
      await page.screenshot({ path: resolve(SHOTS!, `pc${width}-1-picker-radio-focus.png`) })
      await page.keyboard.press('Space')
      await page.keyboard.press('Tab')
      const startFocus = await focusRing()
      const rows = await picker().locator('label').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height))
      const startH = (await start().boundingBox())!.height
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      await page.screenshot({ path: resolve(SHOTS!, `pc${width}-2-picker-start-focus.png`) })
      await page.keyboard.press('Enter')
      await tick()
      await answer()
      await settle(0, { ok: false, error: '고른 목표가 그 사이 바뀌었어요. 이 답은 저장되지 않았어요. 목표를 다시 골라 주세요.', goalRejected: 'stale' })
      const afterReject = await page.evaluate(() => ({ tag: document.activeElement?.tagName ?? null, testid: (document.activeElement as HTMLElement | null)?.dataset.testid ?? null }))
      await page.screenshot({ path: resolve(SHOTS!, `pc${width}-3-rejected-notice.png`) })
      expect(afterReject.testid).toBe('article-goal-notice')
      expect(radioFocus.tag).toBe('INPUT')
      expect(radioFocus.focusVisible).toBe(true)
      expect(radioFocus.rowBoxShadow).not.toBe('none')
      expect(startFocus.focusVisible).toBe(true)
      expect(startFocus.rowBoxShadow).not.toBe('none')
      expect(Math.min(...rows)).toBeGreaterThanOrEqual(44)
      expect(startH).toBeGreaterThanOrEqual(44)
      expect(over).toBeLessThanOrEqual(0)
      expect(pageErrors).toEqual([])
      m.push({ width, radioFocus, startFocus, afterReject, rowHeights: rows, startH, overflowX: over, pageErrors: pageErrors.length, appCssBytes: CSS.length })
    }
    fs.writeFileSync(resolve(SHOTS!, 'pc-measurements.json'), JSON.stringify(m, null, 2))
  })
})
