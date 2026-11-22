// apps/web/tests/e2e/csat-cause-probe.spec.ts
//
// **오답 뒤 확인(S6) — 새 합성 계정으로 실제 저장까지.** 「가능」 문항을 틀리면 정답 없이 확인 문항 · 다시 풀기가 열리고,
// 「불가」 문항은 바로 대조로 간다. 건너뛰면 기록 없이 대조로 간다.
//
// ⚠️ 개발 DB 에 **실제로 쓴다**(learning_task_attempts · learning_exposures — 합성 계정 · synthetic 표시). 분석 이벤트만 가로챈다.
//    전제: `csat_cause_probe` 에 think-aloud-20 · fill-pool-kice 묶음이 실려 있다(M2509#40 · M2309#40 · 2025#38). 실려 있지 않으면 이 스펙은 실패한다(건너뛰지 않는다).
//    통과 관문은 「검수 3명 모두」(S8 §0-1) — 2명만 통과한 행은 닫혀 있고 화면에서 열리지 않는다(M2309#40 의 5단계 단서가 그렇게 닫혔다).
//    실행: PLAYWRIGHT_BASE_URL=http://localhost:3105 npx playwright test tests/e2e/csat-cause-probe.spec.ts
// 저장 행 확인은 계정 이메일(표준 출력)로 DB 에서 따로 읽는다 — 스펙은 서비스 키를 쓰지 않는다.

import { expect, test, type BrowserContext, type Page, type Response } from '@playwright/test'

import { freshAccount } from './utils/fresh-account'
import { waitTheaterSettled } from './utils/judge-first'

const OPEN = { slug: 'M2509-40', answer: 1 } // 발문 · 문장 · 지칭 확인 문항 + 힌트 5단계
const GATED = { slug: 'M2309-40', answer: 1 } // 발문 · 낱말 · 문장은 열려 있고, 5단계 단서는 관문(3명 모두 통과)으로 닫혔다
const SKIP = { slug: '2025-38', answer: 4 } // 낱말 확인 문항 + 힌트 4단계
const NONE = { slug: '2021-39', answer: 4 } // 확인 문항이 실려 있지 않은 문항(2026-34 에 확인 문항이 생겨 교체 · 2026-11-22 csat_cause_probe open 0행 확인)

let storage: Awaited<ReturnType<BrowserContext['storageState']>>

test.describe.configure({ mode: 'serial' })
test.setTimeout(240_000)

test.beforeAll(async ({ browser }) => {
  const acc = await freshAccount(browser, 'probe')
  storage = acc.storageState
  console.log(`[cause-probe] account ${acc.email}`)
})

async function open(browser: import('@playwright/test').Browser, slug: string) {
  const ctx = await browser.newContext({ storageState: storage, viewport: { width: 1440, height: 900 }, baseURL: process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3000' })
  await ctx.route('**/api/analytics/event', (route) => route.fulfill({ json: { ok: true } }))
  const page = await ctx.newPage()
  const replies: { url: string; body: Record<string, unknown> }[] = []
  page.on('response', (res: Response) => {
    if (!/\/api\/csat\/item\/[^/]+\/(answer|probe)$/.test(new URL(res.url()).pathname)) return
    void res.json().then((body) => replies.push({ url: new URL(res.url()).pathname, body: body as Record<string, unknown> })).catch(() => {})
  })
  await page.goto(`/csat/item/${slug}`, { waitUntil: 'domcontentloaded', timeout: 120_000 })
  await waitTheaterSettled(page, 90_000)
  await expect(page.getByTestId('judge-first')).toBeVisible({ timeout: 60_000 })
  return { ctx, page, replies }
}
const wrongOf = (answer: number, k = 0) => [1, 2, 3, 4, 5].filter((n) => n !== answer)[k]
async function judgeWrong(page: Page, answer: number, confidence?: 'sure' | 'unsure' | 'guess') {
  await page.getByTestId(`judge-choice-${wrongOf(answer)}`).click()
  if (confidence) await page.getByTestId(`judge-confidence-${confidence}`).click()
  await page.getByTestId('judge-submit').click()
}

test('가능 문항 — 틀리면 정답 없이 확인 문항이 열리고, 힌트를 한 단계씩 받아 다시 풀고, 끝에 대조가 열린다', async ({ browser }) => {
  const { ctx, page, replies } = await open(browser, OPEN.slug)
  await judgeWrong(page, OPEN.answer, 'unsure')
  const probe = page.getByTestId('cause-probe')
  await expect(probe).toBeVisible({ timeout: 60_000 })
  await expect(page.getByTestId('pane-contrast')).toHaveCount(0)
  // 판단 제출 응답에 정답 자료가 없다
  const first = replies.find((r) => r.url.endsWith('/answer'))!.body
  expect(first.reveal).toBeUndefined()
  expect(first.mainDistractor).toBeUndefined()
  expect(JSON.stringify(first.probe)).not.toMatch(/"answer"|"flags"|"review"|"steps"/)
  const minis = (first.probe as { minis: { kind: string; options: string[] }[]; hintSteps: number }).minis
  expect(minis.map((m) => m.kind)).toEqual(['stem', 'sentence', 'ref'])
  expect((first.probe as { hintSteps: number }).hintSteps).toBe(5)

  // 확인 문항 셋 — 첫 보기를 고른다(맞고 틀림은 서버가 정한다). 결과 문장은 이 문항의 사실만 말한다
  for (let i = 0; i < minis.length; i++) {
    await expect(probe).toHaveAttribute('data-stage', 'mini')
    await page.getByTestId('probe-option-1').click()
    await page.getByTestId('probe-submit').click()
    const result = page.getByTestId('probe-mini-result')
    await expect(result).toBeVisible({ timeout: 30_000 })
    await expect(result).toHaveText(/^(여기는 맞게 봤어요\.|여기서 어긋났어요\. 맞는 보기는 \d번이에요\.)$/)
    await page.getByTestId('probe-next').click()
  }

  // 다시 풀기 — 힌트 없이 한 번(오답) → 힌트 1 → 오답 → 힌트 2 → 정답
  await expect(probe).toHaveAttribute('data-stage', 'retry')
  await expect(page.getByTestId('probe-hints')).toHaveCount(0)
  await page.getByTestId(`probe-retry-${wrongOf(OPEN.answer, 1)}`).click()
  await page.getByTestId('probe-retry-submit').click()
  await expect(page.getByTestId('probe-hints').locator('li')).toHaveCount(1, { timeout: 30_000 })
  await page.getByTestId(`probe-retry-${wrongOf(OPEN.answer, 2)}`).click()
  await page.getByTestId('probe-retry-submit').click()
  await expect(page.getByTestId('probe-hints').locator('li')).toHaveCount(2, { timeout: 30_000 })
  await page.getByTestId(`probe-retry-${OPEN.answer}`).click()
  await page.getByTestId('probe-retry-submit').click()
  await expect(page.getByTestId('probe-done')).toHaveAttribute('data-end', 'solved', { timeout: 30_000 })
  await expect(page.getByTestId('probe-done')).toHaveText('단서 2개를 본 뒤 정답에 닿았어요. 이제 근거와 대조해 보세요.')

  // 다시 풀기 응답은 다음 힌트 하나씩만 싣는다
  const retries = replies.filter((r) => r.url.endsWith('/probe') && typeof r.body.step === 'number').map((r) => r.body)
  expect(retries.map((r) => [r.step, r.correct, (r.nextHint as { n: number } | null)?.n ?? null])).toEqual([[1, false, 2], [2, false, 3], [3, true, null]])

  await page.getByTestId('probe-finish').click()
  await expect(page.getByTestId('pane-contrast')).toBeVisible({ timeout: 60_000 })
  await expect(probe).toHaveCount(0)
  await expect(page.getByTestId('judge-result')).toHaveAttribute('data-correct', 'false')
  // 화면 문구에 학습자를 판정하는 말이 없다
  await expect(page.locator('body')).not.toContainText(/취약|부족해요|약점|수준이|실력이/)
  await ctx.close()
})

test('관문으로 닫힌 행은 열리지 않는다 — 단서가 닫힌 문항은 물음만 따라가고 선지 다시 고르기 없이 대조로 간다', async ({ browser }) => {
  const { ctx, page, replies } = await open(browser, GATED.slug)
  await judgeWrong(page, GATED.answer)
  const probe = page.getByTestId('cause-probe')
  await expect(probe).toBeVisible({ timeout: 60_000 })
  const view = replies.find((r) => r.url.endsWith('/answer'))!.body.probe as { minis: { kind: string }[]; hintSteps: number }
  expect(view.minis.map((m) => m.kind)).toEqual(['stem', 'vocab', 'sentence'])
  expect(view.hintSteps).toBe(0) // 검수 2명만 통과한 5단계 단서 — 닫힘
  for (let i = 0; i < view.minis.length; i++) {
    await page.getByTestId('probe-option-1').click()
    await page.getByTestId('probe-submit').click()
    await expect(page.getByTestId('probe-mini-result')).toBeVisible({ timeout: 30_000 })
    await page.getByTestId('probe-next').click()
  }
  await expect(page.getByTestId('probe-done')).toHaveAttribute('data-end', 'minis')
  await expect(page.locator('[data-testid^="probe-retry-"]')).toHaveCount(0)
  await page.getByTestId('probe-finish').click()
  await expect(page.getByTestId('pane-contrast')).toBeVisible({ timeout: 60_000 })
  await ctx.close()
})

test('가능 문항 — 건너뛰면 확인 기록 없이 바로 대조가 열린다', async ({ browser }) => {
  const { ctx, page, replies } = await open(browser, SKIP.slug)
  await judgeWrong(page, SKIP.answer)
  await expect(page.getByTestId('cause-probe')).toBeVisible({ timeout: 60_000 })
  await page.getByTestId('probe-skip').click()
  await expect(page.getByTestId('pane-contrast')).toBeVisible({ timeout: 60_000 })
  const calls = replies.filter((r) => r.url.endsWith('/probe'))
  expect(calls).toHaveLength(1) // finish 한 번뿐 — mini · retry 없음
  expect((calls[0].body.reveal as { gate: { answer: number } }).gate.answer).toBe(SKIP.answer)
  await ctx.close()
})

test('불가 문항 — 틀려도 확인 문항 없이 바로 대조가 열린다 · 맞힌 판단도 열지 않는다', async ({ browser }) => {
  const a = await open(browser, NONE.slug)
  await judgeWrong(a.page, NONE.answer, 'guess')
  await expect(a.page.getByTestId('pane-contrast')).toBeVisible({ timeout: 60_000 })
  await expect(a.page.getByTestId('cause-probe')).toHaveCount(0)
  const body = a.replies.find((r) => r.url.endsWith('/answer'))!.body
  expect(body.probe).toBeUndefined()
  expect((body.reveal as { gate: { answer: number } }).gate.answer).toBe(NONE.answer)
  await a.ctx.close()

  // 확인 문항이 실린 문항이라도 맞히면 열지 않는다(다른 「가능」 문항으로 — 앞 테스트가 쓴 문항은 이미 공개됐다)
  const b = await open(browser, 'M2309-29')
  await b.page.getByTestId('judge-choice-2').click()
  await b.page.getByTestId('judge-submit').click()
  await expect(b.page.getByTestId('pane-contrast')).toBeVisible({ timeout: 60_000 })
  await expect(b.page.getByTestId('cause-probe')).toHaveCount(0)
  await expect(b.page.getByTestId('judge-result')).toHaveAttribute('data-correct', 'true')
  await b.ctx.close()
})
