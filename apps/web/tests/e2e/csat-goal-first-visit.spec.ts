// apps/web/tests/e2e/csat-goal-first-visit.spec.ts
//
// **학습지도 v5 — 처음 온 학습자의 눈으로 전체 화면(LONG_B 4단계).** 새 합성 계정 하나로:
//   ① 빈 화면 → ② 기준 고름 → ③ 목표 넣음 → ④ 응답지 1장 → ⑤ 계획(교재 1권) 저장 → ⑥ 첫 꼭지 화면 → ⑦ 꼭지 마침 → ⑧ 지도로 돌아옴.
//   화면마다: 전체 사진(데스크톱 1440) · axe(wcag2a/aa · 21a/aa) · 「다음에 할 것」 후보(눈에 보이는 단추 · 링크 · 입력 묶음)를 센다.
//   「다음에 할 것이 하나로 보이는가」 는 사진을 눈으로 보고 판단한다(세는 값은 그 근거).
// ⚠️ 엔진 스위치를 켠 서버에서만: CSAT_MAP_ENGINE=v5 NEXT_DIST_DIR=.next-b3106 npx next dev -p 3106
//      FIRST_SHOTS=<폴더> FIRST_OUT=<jsonl> CSAT_GOAL_E2E=v5 PLAYWRIGHT_BASE_URL=http://localhost:3106 npx playwright test tests/e2e/csat-goal-first-visit.spec.ts
// ⚠️ 개발 DB 에 쓴다(새 합성 계정과 그 기록만 · LONG_B §0). 분석 이벤트는 가로챈다.
import fs from 'node:fs'

import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

import { freshAccount } from './utils/fresh-account'

const MODE = process.env.CSAT_GOAL_E2E
const BASE = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3000'
const SHOTS = process.env.FIRST_SHOTS
const OUT = process.env.FIRST_OUT
const KEY2024 = '514323434251511231154125423324225434434125533'
const sheet = (wrong: number[]) => [...KEY2024].map((d, i) => (wrong.includes(i + 1) ? String((Number(d) % 5) + 1) : d)).join('')
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000 + 9 * 3_600_000).toISOString().slice(0, 10)
const inMonths = (n: number) => new Date(Date.now() + n * 30 * 86_400_000).toISOString().slice(0, 10)

async function afterReload(page: Page, click: () => Promise<void>) {
  await Promise.all([page.waitForEvent('load', { timeout: 180_000 }), click()])
  await page.getByTestId('goal-reach').waitFor({ timeout: 180_000 })
}
/** 한 화면 — 사진 · axe · 다음에 할 것 후보 */
async function look(page: Page, name: string, scope: string) {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true })
  const axe = await new AxeBuilder({ page }).include(scope).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  const violations = axe.violations.map((v) => `${v.id}(${v.impact}) ×${v.nodes.length} — ${v.nodes[0]?.target.join(' ')}`)
  const actions = await page.locator(`${scope} button:visible, ${scope} a[href]:visible`).evaluateAll((els) => els.map((e) => (e.getAttribute('aria-label') || e.textContent || '').replace(/\s+/g, ' ').trim()).filter(Boolean))
  const headings = await page.locator(`${scope} h1:visible, ${scope} h2:visible, ${scope} h3:visible`).evaluateAll((els) => els.map((e) => (e.textContent || '').replace(/\s+/g, ' ').trim()))
  const next = page.getByTestId('next-step')
  const nextKey = (await next.count()) ? await next.first().getAttribute('data-key') : null
  const row = { screen: name, nextKey, violations, actions: actions.length, actionNames: [...new Set(actions)].slice(0, 40), headings, scrollHeight: await page.evaluate(() => document.documentElement.scrollHeight) }
  console.log(`[first] ${name} 다음 ${nextKey} · 단추 · 링크 ${row.actions} · 제목 ${headings.length} · 높이 ${row.scrollHeight} · axe ${violations.length}`)
  if (OUT) fs.appendFileSync(OUT, JSON.stringify(row) + '\n')
  return row
}

test.setTimeout(900_000)

test('처음 온 학습자 — 응답지 → 목표 → 계획 → 첫 꼭지 → 결과(화면마다 사진 · axe)', async ({ browser }) => {
  test.skip(MODE !== 'v5', 'CSAT_GOAL_E2E=v5 로 스위치를 켠 서버에서만(건너뜀은 통과가 아니다)')
  const acc = await freshAccount(browser, 'goal-first')
  console.log(`[first] ${acc.email}`)
  const ctx = await browser.newContext({ storageState: acc.storageState, viewport: { width: 1440, height: 900 }, baseURL: BASE, locale: 'ko-KR', timezoneId: 'Asia/Seoul' })
  await ctx.route('**/api/analytics/event', (route) => route.fulfill({ json: { ok: true } }))
  const page = await ctx.newPage()
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(`pageerror ${String(e).slice(0, 200)}`))
  page.on('response', (r) => { if (r.status() >= 500) errors.push(`${r.status()} ${new URL(r.url()).pathname}`) })
  const rows = []
  await page.goto('/csat/goal', { waitUntil: 'load', timeout: 180_000 })
  await page.getByTestId('goal-reach').waitFor({ timeout: 180_000 })
  rows.push(await look(page, '01-empty', '[data-testid="goal-reach"]'))

  await page.getByTestId('basis-kice3').check()
  await afterReload(page, () => page.getByTestId('basis-save').click())
  rows.push(await look(page, '02-basis', '[data-testid="goal-reach"]'))

  await page.getByTestId('goal-grade').selectOption('1')
  await page.getByTestId('goal-date').fill(inMonths(5))
  await page.getByTestId('goal-hours').fill('6')
  await afterReload(page, () => page.getByTestId('goal-save').click())
  rows.push(await look(page, '03-goal', '[data-testid="goal-reach"]'))

  await page.getByTestId('open-sheet').click()
  await page.getByTestId('sheet-exam').selectOption('2024')
  await page.getByTestId('sheet-date').fill(daysAgo(5))
  await page.getByTestId('sheet-finished-yes').check()
  await page.getByTestId('sheet-bulk').fill(sheet([20, 24, 31, 33, 34, 37]))
  await page.getByTestId('sheet-bulk-fill').click()
  rows.push(await look(page, '04a-sheet-form', '[data-testid="goal-reach"]'))
  // 답을 다 넣으면 45줄 아래 저장 단추로 바로 간다(LONG_B 후속 · 응답지 입력 편의)
  await page.getByTestId('sheet-go-save').click()
  await expect(page.getByTestId('sheet-save')).toBeFocused()
  await afterReload(page, () => page.keyboard.press('Enter'))
  rows.push(await look(page, '04b-after-sheet', '[data-testid="goal-reach"]'))

  // 계획 — 교재가 보이는 첫 칸에 교재를 넣는다(그 밖의 칸은 운영 기준량 그대로)
  const add = page.locator('[data-testid^="plan-product-add-"]').first()
  test.skip((await add.count()) === 0, '이 학습자의 계획 줄에 열린 교재가 없다(건너뜀은 통과가 아니다)')
  await add.focus(); await page.keyboard.press('Enter')
  await page.getByTestId('plan-save').click()
  await expect(page.getByTestId('goal-notice')).toContainText('계획을 저장했어요')
  await page.reload({ waitUntil: 'load' })
  await page.getByTestId('goal-reach').waitFor({ timeout: 180_000 })
  rows.push(await look(page, '05-plan-saved', '[data-testid="goal-reach"]'))

  const week = page.getByTestId('week-tasks')
  await expect(week).toBeVisible()
  await Promise.all([page.waitForURL(/\/csat\/goal\/lesson\//, { timeout: 180_000 }), week.getByTestId('week-lesson-open').first().click()])
  await page.getByTestId('bank-lesson').waitFor({ timeout: 180_000 })
  rows.push(await look(page, '06-lesson', '[data-testid="bank-lesson"]'))
  for (let i = 0; i < 2; i++) {
    await page.getByRole('radio').first().click()
    await page.getByRole('button', { name: '제출' }).click()
    await expect(page.getByText(/정확해요|아쉬워요/).first()).toBeVisible({ timeout: 60_000 })
    if (i === 0) rows.push(await look(page, '06b-lesson-graded', '[data-testid="bank-lesson"]'))
    await page.getByRole('button', { name: i === 0 ? '다음' : '마치기' }).click()
  }
  await expect(page.getByTestId('bank-lesson-finished')).toBeVisible({ timeout: 60_000 })
  rows.push(await look(page, '07-lesson-done', '[data-testid="bank-lesson"]'))

  await page.goto('/csat/goal', { waitUntil: 'load', timeout: 180_000 })
  await page.getByTestId('goal-reach').waitFor({ timeout: 180_000 })
  rows.push(await look(page, '08-back', '[data-testid="goal-reach"]'))

  expect(rows.flatMap((r) => r.violations.map((v) => `${r.screen}: ${v}`))).toEqual([])
  // 화면마다 「다음에 할 것」 이 하나(LONG_B 4단계) — 기준을 고르기 전에는 고르는 상자 자체가 다음 일이다
  expect(Object.fromEntries(rows.filter((r) => r.screen.match(/^0[2-58]/)).map((r) => [r.screen, r.nextKey]))).toEqual({ '02-basis': 'goal', '03-goal': 'sheet', '04a-sheet-form': 'sheet', '04b-after-sheet': 'save_plan', '05-plan-saved': 'lesson', '08-back': 'lesson' })
  expect(errors).toEqual([])
  await ctx.close()
})
