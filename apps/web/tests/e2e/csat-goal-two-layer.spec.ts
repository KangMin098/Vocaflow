// apps/web/tests/e2e/csat-goal-two-layer.spec.ts
//
// **학습지도 v5 — 2주 점검 두 층 + 누적 창 · 교재 이어짐(S39 · v5-canon-1.13).** 새 합성 계정 하나로 서버 시계를 세 번 옮겨 돈다:
//   p1(서버 시계 = 실제 − 29일): 기준 · 목표 · 응답지 1(2024 수능) · 계획(R3-D2 에 교재 · 주 1꼭지)
//   p2(서버 시계 = p1 + 15일): 2주 점검 — 실행 점검(계획한 2주) · 응답지 점검 「모으는 중」(이번 주기 응답지 없음) → 「같은 방법으로 이어 가기」
//                              → 다음 주기 계획 줄에도 같은 교재(주 1꼭지)가 놓여 있다(교재 이어짐 고침)
//   p3(서버 시계 = 실제): 응답지 2 · 3 을 넣는다 → 응답지 점검이 채워짐 / 아직 안정 아님으로 나온다(셋째 응답지 뒤 판정)
// 로그인 상태는 단계 사이에 `S39_STATE_DIR` 에 둔다(저장소 밖). 서버마다 시계는 개발 환경 변수로만 옮긴다:
//   CSAT_MAP_ENGINE=v5 CSAT_GOAL_TEST_NOW=<시각> NEXT_DIST_DIR=.next-b3106 npx next dev -p 3106
//   S39_PHASE=p1 S39_SERVER_NOW=<같은 시각> CSAT_GOAL_E2E=v5 PLAYWRIGHT_BASE_URL=http://localhost:3106 npx playwright test tests/e2e/csat-goal-two-layer.spec.ts
// S39_PHASE 가 없으면 건너뛴다 — 건너뜀은 통과가 아니다. ⚠️ 개발 DB 에 실제로 쓴다(합성 계정의 응답지 · 목표 · 계획 · 점검). 분석 이벤트는 가로챈다.
import fs from 'node:fs'
import path from 'node:path'

import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

import { freshAccount } from './utils/fresh-account'

const PHASE = process.env.S39_PHASE
const BASE = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3000'
const STATE = path.join(process.env.S39_STATE_DIR || 'test-results', 's39-two-layer.json')
const SHOTS = process.env.S39_SHOTS
const NOW = new Date(process.env.S39_SERVER_NOW || Date.now())
const DAY = 86_400_000
const ymd = (d: Date) => new Date(d.getTime() + 9 * 3_600_000).toISOString().slice(0, 10)
const before = (days: number) => ymd(new Date(NOW.getTime() - days * DAY))
const KEY2024 = '514323434251511231154125423324225434434125533'
const KEY2025 = '215314345231152241353125443324122545344125234'
const KEYM2706 = '213531145341522543132122334424122145433515554'
const sheetOf = (key: string, wrong: number[]) => [...key].map((d, i) => (wrong.includes(i + 1) ? String((Number(d) % 5) + 1) : d)).join('')
const CELL = 'R3-D2'

async function afterReload(page: Page, click: () => Promise<void>) {
  await Promise.all([page.waitForEvent('load', { timeout: 180_000 }), click()])
  await page.getByTestId('goal-reach').waitFor({ timeout: 180_000 })
}
async function axe(page: Page, scope: string) {
  const r = await new AxeBuilder({ page }).include(scope).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  return r.violations.map((v) => `${v.id}(${v.impact}) ×${v.nodes.length}`)
}
async function putSheet(page: Page, exam: string, day: string, answers: string) {
  await page.getByTestId('open-sheet').click()
  await page.getByTestId('sheet-exam').selectOption(exam)
  await page.getByTestId('sheet-date').fill(day)
  await page.getByTestId('sheet-finished-yes').check()
  await page.getByTestId('sheet-bulk').fill(answers)
  await page.getByTestId('sheet-bulk-fill').click()
  await afterReload(page, () => page.getByTestId('sheet-save').click())
}

test.describe.configure({ mode: 'serial' })
test.setTimeout(600_000)

test(`두 층 점검 · 교재 이어짐 — ${PHASE ?? '단계 없음'}`, async ({ browser }) => {
  test.skip(!PHASE || process.env.CSAT_GOAL_E2E !== 'v5', 'S39_PHASE · CSAT_GOAL_E2E=v5 로 시계를 옮긴 서버에서만 돈다(건너뜀은 통과가 아니다)')
  const saved = PHASE === 'p1' ? null : (JSON.parse(fs.readFileSync(STATE, 'utf8')) as { email: string; storage: unknown })
  const acc = saved ? { email: saved.email, storageState: saved.storage } : await freshAccount(browser, 'goal-two-layer')
  console.log(`[s39] ${PHASE} ${acc.email} · 서버 시계 ${NOW.toISOString()}`)
  const ctx = await browser.newContext({ storageState: acc.storageState as never, viewport: { width: 1440, height: 900 }, baseURL: BASE, locale: 'ko-KR', timezoneId: 'Asia/Seoul' })
  await ctx.route('**/api/analytics/event', (route) => route.fulfill({ json: { ok: true } }))
  const page = await ctx.newPage()
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(`pageerror ${String(e).slice(0, 200)}`))
  page.on('response', (r) => { if (r.status() >= 500) errors.push(`${r.status()} ${new URL(r.url()).pathname}`) })
  await page.goto('/csat/goal', { waitUntil: 'load', timeout: 180_000 })
  await page.getByTestId('goal-reach').waitFor({ timeout: 180_000 })

  if (PHASE === 'p1') {
    await page.getByTestId('basis-kice3').check()
    await afterReload(page, () => page.getByTestId('basis-save').click())
    await page.getByTestId('goal-grade').selectOption('1')
    await page.getByTestId('goal-date').fill(ymd(new Date(NOW.getTime() + 150 * DAY)))
    await page.getByTestId('goal-hours').fill('6')
    await afterReload(page, () => page.getByTestId('goal-save').click())
    await putSheet(page, '2024', before(1), sheetOf(KEY2024, [20, 24]))
    const material = page.getByTestId(`plan-material-${CELL}`)
    await expect(material.getByTestId('bank-offer').first()).toBeVisible()
    await page.getByTestId(`plan-product-add-${CELL}`).first().click()
    await page.getByTestId(`plan-lessons-${CELL}`).selectOption('1')
    for (const box of await page.locator('input[data-testid^="plan-include-"]').all()) {
      if ((await box.getAttribute('data-testid')) !== `plan-include-${CELL}` && (await box.isChecked())) await box.uncheck()
    }
    await page.getByTestId('plan-save').click()
    await expect(page.getByTestId('goal-notice')).toContainText('계획을 저장했어요')
    fs.mkdirSync(path.dirname(STATE), { recursive: true })
    fs.writeFileSync(STATE, JSON.stringify({ email: acc.email, storage: await ctx.storageState() }))
  }

  if (PHASE === 'p2') {
    const cp = page.locator(`[data-testid="checkpoint"][data-cell="${CELL}"]`)
    await expect(cp).toBeVisible()
    await expect(cp).toHaveAttribute('data-outcome', 'collecting')
    await expect(cp.getByTestId('checkpoint-execution')).toHaveAttribute('data-weeks', '2')
    await expect(cp.getByTestId('checkpoint-message')).toContainText('응답지 점검 — 모으는 중')
    await expect(cp.getByTestId('checkpoint-message')).toContainText('이번 주기에 넣은 응답지가 아직 없어요')
    await expect(page.getByTestId('checkpoints')).not.toContainText('자료 부족')
    expect(await axe(page, '[data-testid="checkpoints"]')).toEqual([])
    if (SHOTS) await page.getByTestId('checkpoints').screenshot({ path: `${SHOTS}/s39-p2-collecting.png` })
    await afterReload(page, () => cp.getByTestId(`propose-${CELL}-keep_basic-basic`).click()).catch(async () => { await page.reload(); await page.getByTestId('goal-reach').waitFor() })
    // 교재 이어짐 — 다음 주기 계획 줄에도 같은 교재 · 주 1꼭지
    const material = page.getByTestId(`plan-material-${CELL}`)
    await expect(material).toHaveAttribute('data-material', 'bank_product')
    await expect(page.getByTestId(`plan-lessons-${CELL}`)).toHaveValue('1')
    if (SHOTS) await page.getByTestId('plan').screenshot({ path: `${SHOTS}/s39-p2-plan-continues.png` })
  }

  if (PHASE === 'p3') {
    await putSheet(page, '2025', before(10), sheetOf(KEY2025, []))
    await putSheet(page, 'M2706', before(3), sheetOf(KEYM2706, []))
    const cp = page.locator(`[data-testid="checkpoint"][data-cell="${CELL}"]`)
    await expect(cp).toBeVisible()
    const outcome = await cp.getAttribute('data-outcome')
    console.log(`[s39] p3 응답지 점검 ${outcome} · ${(await cp.getByTestId('checkpoint-message').textContent())?.replace(/\s+/g, ' ').slice(0, 160)}`)
    expect(['filled', 'not_filled']).toContain(outcome)
    await expect(cp.getByTestId('checkpoint-message')).toContainText('최근 응답지 3회')
    expect(await axe(page, '[data-testid="checkpoints"]')).toEqual([])
    if (SHOTS) await page.getByTestId('checkpoints').screenshot({ path: `${SHOTS}/s39-p3-judged.png` })
  }
  expect(errors).toEqual([])
  await ctx.close()
})
