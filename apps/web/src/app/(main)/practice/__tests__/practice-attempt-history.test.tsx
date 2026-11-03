// apps/web/src/app/(main)/practice/__tests__/practice-attempt-history.test.tsx
// @vitest-environment node
// T-0508 — 실제 /practice page.tsx → 실제 readPracticeAttemptHistory → 실제 PracticeAttemptHistory → 실제 ReceiptViewerGate 합성.
// 대역: Supabase 서버 클라이언트(신원 · 조회 통제, 쓰기 기록) · 다른 세 분량 조회 · 통제된 브라우저 신원(StoryAuthSourceContext).
// 「피드백을 받은 그 시도 → 연습 화면으로 돌아옴 → 같은 시도의 기록 링크」 를 T-0503 의 실제 링크 규칙(receiptHrefFor)으로 잇는다.
// 실제 Auth · DB 0. HIST_CSS · HIST_SHOTS 를 주면 PC 1280/1440 키보드 · 초점 · 44px · 넘침을 잰다.
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const st = vi.hoisted(() => ({
  auth: null as unknown,
  rows: { data: null as unknown, error: null as unknown },
  writes: [] as string[],
  queries: [] as unknown[][],
  queueTotalKnown: true,
}))

vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => st.auth },
    from(table: string) {
      st.queries.push(['from', table])
      const q: Record<string, unknown> = {}
      for (const m of ['select', 'eq', 'not', 'or', 'order', 'limit']) q[m] = (...a: unknown[]) => (st.queries.push([m, ...a]), q)
      for (const m of ['insert', 'update', 'upsert', 'delete']) q[m] = () => (st.writes.push(`${m}:${table}`), q)
      q.then = (ok: (v: unknown) => unknown, ko: (e: unknown) => unknown) => Promise.resolve(st.rows).then(ok, ko)
      return q
    },
    rpc: async (fn: string) => {
      st.writes.push(`rpc:${fn}`)
      return { data: null, error: null }
    },
  }),
}))
vi.mock('@/lib/learner/session-queue-query', () => ({
  fetchSessionQueue: async () => ({ words: [{}, {}, {}], vocabTotal: 120, vocabTotalKnown: st.queueTotalKnown }),
}))
vi.mock('@/lib/game/due-words', () => ({ fetchDueGameWords: async () => ({ words: [{}, {}] }) }))
vi.mock('@/lib/learner/dcp-actions', () => ({ fetchDcpPracticeItems: async () => ({ active: false, items: [] }) }))

import PracticePage from '../page'
import { receiptHrefFor } from '@/components/practice/ArticlePracticeBridge'
import { StoryAuthSourceContext, type StoryAuthSource } from '@/components/library/story/use-story-auth-guard'

const ME = 'user-a'
const A1 = '00000000-0000-4000-8000-00000000e001'
const A2 = '00000000-0000-4000-8000-00000000e002'
const ROWS = [
  { id: A1, is_correct: false, responded_at: '2026-11-02T05:00:00.000Z' },
  { id: A2, is_correct: true, responded_at: '2026-11-01T05:00:00.000Z' },
]
const authAs = (known: string | null | undefined): StoryAuthSource => ({ subscribe: () => () => {}, currentUserId: async () => known ?? null, testOnlyKnownUserId: () => known })
/** browser: 'checking' = 아직 확인 전 */
const render = async (browser: string | null = ME, history_before?: string | string[]) =>
  renderToString(createElement(StoryAuthSourceContext.Provider, { value: authAs(browser === 'checking' ? undefined : browser) }, await PracticePage({ searchParams: { history_before } })))
const hrefs = (html: string) => [...html.matchAll(/href="(\/practice\/receipt\/[^"]*)"/g)].map((m) => m[1])

beforeEach(() => {
  st.auth = { data: { user: { id: ME } }, error: null }
  st.rows = { data: ROWS, error: null }
  st.writes = []
  st.queries = []
  st.queueTotalKnown = true
})

describe('/practice — 지난 연습 응답 (T-0508)', () => {
  it('피드백을 받은 그 시도 → 연습 화면으로 돌아오면 같은 시도의 기록 링크', async () => {
    // T-0503: 채점 직후 피드백의 링크 — 같은 응답에서 확인된 영수증의 attempt
    const graded = { ok: true, correct: false, attemptId: A1, answerKey: null, receipt: { attemptId: A1 } }
    const fromFeedback = receiptHrefFor(graded)
    const html = await render()
    expect(hrefs(html)).toContain(fromFeedback)
    expect(fromFeedback).toBe(`/practice/receipt/${A1}`)
  })
  it('목록: 최신순 · 시각 · 그때의 정오 · 같은 id 의 기록 링크 · 기사 제목 · 영수증 유무를 말하지 않음', async () => {
    const html = await render()
    expect(html).toContain('data-testid="practice-history-list"')
    expect(hrefs(html)).toEqual([`/practice/receipt/${A1}`, `/practice/receipt/${A2}`])
    expect(html.indexOf('그때 틀렸어요')).toBeLessThan(html.indexOf('그때 맞혔어요'))
    expect(html).toContain('지난 연습 응답')
    expect(html).not.toMatch(/기사|제목:|저장된 문항/)
    expect(html).not.toContain(ME)
  })
  it('쓰기 · RPC 0 · 조회는 본인 · practice · dcp_item_id 있음 · 20', async () => {
    await render()
    expect(st.writes).toEqual([])
    expect(st.queries).toContainEqual(['eq', 'user_id', ME])
    expect(st.queries).toContainEqual(['eq', 'item_role', 'practice'])
    expect(st.queries).toContainEqual(['not', 'dcp_item_id', 'is', null])
    expect(st.queries).toContainEqual(['limit', 20])
  })
  it('빈 목록 → 「아직 남긴 응답이 없어요」(읽기 실패 문구 아님)', async () => {
    st.rows = { data: [], error: null }
    const html = await render()
    expect(html).toContain('data-testid="practice-history-empty"')
    expect(html).not.toContain('불러오지 못했어요')
  })
  it('읽기 실패 → 「없다는 뜻은 아니에요」 + 다시 불러오기(읽기만) · 빈 문구 아님', async () => {
    st.rows = { data: null, error: { code: '500', message: 'x' } }
    const html = await render()
    expect(html).toContain('data-testid="practice-history-unavailable"')
    expect(html).toContain('응답이 없다는 뜻은 아니에요')
    expect(html).toContain('href="/practice"')
    expect(html).not.toContain('practice-history-empty')
  })
  it('깨진 행은 링크를 만들지 않고 개수만 말한다', async () => {
    st.rows = { data: [ROWS[0], { id: 'bad', is_correct: true, responded_at: '2026-11-01T00:00:00Z' }], error: null }
    const html = await render()
    expect(hrefs(html)).toEqual([`/practice/receipt/${A1}`])
    expect(html.replaceAll('<!-- -->', '')).toContain('확인할 수 없는 기록 1개')
  })
  it('손님(세션 없음) → 로그인 안내 · 목록 · 링크 없음', async () => {
    st.auth = { data: { user: null }, error: { name: 'AuthSessionMissingError' } }
    const html = await render(null)
    expect(html).toContain('data-state="signed_out"')
    expect(hrefs(html)).toEqual([])
  })
  it('신원 확인 실패(세션 없음 아닌 오류) → unavailable(손님 · 빈 기록 아님)', async () => {
    st.auth = { data: { user: { id: ME } }, error: { name: 'AuthApiError' } }
    const html = await render()
    expect(html).toContain('data-state="unavailable"')
    expect(hrefs(html)).toEqual([])
  })
  for (const [why, browser] of [['확인 전', 'checking'], ['다른 계정(B)', 'user-b'], ['로그아웃', null]] as const) {
    it(`브라우저 신원이 ${why} → 지난 응답 · 링크를 숨긴다`, async () => {
      const html = await render(browser)
      expect(hrefs(html)).toEqual([])
      expect(html).toContain('data-testid="receipt-viewer-hidden"')
      expect(html).not.toContain('그때 틀렸어요')
    })
  }
  it('T-0477 유지: 전체 단어 수를 모르면 총수를 말하지 않는다(기존 고르기 화면 그대로)', async () => {
    st.queueTotalKnown = false
    const html = (await render()).replaceAll('<!-- -->', '')
    expect(html).not.toContain('내 단어 120개')
    expect(html).toContain('practice-history')
    st.queueTotalKnown = true
    expect((await render()).replaceAll('<!-- -->', '')).toContain('내 단어 120개')
  })
})

const CSS = process.env.HIST_CSS
const SHOTS = process.env.HIST_SHOTS

describe.skipIf(!CSS)('PC 1280 · 1440 — 지난 응답 링크(실제 page · 실제 앱 CSS)', () => {
  for (const width of [1280, 1440]) {
    it(`${width}: 기록 링크 Tab 도달 · 초점 링 · 44px · 넘침 0`, async () => {
      const body = await render()
      const req = createRequire(path.resolve(process.cwd(), 'package.json'))
      const { chromium } = req('@playwright/test') as typeof import('@playwright/test')
      const browser = await chromium.launch()
      const page = await browser.newPage({ viewport: { width, height: 900 } })
      const errors: string[] = []
      page.on('pageerror', (e) => errors.push(String(e)))
      await page.setContent(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>${fs.readFileSync(CSS!, 'utf8')}</style></head><body>${body}</body></html>`)
      const seen: { href: string | null; h: number; ring: boolean }[] = []
      for (let i = 0; i < 40 && seen.length < 2; i++) {
        await page.keyboard.press('Tab')
        const f = await page.evaluate(() => {
          const a = document.activeElement as HTMLElement
          const cs = getComputedStyle(a)
          return { href: a.getAttribute('href'), h: a.getBoundingClientRect().height, ring: a.matches(':focus-visible') && (cs.boxShadow !== 'none' || cs.outlineStyle !== 'none') }
        })
        if (f.href?.startsWith('/practice/receipt/')) {
          seen.push(f)
          if (SHOTS && seen.length === 1) {
            fs.mkdirSync(SHOTS, { recursive: true })
            await page.locator(':focus').scrollIntoViewIfNeeded()
            await page.screenshot({ path: path.join(SHOTS, `pc${width}-history-link-focus.png`) })
          }
        }
      }
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      if (SHOTS) {
        const file = path.join(SHOTS, 'pc-measurements.json')
        const prev = fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf8')) as unknown[]) : []
        fs.writeFileSync(file, JSON.stringify([...prev, { width, links: seen, overflowX: over, pageErrors: errors.length }], null, 2))
      }
      await browser.close()
      expect(seen.map((s) => s.href)).toEqual([`/practice/receipt/${A1}`, `/practice/receipt/${A2}`])
      for (const s of seen) {
        expect(s.h).toBeGreaterThanOrEqual(44)
        expect(s.ring).toBe(true)
      }
      expect(over).toBeLessThanOrEqual(0)
      expect(errors).toEqual([])
    }, 60_000)
  }
})

describe('older history page navigation', () => {
  const boundary = '2026-11-02T05:00:00.123456Z|' + A2
  it('renders safe older/latest links with exact raw cursor, no user identity, and a stable receipt on row21', async () => {
    st.rows = { data: Array.from({ length: 20 }, (_, i) => ({ id: `00000000-0000-4000-8000-${(100-i).toString(16).padStart(12, '0')}`, is_correct: true, responded_at: '2026-11-02T05:00:00.123456Z' })), error: null }
    const first = await render()
    expect(first).toContain('practice-history-older')
    expect(first).toContain(encodeURIComponent('2026-11-02T05:00:00.123456Z|00000000-0000-4000-8000-000000000051'))
    st.rows = { data: ROWS, error: null }
    const older = await render(ME, boundary)
    expect(hrefs(older)).toContain(receiptHrefFor({ ok: true, attemptId: A1, receipt: { attemptId: A1 } }))
    expect(older).toContain('practice-history-latest')
    expect(st.queries).toContainEqual(['or', `responded_at.lt.2026-11-02T05:00:00.123456Z,and(responded_at.eq.2026-11-02T05:00:00.123456Z,id.lt.${A2})`])
    expect(older).not.toContain(ME)
    expect(st.writes).toEqual([])
  })
  it('empty older page offers latest; read failure and bad cursor remain unconfirmed', async () => {
    st.rows = { data: [], error: null }
    expect(await render(ME, boundary)).toContain('이 시각보다 앞선 연습 응답이 없어요')
    expect(await render(ME, boundary)).toContain('practice-history-latest')
    st.rows = { data: null, error: { code: '500' } }
    expect(await render(ME, boundary)).toContain('practice-history-unavailable')
    expect(await render(ME, ['bad'])).toContain('practice-history-unavailable')
  })
  it.each(['user-b', 'checking', null])('does not expose older navigation to changed/checking/signedout browser %s', async (viewer) => {
    st.rows = { data: Array.from({ length: 20 }, (_, i) => ({ id: `00000000-0000-4000-8000-${(100-i).toString(16).padStart(12, '0')}`, is_correct: true, responded_at: '2026-11-02T05:00:00Z' })), error: null }
    const html = await render(viewer)
    expect(html).not.toContain('practice-history-older')
    expect(hrefs(html)).toEqual([])
  })
})
describe.skipIf(!CSS)('PC older/latest real page navigation', () => {
  for (const width of [1280, 1440]) it(`${width}: native older and latest navigation, row21 exact receipt, focus/44px/overflow`, async () => {
    const data = Array.from({ length: 21 }, (_, i) => ({ id: `00000000-0000-4000-8000-${(100-i).toString(16).padStart(12, '0')}`, is_correct: i % 2 === 0, responded_at: '2026-11-02T05:00:00.123456Z' }))
    st.rows = { data: data.slice(0, 20), error: null }
    const first = await render()
    const cursor = data[19]!.responded_at + '|' + data[19]!.id
    st.rows = { data: data.slice(20), error: null }
    const second = await render(ME, cursor)
    expect(st.queries).toContainEqual(['or', `responded_at.lt.${data[19]!.responded_at},and(responded_at.eq.${data[19]!.responded_at},id.lt.${data[19]!.id})`])
    const req = createRequire(path.resolve(process.cwd(), 'package.json'))
    const { chromium } = req('@playwright/test') as typeof import('@playwright/test')
    const browser = await chromium.launch()
    try {
      const page = await browser.newPage({ viewport: { width, height: 900 } })
      const errors: string[] = []
      page.on('pageerror', e => errors.push(String(e)))
      const html = (body: string) => `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>${fs.readFileSync(CSS!, 'utf8')}</style></head><body>${body}</body></html>`
      await page.route('http://history.test/**', route => route.fulfill({ status: 200, contentType: 'text/html', body: html(new URL(route.request().url()).searchParams.has('history_before') ? second : first) }))
      await page.goto('http://history.test/practice')
      for (let i = 0; i < 65 && !(await page.getByTestId('practice-history-older').evaluate(el => el === document.activeElement)); i++) await page.keyboard.press('Tab')
      const measure = await page.getByTestId('practice-history-older').evaluate(el => {
        const cs = getComputedStyle(el)
        return { focused: el === document.activeElement, height: el.getBoundingClientRect().height, ring: el.matches(':focus-visible') && (cs.boxShadow !== 'none' || cs.outlineStyle !== 'none'), overflow: document.documentElement.scrollWidth - innerWidth }
      })
      expect(measure.focused).toBe(true); expect(measure.height).toBeGreaterThanOrEqual(44); expect(measure.ring).toBe(true); expect(measure.overflow).toBeLessThanOrEqual(0)
      if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.locator(':focus').scrollIntoViewIfNeeded(); await page.screenshot({ path: path.join(SHOTS, `pc${width}-older-focus.png`) }) }
      await page.keyboard.press('Enter')
      await page.getByTestId('practice-history-latest').waitFor()
      expect(await page.getByTestId('practice-history-open').getAttribute('href')).toBe(`/practice/receipt/${data[20]!.id}`)
      expect(await page.getByTestId('practice-history-open').count()).toBe(1)
      for (let i = 0; i < 65 && !(await page.getByTestId('practice-history-latest').evaluate(el => el === document.activeElement)); i++) await page.keyboard.press('Tab')
      const latest = await page.getByTestId('practice-history-latest').evaluate(el => ({ focused: el === document.activeElement, height: el.getBoundingClientRect().height, overflow: document.documentElement.scrollWidth - innerWidth }))
      expect(latest.focused).toBe(true); expect(latest.height).toBeGreaterThanOrEqual(44); expect(latest.overflow).toBeLessThanOrEqual(0)
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `pc${width}-row21-latest-focus.png`) })
      await page.keyboard.press('Enter')
      await page.getByTestId('practice-history-older').waitFor()
      expect(await page.getByTestId('practice-history-open').count()).toBe(20)
      expect(errors).toEqual([])
    } finally { await browser.close() }
  }, 60_000)
})