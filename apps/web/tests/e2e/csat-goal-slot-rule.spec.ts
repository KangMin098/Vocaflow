// apps/web/tests/e2e/csat-goal-slot-rule.spec.ts
//
// **학습지도 v5 — 교재와 칸을 잇는 규칙 B(S37 · v5-canon-1.12).** 기준 셋(고1 · 고2 · 고3 · 수능)마다 새 합성 계정으로:
//   목표 · 응답지 → 계획 줄의 「자료」 에 붙는 교재와 붙는 꼴(data-fit) · 말을 본다 → 이웃 교재가 있으면 하나 넣고 저장 → 저장 뒤에도 보인다.
//   · 지금 은행에 열린 교재로 무엇이 어느 칸에 붙는지 기록한다(첨부 `slot-rule-<기준>.json` · 화면 사진). 단언은 규칙 B 의 꼴만 — 열린 교재 목록은 바뀐다.
//   · 응답지: 고3 · 수능은 2024 수능 키에서 독해를 많이 틀리게 · 학력평가는 그 기준의 첫 회차에 모두 1번(채울 칸을 넓게 만든다).
// ⚠️ 엔진 스위치를 켠 서버에서만 돈다:
//      CSAT_MAP_ENGINE=v5 NEXT_DIST_DIR=.next-b3106 npx next dev -p 3106
//      CSAT_GOAL_E2E=v5 PLAYWRIGHT_BASE_URL=http://localhost:3106 npx playwright test tests/e2e/csat-goal-slot-rule.spec.ts
// ⚠️ 개발 DB 에 실제로 쓴다(합성 계정의 응답지 · 목표 · 계획). 분석 이벤트는 가로챈다.

import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

import { freshAccount } from './utils/fresh-account'

const MODE = process.env.CSAT_GOAL_E2E
const BASE = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3000'
const SHOTS = process.env.SLOT_RULE_SHOTS
const KEY2024 = '514323434251511231154125423324225434434125533'
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000 + 9 * 3_600_000).toISOString().slice(0, 10)
const inMonths = (n: number) => new Date(Date.now() + n * 30 * 86_400_000).toISOString().slice(0, 10)
const FITS = ['exact', 'easier', 'harder', 'mixed']

async function afterReload(page: Page, click: () => Promise<void>) {
  await Promise.all([page.waitForEvent('load', { timeout: 180_000 }), click()])
  await page.getByTestId('goal-reach').waitFor({ timeout: 180_000 })
}
/** 계획 줄마다 붙은 교재와 꼴 · 교재가 없는 줄의 말 */
const planMaterials = (page: Page) => page.locator('[data-testid="plan-line"]').evaluateAll((rows) => rows.map((r) => ({
  cell: r.getAttribute('data-cell'),
  offers: [...r.querySelectorAll('[data-testid="bank-offer"]')].map((o) => ({ product: o.getAttribute('data-product'), fit: o.getAttribute('data-fit'), next: o.getAttribute('data-next'), says: o.querySelector('[data-testid="bank-fit-says"]')?.textContent ?? '' })),
  more: !!r.querySelector('[data-testid^="bank-more-"]'),
  none: r.querySelector('[data-testid^="plan-no-offer-"]')?.textContent ?? null,
})))

test.describe.configure({ mode: 'serial' })
test.setTimeout(600_000)

const CASES = [
  { basis: 'kice3', grade: '1', exam: '2024', sheet: [...KEY2024].map((d, i) => (i >= 17 && i % 2 === 0 ? String((Number(d) % 5) + 1) : d)).join('') },
  { basis: 'g1', grade: '2', exam: null, sheet: '1'.repeat(45) },
  { basis: 'g2', grade: '3', exam: null, sheet: '1'.repeat(45) },
] as const

for (const c of CASES) {
  test(`규칙 B — ${c.basis} 기준: 계획 줄의 교재와 붙는 꼴 · 이웃 교재 넣기`, async ({ browser }, info) => {
    test.skip(MODE !== 'v5', 'CSAT_GOAL_E2E=v5 로 스위치를 켠 서버에서만 돈다(기본 실행에서는 건너뜀 — 통과가 아니다)')
    const acc = await freshAccount(browser, `goal-slot-${c.basis}`)
    console.log(`[csat-goal-slot-rule] ${c.basis} ${acc.email}`)
    const ctx = await browser.newContext({ storageState: acc.storageState, viewport: { width: 1440, height: 900 }, baseURL: BASE, locale: 'ko-KR', timezoneId: 'Asia/Seoul' })
    await ctx.route('**/api/analytics/event', (route) => route.fulfill({ json: { ok: true } }))
    const page = await ctx.newPage()
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(`pageerror ${String(e).slice(0, 200)}`))
    page.on('response', (r) => { if (r.status() >= 500) errors.push(`${r.status()} ${new URL(r.url()).pathname}`) })
    await page.goto('/csat/goal', { waitUntil: 'load', timeout: 180_000 })
    await page.getByTestId('goal-reach').waitFor({ timeout: 180_000 })

    await page.getByTestId(`basis-${c.basis}`).check()
    await afterReload(page, () => page.getByTestId('basis-save').click())
    await page.getByTestId('goal-grade').selectOption(c.grade)
    await page.getByTestId('goal-date').fill(inMonths(5))
    await page.getByTestId('goal-hours').fill('8')
    await afterReload(page, () => page.getByTestId('goal-save').click())
    await page.getByTestId('open-sheet').click()
    const exam = page.getByTestId('sheet-exam')
    if (c.exam) await exam.selectOption(c.exam)
    // 학력평가는 그 학년 묶음(optgroup)의 첫 회차 — 목록은 기준으로 거르지 않는다
    else await exam.selectOption(await exam.locator(`optgroup[label="${c.basis === 'g1' ? '고1' : '고2'} 학력평가"] option`).first().getAttribute('value') ?? '')
    await page.getByTestId('sheet-date').fill(daysAgo(5))
    await page.getByTestId('sheet-finished-yes').check()
    await page.getByTestId('sheet-bulk').fill(c.sheet)
    await page.getByTestId('sheet-bulk-fill').click()
    await afterReload(page, () => page.getByTestId('sheet-save').click())

    await expect(page.getByTestId('plan')).toBeVisible()
    const rows = await planMaterials(page)
    await info.attach(`slot-rule-${c.basis}.json`, { body: JSON.stringify(rows, null, 1), contentType: 'application/json' })
    console.log(`[csat-goal-slot-rule] ${c.basis} ${JSON.stringify(rows.map((r) => [r.cell, r.offers.map((o) => o.fit).join('+') || (r.none ? 'none' : '-')]))}`)
    if (SHOTS) await page.getByTestId('plan').screenshot({ path: `${SHOTS}/slot-rule-${c.basis}-plan.png` })

    // 규칙 B 의 꼴 — 한 줄에 셋까지 · 정확과 이웃이 섞이지 않음(다 푼 뒤의 「다음」 은 이 새 계정에 없다) · 교재가 없으면 「아직 없어요」 · 「준비 중」 없음
    for (const r of rows) {
      expect(r.offers.length, r.cell!).toBeLessThanOrEqual(3)
      for (const o of r.offers) expect(FITS, r.cell!).toContain(o.fit)
      const exactTier = r.offers.filter((o) => o.fit === 'exact' || (o.fit === 'mixed' && !o.says.startsWith('이 칸에 맞춘 교재는 아직 없어요')))
      if (exactTier.length) expect(r.offers.every((o) => o.fit === 'exact' || o.fit === 'mixed'), `${r.cell} 정확 교재가 있으면 이웃은 안 보인다`).toBe(true)
      for (const o of r.offers.filter((x) => x.fit === 'easier' || x.fit === 'harder')) expect(o.says).toMatch(/^이 칸에 맞춘 교재는 아직 없어요\. 이것은 같은 과제의 한 단계 (쉬운|어려운) 유형/)
      if (!r.offers.length && r.none) { expect(r.none).toMatch(/교재(가|는) 아직 없어요/); expect(r.none).not.toContain('준비 중') }
    }
    await expect(page.getByTestId('plan')).not.toContainText('교재는 준비 중')
    const axe = await new AxeBuilder({ page }).include('[data-testid="plan"]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
    expect(axe.violations.map((v) => `${v.id}(${v.impact}) ×${v.nodes.length}`)).toEqual([])

    // 이웃 교재가 보이는 줄이 있으면 하나 넣고 저장 → 다시 열어도 그 줄에 놓여 있다(서버가 규칙 B 로 다시 확인)
    const neighbour = rows.find((r) => r.offers.some((o) => o.fit !== 'exact'))
    if (neighbour) {
      const add = page.getByTestId(`plan-product-add-${neighbour.cell}`).first()
      await add.focus(); await page.keyboard.press('Enter')
      await page.getByTestId('plan-save').click()
      await expect(page.getByTestId('goal-notice')).toContainText('계획을 저장했어요')
      await page.reload({ waitUntil: 'load' })
      await page.getByTestId('goal-reach').waitFor({ timeout: 180_000 })
      await expect(page.getByTestId(`plan-material-${neighbour.cell}`)).toHaveAttribute('data-material', 'bank_product')
      if (SHOTS) await page.getByTestId(`plan-material-${neighbour.cell}`).screenshot({ path: `${SHOTS}/slot-rule-${c.basis}-picked.png` })
    }
    expect(errors).toEqual([])
    await ctx.close()
  })
}
