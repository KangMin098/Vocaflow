// apps/web/tests/e2e/csat-exam-wrong-entry.spec.ts
//
// **응답지에서 온 오답으로 기출분석에 들어오기(S7 · S8) — 새 합성 계정으로 실제 저장까지.**
// 학습자는 밖에서 푼 시험의 응답지를 넣고(학습지도), 틀린 문항을 `?dx=<시험 기록 id>` 로 연다. 그때:
//   · 시험에서 고른 오답이 채워져 있고 바꿀 수 없다 · 확신도를 다시 묻지 않는다(응답지의 표시를 서버가 옮긴다)
//   · 응답지에 「찍음」 「헷갈림」 으로 표시한 문항은 그 사실이 한 줄로 보인다
//   · 틀린 답을 확정하면 **시험에서 고른 오답을 겨냥해** 「놓친 곳 따라가 보기」 가 열린다(대조 미니 문항은 그 오답을 겨냥한 것만)
//   · 문구는 분석 흐름이다 — 점수 · 정답률 · 「다시 풀기」 가 없다
//   · 답을 적지 않은 문항(시간이 없어 못 풂)은 응답지 진입이 아니라 보통의 판단으로 열린다
//   · 응답지에서 **표시하지 않은 문항**(18 · 19번)은 저장되는 판단 기록에 확신도 칸이 없다(null — 「확실」 이 아니다 · S9 §0-4 `sheetMarkOf`).
//     화면에서는 표시 줄이 없는 것으로 고정한다. 저장 값은 이 스펙이 읽지 못한다(서비스 키를 쓰지 않는다) — 실행 뒤 계정 이메일로 DB 에서 따로 읽어 확인한다
//     (2026-11-15 확인: item-answer 의 response 에 confidence 키 없음 · 찍음 · 헷갈림 문항에는 guess · unsure).
//
// ⚠️ 개발 DB 에 **실제로 쓴다**(csat_dx_session · csat_dx_response · learning_task_attempts · learning_exposures — 합성 계정). 분석 이벤트만 가로챈다.
//    응답지는 화면이 아니라 기존 시험 기록 API(`POST /api/csat/diagnosis/sessions`)로 넣는다 — 응답지 입력 화면은 트랙 B 의 것이다.
//    전제: `csat_cause_probe` 에 fill-y2027-m2706 묶음이 실려 있다(2027학년도 6월 모의평가). 실려 있지 않으면 실패한다(건너뛰지 않는다).
//    실행: PLAYWRIGHT_BASE_URL=http://localhost:3105 npx playwright test tests/e2e/csat-exam-wrong-entry.spec.ts

import crypto from 'node:crypto'

import { expect, test, type Browser, type BrowserContext, type Response } from '@playwright/test'

import { freshAccount } from './utils/fresh-account'
import { waitTheaterSettled } from './utils/judge-first'

const EXAM = 'M2706'
// 2027학년도 6월 모의평가 정답(1~45번) — 응답지를 「거의 다 맞고 몇 개 틀린」 모양으로 만들려고 쓴다
const KEY = [2, 1, 3, 5, 3, 1, 1, 4, 5, 3, 4, 1, 5, 2, 2, 5, 4, 3, 1, 3, 2, 1, 2, 2, 3, 3, 4, 4, 2, 4, 1, 2, 2, 1, 4, 5, 4, 3, 3, 5, 1, 5, 5, 5, 4]
// 틀린 문항: 18번(①) · 20번(② · 헷갈림) · 33번(① · 찍음) · 44 · 45번(답 없음 · 시간이 없어 못 풂)
const WRONG: Record<number, number | null> = { 18: 1, 20: 2, 33: 1, 44: null, 45: null }
const FLAGS = { 20: 'unsure', 33: 'guess', 44: 'timeout', 45: 'timeout' }
const BASE = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3000'

let storage: Awaited<ReturnType<BrowserContext['storageState']>>
let dx = ''

test.describe.configure({ mode: 'serial' })
test.setTimeout(240_000)

test.beforeAll(async ({ browser }) => {
  const acc = await freshAccount(browser, 'examwrong')
  storage = acc.storageState
  const ctx = await browser.newContext({ storageState: storage, baseURL: BASE })
  const choices = Object.fromEntries(KEY.map((a, i) => [i + 1, i + 1 in WRONG ? WRONG[i + 1] : a]))
  const res = await ctx.request.post('/api/csat/diagnosis/sessions', { data: { examId: EXAM, mode: 'live', takenAt: '2026-06-04', totalMinutes: 70, clientKey: crypto.randomUUID(), choices, flags: FLAGS } })
  expect(res.status(), await res.text()).toBe(200)
  const out = (await res.json()) as { sessionId: string; wrong: number[] }
  expect(out.wrong).toEqual([18, 20, 33, 44, 45])
  dx = out.sessionId
  console.log(`[exam-wrong-entry] account ${acc.email} · dx ${dx}`)
  await ctx.close()
})

async function open(browser: Browser, no: number, withDx = true) {
  const ctx = await browser.newContext({ storageState: storage, viewport: { width: 1440, height: 900 }, baseURL: BASE })
  await ctx.route('**/api/analytics/event', (route) => route.fulfill({ json: { ok: true } }))
  const page = await ctx.newPage()
  const replies: { url: string; body: Record<string, unknown> }[] = []
  page.on('response', (res: Response) => {
    if (!/\/api\/csat\/item\/[^/]+\/(answer|probe)$/.test(new URL(res.url()).pathname)) return
    void res.json().then((body) => replies.push({ url: new URL(res.url()).pathname, body: body as Record<string, unknown> })).catch(() => {})
  })
  await page.goto(`/csat/item/${EXAM}-${no}${withDx ? `?dx=${dx}` : ''}`, { waitUntil: 'domcontentloaded', timeout: 120_000 })
  await waitTheaterSettled(page, 90_000)
  await expect(page.getByTestId('judge-first')).toBeVisible({ timeout: 60_000 })
  return { ctx, page, replies }
}
/** 분석 흐름의 문구인가 — 채점하는 시험의 말(점수 · 정답률 · 다시 풀기 …)이 없다 */
const NOT_A_TEST = /점수|정답률|맞은 개수|다시 풀|재시험|채점|취약|약점|수준이|실력이/

test('표시 없는 오답(18번 ①) — 고른 오답이 잠긴 채 채워지고, 확신도를 묻지 않고, 그 오답을 겨냥한 대조 물음까지 열린다', async ({ browser }) => {
  const { ctx, page, replies } = await open(browser, 18)
  const judge = page.getByTestId('judge-first')
  await expect(judge).toHaveAttribute('data-origin', 'exam')
  await expect(judge).toContainText('시험에서 고른 답')
  await expect(page.getByTestId('judge-choice-1')).toHaveAttribute('aria-pressed', 'true')
  for (const n of [1, 2, 3, 4, 5]) await expect(page.getByTestId(`judge-choice-${n}`)).toBeDisabled()
  // 확신도를 다시 묻지 않는다 · 표시가 없는 문항이라 표시 줄도 없다
  await expect(page.locator('[data-testid^="judge-confidence-"]')).toHaveCount(0)
  await expect(page.getByTestId('judge-exam-mark')).toHaveCount(0)

  await page.getByTestId('judge-submit').click()
  const probe = page.getByTestId('cause-probe')
  await expect(probe).toBeVisible({ timeout: 60_000 })
  await expect(page.getByTestId('pane-contrast')).toHaveCount(0)
  await expect(probe).toContainText('시험에서 고른 ① 은 정답이 아니에요 · 대조 전에, 어디서 놓쳤는지 따라가 봐요')
  await expect(probe).not.toContainText(NOT_A_TEST)

  // 판단 응답 — 시험에서 고른 답으로 채점됐고 정답 자료가 없다. 대조 미니 문항은 고른 ①을 겨냥한 것이 맨 끝에 선다
  const first = replies.find((r) => r.url.endsWith('/answer'))!.body
  expect(first).toMatchObject({ ok: true, stored: true, isCorrect: false, choice: 1 })
  expect(first.reveal).toBeUndefined()
  expect(JSON.stringify(first.probe)).not.toMatch(/"answer"|"flags"|"review"|"steps"/)
  const view = first.probe as { minis: { kind: string }[]; hintSteps: number }
  expect(view.minis.map((m) => m.kind)).toEqual(['sentence', 'ref', 'contrast'])
  expect(view.hintSteps).toBe(4)

  for (let i = 0; i < view.minis.length; i++) {
    await expect(probe).toHaveAttribute('data-stage', 'mini')
    if (view.minis[i].kind === 'contrast') await expect(probe).toContainText('고른 선지')
    await page.getByTestId('probe-option-1').click()
    await page.getByTestId('probe-submit').click()
    await expect(page.getByTestId('probe-mini-result')).toHaveText(/^(여기는 맞게 봤어요\.|여기서 어긋났어요\. 맞는 보기는 \d번이에요\.)$/, { timeout: 30_000 })
    await page.getByTestId('probe-next').click()
  }
  // 선지 다시 고르기 — 단서 없이 정답(③)
  await expect(probe).toHaveAttribute('data-stage', 'retry')
  await expect(probe).not.toContainText(NOT_A_TEST)
  await page.getByTestId(`probe-retry-${KEY[17]}`).click()
  await page.getByTestId('probe-retry-submit').click()
  await expect(page.getByTestId('probe-done')).toHaveText('단서 없이 다시 골라 정답에 닿았어요. 이제 근거와 대조해 보세요.', { timeout: 30_000 })
  await page.getByTestId('probe-finish').click()
  await expect(page.getByTestId('pane-contrast')).toBeVisible({ timeout: 60_000 })
  await expect(page.getByTestId('judge-result')).toHaveAttribute('data-correct', 'false')
  await ctx.close()
})

test('찍음 표시 오답(33번 ①) — 「찍음」 이 사실 그대로 한 줄로 보이고 확신도는 묻지 않는다 · 단서가 없는 문항은 물음만 따라가고 대조로', async ({ browser }) => {
  const { ctx, page, replies } = await open(browser, 33)
  await expect(page.getByTestId('judge-first')).toHaveAttribute('data-origin', 'exam')
  await expect(page.getByTestId('judge-exam-mark')).toHaveAttribute('data-mark', 'guess')
  await expect(page.getByTestId('judge-exam-mark')).toHaveText('응답지에 「찍음」 으로 표시한 문항이에요.')
  await expect(page.locator('[data-testid^="judge-confidence-"]')).toHaveCount(0)

  await page.getByTestId('judge-submit').click()
  const probe = page.getByTestId('cause-probe')
  await expect(probe).toBeVisible({ timeout: 60_000 })
  const view = replies.find((r) => r.url.endsWith('/answer'))!.body.probe as { minis: { kind: string }[]; hintSteps: number }
  expect(view.minis.map((m) => m.kind)).toEqual(['vocab', 'contrast'])
  expect(view.hintSteps).toBe(0)
  for (let i = 0; i < view.minis.length; i++) {
    await page.getByTestId('probe-option-1').click()
    await page.getByTestId('probe-submit').click()
    await expect(page.getByTestId('probe-mini-result')).toBeVisible({ timeout: 30_000 })
    await page.getByTestId('probe-next').click()
  }
  // 단서(힌트)가 열려 있지 않은 문항 — 선지 다시 고르기 없이 대조로 간다
  await expect(page.getByTestId('probe-done')).toHaveAttribute('data-end', 'minis')
  await expect(page.locator('[data-testid^="probe-retry-"]')).toHaveCount(0)
  await page.getByTestId('probe-finish').click()
  await expect(page.getByTestId('pane-contrast')).toBeVisible({ timeout: 60_000 })
  await ctx.close()
})

test('헷갈림 표시 오답(20번 ②) — 다른 선지(①)를 겨냥한 대조 물음은 내지 않는다', async ({ browser }) => {
  const { ctx, page, replies } = await open(browser, 20)
  await expect(page.getByTestId('judge-exam-mark')).toHaveText('응답지에 「헷갈림」 으로 표시한 문항이에요.')
  await expect(page.getByTestId('judge-choice-2')).toHaveAttribute('aria-pressed', 'true')
  await page.getByTestId('judge-submit').click()
  await expect(page.getByTestId('cause-probe')).toBeVisible({ timeout: 60_000 })
  const body = replies.find((r) => r.url.endsWith('/answer'))!.body
  expect(body).toMatchObject({ isCorrect: false, choice: 2 })
  expect((body.probe as { minis: { kind: string }[] }).minis.map((m) => m.kind)).toEqual(['vocab', 'sentence', 'ref'])
  // 건너뛰어도 된다 — 기록 없이 대조
  await page.getByTestId('probe-skip').click()
  await expect(page.getByTestId('pane-contrast')).toBeVisible({ timeout: 60_000 })
  await ctx.close()
})

test('답을 적지 않은 문항(45번 · 못 풂)은 보통의 판단으로 열리고, 시험에서 맞힌 문항(19번)은 따라가기 없이 대조로 간다', async ({ browser }) => {
  // 답이 없으면 시험에서 고른 오답이 없다 — 응답지 진입이 아니라 처음 판단(확신도 칸 있음 · 표시 줄 없음)
  const a = await open(browser, 45)
  await expect(a.page.getByTestId('judge-first')).toHaveAttribute('data-origin', 'app')
  await expect(a.page.getByTestId('judge-exam-mark')).toHaveCount(0)
  await expect(a.page.getByTestId('judge-confidence-guess')).toBeVisible()
  await expect(a.page.getByTestId('judge-choice-1')).toBeEnabled()
  await a.ctx.close()

  const b = await open(browser, 19)
  await expect(b.page.getByTestId('judge-first')).toHaveAttribute('data-origin', 'exam')
  await expect(b.page.getByTestId(`judge-choice-${KEY[18]}`)).toHaveAttribute('aria-pressed', 'true')
  await b.page.getByTestId('judge-submit').click()
  await expect(b.page.getByTestId('pane-contrast')).toBeVisible({ timeout: 60_000 })
  await expect(b.page.getByTestId('cause-probe')).toHaveCount(0)
  await expect(b.page.getByTestId('judge-result')).toHaveAttribute('data-correct', 'true')
  expect(b.replies.find((r) => r.url.endsWith('/answer'))!.body.probe).toBeUndefined()
  await b.ctx.close()
})
