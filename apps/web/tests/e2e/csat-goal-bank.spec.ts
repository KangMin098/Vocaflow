// apps/web/tests/e2e/csat-goal-bank.spec.ts
//
// **학습지도 v5 — 교재 은행 한 줄(S25 §1-7).** 새 합성 계정으로: 교재 넣기 → 「이번 주에 할 것」 → 한 꼭지 풀기 → 꼭지 완료 수가 오름 → 칸 상태는 그대로.
//   · 은행에 열린 교재(고3 · 수능 · R3 · 주제)가 있어야 돈다 — 없으면 건너뛴다(건너뜀은 통과가 아니다).
//     시험용 합성 교재를 넣고 지우는 SQL: 조율 폴더 `_f/work-b/s25-synthetic-product.sql`(run_id 'b-s25-e2e').
//   · 응답지는 2024 수능에서 R3-D2 칸 문항(20 · 24번)만 틀리게 넣어 R3-D2 가 채울 칸이 되게 한다(목표 1등급).
// ⚠️ 엔진 스위치를 켠 서버에서만 돈다(csat-goal.spec.ts 와 같다):
//      CSAT_MAP_ENGINE=v5 NEXT_DIST_DIR=.next-b3106 npx next dev -p 3106
//      CSAT_GOAL_E2E=v5 PLAYWRIGHT_BASE_URL=http://localhost:3106 npx playwright test tests/e2e/csat-goal-bank.spec.ts
// ⚠️ 개발 DB 에 실제로 쓴다(합성 계정의 응답지 · 계획 · bank_attempt · bank_lesson_progress · csat_item_attempts). 분석 이벤트는 가로챈다.

import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

import { freshAccount } from './utils/fresh-account'

const MODE = process.env.CSAT_GOAL_E2E
const BASE = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3000'
const KEY2024 = '514323434251511231154125423324225434434125533'
const sheet = (wrong: number[]) => [...KEY2024].map((d, i) => (wrong.includes(i + 1) ? String((Number(d) % 5) + 1) : d)).join('')
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000 + 9 * 3_600_000).toISOString().slice(0, 10)
const inMonths = (n: number) => new Date(Date.now() + n * 30 * 86_400_000).toISOString().slice(0, 10)

async function afterReload(page: Page, click: () => Promise<void>) {
  await Promise.all([page.waitForEvent('load', { timeout: 180_000 }), click()])
  await page.getByTestId('goal-reach').waitFor({ timeout: 180_000 })
}
async function axe(page: Page, scope: string, where: string) {
  const r = await new AxeBuilder({ page }).include(scope).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  expect(r.violations.map((v) => `${v.id}(${v.impact}) ×${v.nodes.length} — ${v.nodes[0]?.target.join(' ')}`), `axe · ${where}`).toEqual([])
}
/** 지도의 칸 상태 전부 — 꼭지를 풀기 전후로 같아야 한다 */
const mapStates = (page: Page) => page.locator('[data-testid="cell-map"] td[data-state]').evaluateAll((els) => els.map((e) => `${e.getAttribute('data-testid')}:${e.getAttribute('data-state')}:${e.getAttribute('data-n')}:${e.getAttribute('data-correct')}`))

test.describe.configure({ mode: 'serial' })
test.setTimeout(600_000)

test('교재 넣기 → 이번 주에 할 것 → 한 꼭지 풀기 → 꼭지 완료 수가 오름 → 칸 상태는 그대로', async ({ browser }) => {
  test.skip(MODE !== 'v5', 'CSAT_GOAL_E2E=v5 로 스위치를 켠 서버에서만 돈다(기본 실행에서는 건너뜀 — 통과가 아니다)')
  const acc = await freshAccount(browser, 'goal-bank')
  console.log(`[csat-goal-bank] ${acc.email}`)
  const ctx = await browser.newContext({ storageState: acc.storageState, viewport: { width: 1440, height: 900 }, baseURL: BASE, locale: 'ko-KR', timezoneId: 'Asia/Seoul' })
  const events: string[] = []
  await ctx.route('**/api/analytics/event', (route) => { events.push(route.request().postData() ?? ''); return route.fulfill({ json: { ok: true } }) })
  const page = await ctx.newPage()
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(`pageerror ${String(e).slice(0, 200)}`))
  page.on('response', (r) => { if (r.status() >= 500) errors.push(`${r.status()} ${new URL(r.url()).pathname}`) })
  await page.goto('/csat/goal', { waitUntil: 'load', timeout: 180_000 })
  await page.getByTestId('goal-reach').waitFor({ timeout: 180_000 })

  // 기준 · 목표 · 응답지(R3-D2 의 20 · 24번만 틀림)
  await page.getByTestId('basis-kice3').check()
  await afterReload(page, () => page.getByTestId('basis-save').click())
  await page.getByTestId('goal-grade').selectOption('1')
  await page.getByTestId('goal-date').fill(inMonths(5))
  await page.getByTestId('goal-hours').fill('6')
  await afterReload(page, () => page.getByTestId('goal-save').click())
  await page.getByTestId('open-sheet').click()
  await page.getByTestId('sheet-exam').selectOption('2024')
  await page.getByTestId('sheet-date').fill(daysAgo(5))
  await page.getByTestId('sheet-finished-yes').check()
  await page.getByTestId('sheet-bulk').fill(sheet([20, 24]))
  await page.getByTestId('sheet-bulk-fill').click()
  await afterReload(page, () => page.getByTestId('sheet-save').click())

  // 계획 줄의 「자료」 에 교재 한 줄 — 사실만 · 추정 · AI 검수만
  const material = page.getByTestId('plan-material-R3-D2')
  await expect(material).toBeVisible()
  const offers = material.getByTestId('bank-offer')
  test.skip((await offers.count()) === 0, '은행에 R3-D2 에 맞는 열린 교재가 없다 — 합성 교재 SQL 을 먼저 넣는다(건너뜀은 통과가 아니다)')
  // S37 규칙 B — 교재마다 붙는 꼴의 말(정확 = 「추정한 교재」 · AI 검수만)
  await expect(material.getByTestId('bank-fit-says').first()).toContainText('이 칸에 맞춘 것으로 추정한 교재예요')
  await expect(material.getByTestId('bank-fit-says').first()).toContainText('AI 검수만 거쳤어요')
  await axe(page, '[data-testid="plan"]', '계획 — 교재 고르기')
  const before = await mapStates(page)

  // 넣기(키보드) · 주당 꼭지 수 2 · 저장
  const add = page.getByTestId('plan-product-add-R3-D2')
  await add.focus(); await page.keyboard.press('Enter')
  await page.getByTestId('plan-lessons-R3-D2').selectOption('2')
  // 이번 주에 R3-D2 가 들어가게 — 다른 칸은 계획에서 뺀다(빼도 목록에는 남는다)
  for (const box of await page.locator('input[data-testid^="plan-include-"]').all()) {
    if ((await box.getAttribute('data-testid')) !== 'plan-include-R3-D2' && (await box.isChecked())) await box.uncheck()
  }
  await page.getByTestId('plan-save').click()
  await expect(page.getByTestId('goal-notice')).toContainText('계획을 저장했어요')
  expect(events.some((e) => e.includes('"csat_goal_bank_product_added"'))).toBe(true)
  await page.reload({ waitUntil: 'load' })
  await page.getByTestId('goal-reach').waitFor({ timeout: 180_000 })

  // 「이번 주에 할 것」 — 교재 줄의 다음 꼭지 · 진행은 0꼭지
  const week = page.getByTestId('week-tasks')
  await expect(week).toBeVisible()
  await expect(week.locator('[data-kind="bank"][data-cell="R3-D2"]')).toContainText('이번 주 2꼭지 중 0꼭지 마침')
  await expect(page.getByTestId('lessons-R3-D2')).toHaveAttribute('data-done', '0')
  await expect(page.getByTestId('done-R3-D2')).toHaveCount(0)
  await axe(page, '[data-testid="plan"]', '계획 — 이번 주에 할 것')

  // 한 꼭지 풀기(공장 연습 부품) → 마침 저장
  await Promise.all([page.waitForURL(/\/csat\/goal\/lesson\//, { timeout: 180_000 }), week.getByTestId('week-lesson-open').first().click()])
  await page.getByTestId('bank-lesson').waitFor({ timeout: 180_000 })
  await expect(page.getByTestId('bank-lesson-note')).toContainText('AI 검수만 거쳤어요')
  for (let i = 0; i < 2; i++) {
    await page.getByRole('radio').first().click()
    await page.getByRole('button', { name: '제출' }).click()
    await expect(page.getByText(/정확해요|아쉬워요/).first()).toBeVisible({ timeout: 60_000 })
    await axe(page, '[data-testid="bank-lesson"]', `꼭지 풀이 ${i + 1}`)
    await page.getByRole('button', { name: i === 0 ? '다음' : '마치기' }).click()
  }
  await expect(page.getByTestId('bank-lesson-finished')).toBeVisible({ timeout: 60_000 })
  expect(events.some((e) => e.includes('"csat_goal_bank_lesson_started"'))).toBe(true)
  expect(events.some((e) => e.includes('"csat_goal_bank_lesson_finished"'))).toBe(true)

  // 돌아오면 꼭지 완료 수가 오르고 칸 상태는 그대로
  await page.goto('/csat/goal', { waitUntil: 'load', timeout: 180_000 })
  await page.getByTestId('goal-reach').waitFor({ timeout: 180_000 })
  await expect(page.getByTestId('lessons-R3-D2')).toHaveAttribute('data-done', '1')
  await expect(page.getByTestId('week-tasks').locator('[data-kind="bank"]')).toContainText('이번 주 2꼭지 중 1꼭지 마침')
  expect(await mapStates(page)).toEqual(before)
  expect(errors).toEqual([])
  await ctx.close()
})
