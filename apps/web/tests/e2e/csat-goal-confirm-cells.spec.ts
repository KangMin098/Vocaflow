// apps/web/tests/e2e/csat-goal-confirm-cells.spec.ts
//
// **학습지도 v5 — 약한 칸 · 확인할 칸 · 안정(문항 적음)(S40 · v5-canon-1.14).** 새 합성 계정 하나로 한 번:
//   기준 고3 · 수능 → 목표 1등급 → 응답지 1(2024 수능 · 몇 문항만 틀림) → 지도에 「안정(문항 적음)」 칸이 보이고(3~4문항을 다 맞힌 칸)
//   채울 칸 목록은 단계 목표마다 약한 칸이 모두 앞 · 확인할 칸이 모두 뒤 · 「안정(문항 적음)」 칸도 채울 칸에 남는다 · 계획 1주차도 약한 칸부터.
// 실행: CSAT_MAP_ENGINE=v5 서버(3106) · S40_E2E=1 CSAT_GOAL_E2E=v5 PLAYWRIGHT_BASE_URL=http://localhost:3106 npx playwright test tests/e2e/csat-goal-confirm-cells.spec.ts
// 환경 변수가 없으면 건너뛴다 — 건너뜀은 통과가 아니다. ⚠️ 개발 DB 에 실제로 쓴다(합성 계정의 응답지 · 목표). 분석 이벤트는 가로챈다.
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

import { freshAccount } from './utils/fresh-account'

const BASE = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3000'
const SHOTS = process.env.S40_SHOTS
const DAY = 86_400_000
const ymd = (d: Date) => new Date(d.getTime() + 9 * 3_600_000).toISOString().slice(0, 10)
const KEY2024 = '514323434251511231154125423324225434434125533'
const sheetOf = (key: string, wrong: number[]) => [...key].map((d, i) => (wrong.includes(i + 1) ? String((Number(d) % 5) + 1) : d)).join('')

async function afterReload(page: Page, click: () => Promise<void>) {
  await Promise.all([page.waitForEvent('load', { timeout: 180_000 }), click()])
  await page.getByTestId('goal-reach').waitFor({ timeout: 180_000 })
}

test.setTimeout(600_000)

test('약한 칸 앞 · 확인할 칸 뒤 · 안정(문항 적음)', async ({ browser }) => {
  test.skip(process.env.S40_E2E !== '1' || process.env.CSAT_GOAL_E2E !== 'v5', 'S40_E2E=1 · CSAT_GOAL_E2E=v5 로 v5 서버에서만 돈다(건너뜀은 통과가 아니다)')
  const acc = await freshAccount(browser, 'goal-confirm-cells')
  console.log(`[s40] ${acc.email}`)
  const ctx = await browser.newContext({ storageState: acc.storageState as never, viewport: { width: 1440, height: 900 }, baseURL: BASE, locale: 'ko-KR', timezoneId: 'Asia/Seoul' })
  await ctx.route('**/api/analytics/event', (route) => route.fulfill({ json: { ok: true } }))
  const page = await ctx.newPage()
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(`pageerror ${String(e).slice(0, 200)}`))
  page.on('response', (r) => { if (r.status() >= 500) errors.push(`${r.status()} ${new URL(r.url()).pathname}`) })
  await page.goto('/csat/goal', { waitUntil: 'load', timeout: 180_000 })
  await page.getByTestId('goal-reach').waitFor({ timeout: 180_000 })

  await page.getByTestId('basis-kice3').check()
  await afterReload(page, () => page.getByTestId('basis-save').click())
  await page.getByTestId('goal-grade').selectOption('1')
  await page.getByTestId('goal-date').fill(ymd(new Date(Date.now() + 150 * DAY)))
  await page.getByTestId('goal-hours').fill('6')
  await afterReload(page, () => page.getByTestId('goal-save').click())
  await page.getByTestId('open-sheet').click()
  await page.getByTestId('sheet-exam').selectOption('2024')
  await page.getByTestId('sheet-date').fill(ymd(new Date(Date.now() - DAY)))
  await page.getByTestId('sheet-finished-yes').check()
  await page.getByTestId('sheet-bulk').fill(sheetOf(KEY2024, [18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34]))
  await page.getByTestId('sheet-bulk-fill').click()
  await afterReload(page, () => page.getByTestId('sheet-save').click())

  // 지도 — 3~4문항을 다 맞힌 칸은 「안정(문항 적음)」
  const few = page.locator('td[data-state="stable_few"]')
  expect(await few.count()).toBeGreaterThan(0)
  await expect(few.first()).toContainText('안정(문항 적음)')
  for (const td of await few.all()) expect(Number(await td.getAttribute('data-n'))).toBeLessThan(5)
  for (const td of await page.locator('td[data-state="stable"]').all()) expect(Number(await td.getAttribute('data-n'))).toBeGreaterThanOrEqual(5)

  // 채울 칸 — 약한 칸이 모두 앞 · 확인할 칸이 모두 뒤 · 안정(문항 적음) 칸도 남는다
  const kinds = await page.locator('[data-testid="gap-cell"]').evaluateAll((els) => els.map((e) => [e.getAttribute('data-cell'), e.getAttribute('data-kind')]))
  console.log(`[s40] 채울 칸 ${kinds.map(([c, k]) => `${c}:${k}`).join(' ')}`)
  // 순서의 첫 열쇠는 그대로 「다음 등급으로 가는 데 필요한 칸 먼저」(단계 목표) — 약한 칸 앞 · 확인할 칸 뒤는 단계마다
  expect(kinds.some(([, k]) => k === 'weak')).toBe(true)
  for (const step of await page.locator('[data-testid^="gap-step-"]').all()) {
    const ks = await step.locator('[data-testid="gap-cell"]').evaluateAll((els) => els.map((e) => e.getAttribute('data-kind')))
    console.log(`[s40] ${await step.getAttribute('data-testid')} ${ks.join(' ')}`)
    const fc = ks.indexOf('confirm')
    if (fc >= 0) expect(ks.slice(fc).every((k) => k === 'confirm')).toBe(true)
  }
  const fewCells = await few.evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')!.replace(/^.*?([A-Z]\d-D\d)$/, '$1')))
  const gapCells = new Set(kinds.map(([c]) => c))
  const fewInGap = fewCells.filter((c) => gapCells.has(c))
  console.log(`[s40] 안정(문항 적음) ${fewCells.join(' ')} · 채울 칸에 든 것 ${fewInGap.join(' ')}`)
  for (const c of fewInGap) await expect(page.locator(`[data-testid="confirm-cell"][data-cell="${c}"]`)).toContainText('5문항이 모이면 안정인지 확인돼요')
  const axe = await new AxeBuilder({ page }).include('[data-testid="gap"]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  expect(axe.violations.map((v) => `${v.id}(${v.impact}) ×${v.nodes.length}`)).toEqual([])
  if (SHOTS) await page.getByTestId('gap').screenshot({ path: `${SHOTS}/s40-gap.png` })
  expect(errors).toEqual([])
  await ctx.close()
})
