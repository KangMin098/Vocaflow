// apps/web/tests/e2e/csat-goal-kice3-only.spec.ts
//
// **학습지도 v5 — 「고3 · 수능 기준만」 스위치를 켠 화면(S41).** 학평 화면 권리를 정하기 전에 켤 수 있는 안. 새 합성 계정 하나로 한 번:
//   기준 고르기가 없이 바로 고3 · 수능 기준 · 「지금은 고3 · 수능 기준만 열려 있어요」 · 기준 바꾸기 없음
//   응답지 회차 목록에 고1 · 고2 학력평가가 없다(고3 학력평가는 있다) · 서버도 고1 기준 고르기를 받지 않는다(400)
//   고3 학력평가 응답지를 넣으면 「분석할 문항」 에 학력평가 문항 화면 링크가 없고 「학력평가 문항 화면은 아직 열지 않았어요」
//   응답지 한 장 → 채울 칸 위에 「응답지 한 장으로는 대부분 확인할 칸이에요」
// 실행: CSAT_MAP_ENGINE=v5 CSAT_GOAL_KICE3_ONLY=1 서버(3106) · S41_E2E=1 CSAT_GOAL_E2E=v5 PLAYWRIGHT_BASE_URL=http://localhost:3106
// 환경 변수가 없으면 건너뛴다 — 건너뜀은 통과가 아니다. ⚠️ 개발 DB 에 실제로 쓴다(합성 계정의 응답지 · 목표). 분석 이벤트는 가로챈다.
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

import { freshAccount } from './utils/fresh-account'

const BASE = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3000'
const SHOTS = process.env.S41_SHOTS
const DAY = 86_400_000
const ymd = (d: Date) => new Date(d.getTime() + 9 * 3_600_000).toISOString().slice(0, 10)
/** 2026학년도 7월 고3 학력평가 정답(개발 DB csat_dx_answer_key 조회 · 2026-11-18) */
const KEY_H2607G3 = '222514455411211341315334433553324445224215355'
const sheetOf = (key: string, wrong: number[]) => [...key].map((d, i) => (wrong.includes(i + 1) ? String((Number(d) % 5) + 1) : d)).join('')

async function afterReload(page: Page, click: () => Promise<void>) {
  await Promise.all([page.waitForEvent('load', { timeout: 180_000 }), click()])
  await page.getByTestId('goal-reach').waitFor({ timeout: 180_000 })
}

test.setTimeout(600_000)

test('고3 · 수능 기준만 — 기준 고르기 · 학평 문항 링크가 숨는다', async ({ browser }) => {
  test.skip(process.env.S41_E2E !== '1' || process.env.CSAT_GOAL_E2E !== 'v5', 'S41_E2E=1 · CSAT_GOAL_E2E=v5 로 CSAT_GOAL_KICE3_ONLY=1 서버에서만 돈다(건너뜀은 통과가 아니다)')
  const acc = await freshAccount(browser, 'goal-kice3-only')
  console.log(`[s41] ${acc.email}`)
  const ctx = await browser.newContext({ storageState: acc.storageState as never, viewport: { width: 1440, height: 900 }, baseURL: BASE, locale: 'ko-KR', timezoneId: 'Asia/Seoul' })
  await ctx.route('**/api/analytics/event', (route) => route.fulfill({ json: { ok: true } }))
  const page = await ctx.newPage()
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(`pageerror ${String(e).slice(0, 200)}`))
  page.on('response', (r) => { if (r.status() >= 500) errors.push(`${r.status()} ${new URL(r.url()).pathname}`) })
  await page.goto('/csat/goal', { waitUntil: 'load', timeout: 180_000 })
  await page.getByTestId('goal-reach').waitFor({ timeout: 180_000 })

  // 기준 — 고르기 없이 고3 · 수능 · 바꾸기 없음
  await expect(page.getByTestId('basis-picker')).toHaveCount(0)
  await expect(page.getByTestId('basis-bar')).toHaveAttribute('data-basis', 'kice3')
  await expect(page.getByTestId('basis-kice3-only')).toContainText('지금은 고3 · 수능 기준만 열려 있어요')
  await expect(page.getByTestId('basis-change')).toHaveCount(0)
  // 서버도 고1 기준을 받지 않는다
  const res = await page.request.post('/api/csat/goal-reach', { data: { action: 'basis', clientKey: crypto.randomUUID(), basis: 'g1' } })
  expect(res.status()).toBe(400)
  expect(JSON.stringify(await res.json())).toContain('지금은 고3 · 수능 기준만 열려 있어요')

  await page.getByTestId('goal-grade').selectOption('2')
  await page.getByTestId('goal-date').fill(ymd(new Date(Date.now() + 150 * DAY)))
  await page.getByTestId('goal-hours').fill('6')
  await afterReload(page, () => page.getByTestId('goal-save').click())

  // 회차 목록 — 고1 · 고2 학력평가가 없고 고3 학력평가는 있다
  await page.getByTestId('open-sheet').click()
  const ids = await page.getByTestId('sheet-exam').locator('option').evaluateAll((os) => os.map((o) => (o as HTMLOptionElement).value).filter(Boolean))
  console.log(`[s41] 회차 ${ids.length}개 · 고3 학평 ${ids.filter((x) => /^H\d{4}G3$/.test(x)).length} · 고1 · 고2 학평 ${ids.filter((x) => /^H\d{4}G[12]$/.test(x)).length}`)
  expect(ids.filter((x) => /^H\d{4}G[12]$/.test(x))).toEqual([])
  expect(ids).toContain('H2607G3')
  await page.getByTestId('sheet-exam').selectOption('H2607G3')
  await page.getByTestId('sheet-date').fill(ymd(new Date(Date.now() - DAY)))
  await page.getByTestId('sheet-finished-yes').check()
  await page.getByTestId('sheet-bulk').fill(sheetOf(KEY_H2607G3, [18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30]))
  await page.getByTestId('sheet-bulk-fill').click()
  await afterReload(page, () => page.getByTestId('sheet-save').click())

  // 분석할 문항 — 학력평가 문항 화면 링크가 없다
  const analyze = page.getByTestId('analyze')
  await expect(analyze).toBeVisible()
  await expect(analyze.locator('a[href^="/csat/item/"]')).toHaveCount(0)
  const reasons = await analyze.getByTestId('analyze-item-none').evaluateAll((els) => els.map((e) => e.getAttribute('data-reason')))
  console.log(`[s41] 분석할 문항 ${reasons.length}개 · ${[...new Set(reasons)].join(' ')}`)
  expect(reasons.length).toBeGreaterThan(0)
  expect(reasons.every((r) => r === 'hak_closed')).toBe(true)
  await expect(analyze.getByTestId('analyze-item-none').first()).toContainText('학력평가 문항 화면은 아직 열지 않았어요')

  // 첫 응답지 안내
  await expect(page.getByTestId('gap-first-sheet')).toContainText('응답지 한 장으로는 대부분 확인할 칸이에요 — 두세 장을 넣으면 약한 칸이 가려져요.')
  const axe = await new AxeBuilder({ page }).include('[data-testid="basis-bar"]').include('[data-testid="analyze"]').include('[data-testid="gap"]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  expect(axe.violations.map((v) => `${v.id}(${v.impact}) ×${v.nodes.length}`)).toEqual([])
  if (SHOTS) { await page.getByTestId('basis-bar').screenshot({ path: `${SHOTS}/s41-basis.png` }); await analyze.screenshot({ path: `${SHOTS}/s41-analyze.png` }) }
  expect(errors).toEqual([])
  await ctx.close()
})
