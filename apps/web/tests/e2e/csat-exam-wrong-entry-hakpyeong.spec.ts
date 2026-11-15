// apps/web/tests/e2e/csat-exam-wrong-entry-hakpyeong.spec.ts
//
// **학력평가 응답지에서 온 오답으로 기출분석에 들어오기(S12 §1-1) — 새 합성 계정으로 실제 저장까지.**
// 평가원 쪽 스펙(`csat-exam-wrong-entry.spec.ts`)과 같은 것을 고3 학평 응답지로 본다:
//   시험에서 고른 오답이 잠긴 채 채워진다 · 확신도를 다시 묻지 않는다 · 응답지의 표시가 한 줄로 보인다 ·
//   그 오답을 겨냥한 「놓친 곳 따라가 보기」 가 열린다(다른 선지를 겨냥한 대조 물음은 내지 않는다) · 시험에서 맞힌 문항은 바로 대조.
//
// ⚠️ 학평 문항의 「판단 먼저」 는 개발 환경 스위치 뒤다 — **`CSAT_JUDGE_FIRST_HAKPYEONG=1` 로 띄운 서버에서만** 통과한다(스위치가 꺼져 있으면 판단 단계가 서지 않아 실패한다).
//    서버: CSAT_JUDGE_FIRST_HAKPYEONG=1 NEXT_DIST_DIR=.next-3115 npx next dev -p 3115
//    실행: PLAYWRIGHT_BASE_URL=http://localhost:3115 npx playwright test tests/e2e/csat-exam-wrong-entry-hakpyeong.spec.ts
// ⚠️ 개발 DB 에 **실제로 쓴다**(csat_dx_session · csat_dx_response · learning_task_attempts · learning_exposures — 합성 계정). 분석 이벤트만 가로챈다.
//    전제: `csat_cause_probe` 에 fill-hp3-2027(2026년 7월 고3 학평) · fill-g1-2609(2026년 9월 고1 학평) 묶음이 실려 있다. 실려 있지 않으면 실패한다(건너뛰지 않는다).

import crypto from 'node:crypto'

import { expect, test, type Browser, type BrowserContext, type Response } from '@playwright/test'

import { freshAccount } from './utils/fresh-account'
import { waitTheaterSettled } from './utils/judge-first'

const EXAM = 'H2607G3'
// 2026년 7월 고3 학력평가 정답(1~45번)
const KEY = [2, 2, 2, 5, 1, 4, 4, 5, 5, 4, 1, 1, 2, 1, 1, 3, 4, 1, 3, 1, 5, 3, 3, 4, 4, 3, 3, 5, 5, 3, 3, 2, 4, 4, 4, 5, 2, 2, 4, 2, 1, 5, 3, 5, 5]
// 틀린 문항: 20번(② — 그 선지를 겨냥한 대조 물음이 있다) · 32번(③ · 찍음 — 대조 물음은 ①을 겨냥한 것뿐이라 나오지 않는다)
const WRONG: Record<number, number> = { 20: 2, 32: 3 }
const FLAGS = { 32: 'guess' }
const BASE = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3000'

// 2026년 9월 고1 학력평가 정답(1~45번) — 고1 응답지로도 같은 길이 열리는지 본다. 틀린 문항: 18번(① — 그 선지를 겨냥한 대조 물음이 있다)
const G1_EXAM = 'H2609G1'
const G1_KEY = [3, 2, 4, 5, 2, 4, 3, 5, 4, 3, 4, 1, 2, 5, 4, 1, 3, 4, 1, 2, 1, 3, 2, 4, 3, 5, 4, 3, 4, 5, 1, 2, 1, 2, 4, 2, 5, 5, 3, 1, 1, 5, 5, 2, 3]

let storage: Awaited<ReturnType<BrowserContext['storageState']>>
let dx = ''
let dxG1 = ''

test.describe.configure({ mode: 'serial' })
test.setTimeout(240_000)

test.beforeAll(async ({ browser }) => {
  const acc = await freshAccount(browser, 'hpwrong')
  storage = acc.storageState
  const ctx = await browser.newContext({ storageState: storage, baseURL: BASE })
  const choices = Object.fromEntries(KEY.map((a, i) => [i + 1, WRONG[i + 1] ?? a]))
  const res = await ctx.request.post('/api/csat/diagnosis/sessions', { data: { examId: EXAM, mode: 'live', takenAt: '2026-07-09', totalMinutes: 70, clientKey: crypto.randomUUID(), choices, flags: FLAGS } })
  expect(res.status(), await res.text()).toBe(200)
  const out = (await res.json()) as { sessionId: string; wrong: number[] }
  expect(out.wrong).toEqual([20, 32])
  dx = out.sessionId
  const g1 = await ctx.request.post('/api/csat/diagnosis/sessions', { data: { examId: G1_EXAM, mode: 'live', takenAt: '2026-09-03', totalMinutes: 70, clientKey: crypto.randomUUID(), choices: Object.fromEntries(G1_KEY.map((a, i) => [i + 1, i + 1 === 18 ? 1 : a])), flags: {} } })
  expect(g1.status(), await g1.text()).toBe(200)
  dxG1 = ((await g1.json()) as { sessionId: string }).sessionId
  console.log(`[hp-exam-wrong-entry] account ${acc.email} · dx ${dx}`)
  await ctx.close()
})

async function open(browser: Browser, no: number, exam = EXAM, session = dx) {
  const ctx = await browser.newContext({ storageState: storage, viewport: { width: 1440, height: 900 }, baseURL: BASE })
  await ctx.route('**/api/analytics/event', (route) => route.fulfill({ json: { ok: true } }))
  const page = await ctx.newPage()
  const replies: { url: string; body: Record<string, unknown> }[] = []
  page.on('response', (res: Response) => {
    if (!/\/api\/csat\/item\/[^/]+\/(answer|probe)$/.test(new URL(res.url()).pathname)) return
    void res.json().then((body) => replies.push({ url: new URL(res.url()).pathname, body: body as Record<string, unknown> })).catch(() => {})
  })
  await page.goto(`/csat/item/${exam}-${no}?dx=${session}`, { waitUntil: 'domcontentloaded', timeout: 120_000 })
  await waitTheaterSettled(page, 90_000)
  await expect(page.getByTestId('judge-first'), '학평 판단 먼저가 서지 않는다 — 서버를 CSAT_JUDGE_FIRST_HAKPYEONG=1 로 띄웠는가').toBeVisible({ timeout: 60_000 })
  return { ctx, page, replies }
}
const NOT_A_TEST = /점수|정답률|맞은 개수|다시 풀|재시험|채점|취약|약점|수준이|실력이/

test('학평 오답(20번 ②) — 고른 오답이 잠긴 채 채워지고, 그 오답을 겨냥한 대조 물음과 단서가 열린다', async ({ browser }) => {
  const { ctx, page, replies } = await open(browser, 20)
  await expect(page.getByTestId('judge-first')).toHaveAttribute('data-origin', 'exam')
  await expect(page.getByTestId('judge-choice-2')).toHaveAttribute('aria-pressed', 'true')
  for (const n of [1, 2, 3, 4, 5]) await expect(page.getByTestId(`judge-choice-${n}`)).toBeDisabled()
  await expect(page.locator('[data-testid^="judge-confidence-"]')).toHaveCount(0)
  await expect(page.getByTestId('judge-exam-mark')).toHaveCount(0)

  await page.getByTestId('judge-submit').click()
  const probe = page.getByTestId('cause-probe')
  await expect(probe).toBeVisible({ timeout: 60_000 })
  await expect(page.getByTestId('pane-contrast')).toHaveCount(0)
  await expect(probe).toContainText('시험에서 고른 ② 은 정답이 아니에요')
  await expect(probe).not.toContainText(NOT_A_TEST)
  const first = replies.find((r) => r.url.endsWith('/answer'))!.body
  expect(first).toMatchObject({ ok: true, stored: true, isCorrect: false, choice: 2 })
  expect(first.reveal).toBeUndefined()
  expect(JSON.stringify(first.probe)).not.toMatch(/"answer"|"flags"|"review"|"steps"/)
  const view = first.probe as { minis: { kind: string }[]; hintSteps: number }
  expect(view.minis.map((m) => m.kind)).toEqual(['sentence', 'contrast'])
  expect(view.hintSteps).toBe(4)
  for (let i = 0; i < view.minis.length; i++) {
    await page.getByTestId('probe-option-1').click()
    await page.getByTestId('probe-submit').click()
    await expect(page.getByTestId('probe-mini-result')).toBeVisible({ timeout: 30_000 })
    await page.getByTestId('probe-next').click()
  }
  await expect(probe).toHaveAttribute('data-stage', 'retry')
  await page.getByTestId(`probe-retry-${KEY[19]}`).click()
  await page.getByTestId('probe-retry-submit').click()
  await expect(page.getByTestId('probe-done')).toHaveAttribute('data-end', 'solved', { timeout: 30_000 })
  await page.getByTestId('probe-finish').click()
  await expect(page.getByTestId('pane-contrast')).toBeVisible({ timeout: 60_000 })
  await ctx.close()
})

test('학평 찍음 표시 오답(32번 ③) — 「찍음」 한 줄 · 다른 선지를 겨냥한 대조 물음은 내지 않는다', async ({ browser }) => {
  const { ctx, page, replies } = await open(browser, 32)
  await expect(page.getByTestId('judge-exam-mark')).toHaveText('응답지에 「찍음」 으로 표시한 문항이에요.')
  await expect(page.locator('[data-testid^="judge-confidence-"]')).toHaveCount(0)
  await page.getByTestId('judge-submit').click()
  await expect(page.getByTestId('cause-probe')).toBeVisible({ timeout: 60_000 })
  const view = replies.find((r) => r.url.endsWith('/answer'))!.body.probe as { minis: { kind: string }[]; hintSteps: number }
  expect(view.minis.map((m) => m.kind)).toEqual(['sentence'])
  expect(view.hintSteps).toBe(0)
  await page.getByTestId('probe-skip').click()
  await expect(page.getByTestId('pane-contrast')).toBeVisible({ timeout: 60_000 })
  await ctx.close()
})

test('학평 응답지에서 맞힌 문항(19번)은 따라가기 없이 바로 대조로 간다', async ({ browser }) => {
  const { ctx, page, replies } = await open(browser, 19)
  await expect(page.getByTestId('judge-first')).toHaveAttribute('data-origin', 'exam')
  await expect(page.getByTestId(`judge-choice-${KEY[18]}`)).toHaveAttribute('aria-pressed', 'true')
  await page.getByTestId('judge-submit').click()
  await expect(page.getByTestId('pane-contrast')).toBeVisible({ timeout: 60_000 })
  await expect(page.getByTestId('cause-probe')).toHaveCount(0)
  await expect(page.getByTestId('judge-result')).toHaveAttribute('data-correct', 'true')
  expect(replies.find((r) => r.url.endsWith('/answer'))!.body.probe).toBeUndefined()
  await ctx.close()
})

test('고1 학평 오답(18번 ①) — 고1 응답지에서도 고른 오답을 겨냥한 따라가기가 열린다', async ({ browser }) => {
  const { ctx, page, replies } = await open(browser, 18, G1_EXAM, dxG1)
  await expect(page.getByTestId('judge-first')).toHaveAttribute('data-origin', 'exam')
  await expect(page.getByTestId('judge-choice-1')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('[data-testid^="judge-confidence-"]')).toHaveCount(0)
  await page.getByTestId('judge-submit').click()
  const probe = page.getByTestId('cause-probe')
  await expect(probe).toBeVisible({ timeout: 60_000 })
  await expect(probe).toContainText('시험에서 고른 ① 은 정답이 아니에요')
  await expect(probe).not.toContainText(NOT_A_TEST)
  const first = replies.find((r) => r.url.endsWith('/answer'))!.body
  expect(first.reveal).toBeUndefined()
  const view = first.probe as { minis: { kind: string }[]; hintSteps: number }
  expect(view.minis.map((m) => m.kind)).toEqual(['vocab', 'sentence', 'ref', 'contrast'])
  expect(view.hintSteps).toBe(4)
  await page.getByTestId('probe-skip').click()
  await expect(page.getByTestId('pane-contrast')).toBeVisible({ timeout: 60_000 })
  await ctx.close()
})
