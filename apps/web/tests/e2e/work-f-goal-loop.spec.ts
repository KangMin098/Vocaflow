// apps/web/tests/e2e/work-f-goal-loop.spec.ts
//
// **작업 F · B-2 — 학습지도(`/csat/goal`) 한 바퀴.** 새 합성 계정으로:
//   기준 고르기 → 목표 → 응답지 → 채울 칸 → 계획(교재 넣기) → 「이번 주에 할 것」 → 교재 꼭지 완료 → 2주 점검 → 두 번째 응답지 → 달라진 지도.
//   고1 기준 1개 · 고3 · 수능 기준 1개. 좁은 너비(390px) · 키보드만(Tab · 화살표 · Space · Enter) 한 바퀴.
//   빈 상태 · 오류 상태 · 교재 은행에 맞는 교재가 없는 칸에서 화면이 무엇을 말하는지.
//
// 2주 점검은 서버 시계를 옮겨야 보인다 — **두 단계로 돈다**(같은 합성 계정을 이어 쓴다. 로그인 상태는 저장소 밖 `WORKF_STATE_DIR`):
//   1단계(p1): 서버 시계를 실제보다 15일 앞(과거)에 둔다 — 기준 · 목표 · 응답지 · 계획 · 이번 주 · 꼭지 완료
//     CSAT_MAP_ENGINE=v5 CSAT_JUDGE_FIRST_HAKPYEONG=1 CSAT_GOAL_TEST_NOW=<실제−15일> NEXT_DIST_DIR=.next-workf npx next dev -p 3150
//     WORKF_PHASE=p1 PLAYWRIGHT_BASE_URL=http://localhost:3150 npx playwright test tests/e2e/work-f-goal-loop.spec.ts
//   2단계(p2): 서버를 실제 시각으로 다시 띄운다 — 2주 점검 · 두 번째 응답지 · 달라진 지도
//     CSAT_MAP_ENGINE=v5 CSAT_JUDGE_FIRST_HAKPYEONG=1 NEXT_DIST_DIR=.next-workf npx next dev -p 3150
//     WORKF_PHASE=p2 PLAYWRIGHT_BASE_URL=http://localhost:3150 npx playwright test tests/e2e/work-f-goal-loop.spec.ts
//   WORKF_PHASE 가 없으면 전부 건너뛴다 — 건너뜀은 통과가 아니다.
// 엔진 스위치 · 학평 스위치는 **개발 서버 환경 변수로만** 켠다(코드 기본값 · DB 공개 상태는 바꾸지 않는다).
// ⚠️ 개발 DB 에 실제로 쓴다(합성 계정의 응답지 · 목표 · 계획 · 교재 꼭지 진행). 분석 이벤트는 가로챈다.
// 단계마다 결과를 `[work-f] PASS|FAIL · …` 한 줄로 남긴다(WORKF_RESULT_LOG 에도). 화면이 아무 말도 하지 않는 곳은 실패로 남기고
// 요청서 번호(E2E-B-n · D:/workspace/projects/_workspace-materials/work-f-data/requests/e2e.md)를 주석에 단다.

import crypto from 'node:crypto'

import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test'

import { freshAccount } from './utils/fresh-account'
import {
  BASE, KEYS, afterReload, arrowSelect, overflowCulprits, axeViolations, check, daysAgo, focusedTestId, inMonths, loadLoopState, muteAnalytics, overflowX,
  realNow, record, saveLoopState, sheetOf, tabTo, typeDate, watchErrors, type LoopState,
} from './work-f-helpers'

const PHASE = process.env.WORKF_PHASE
type Basis = 'g1' | 'g2' | 'kice3'
interface Cfg {
  basis: Basis
  label: string
  grade: number
  first: { exam: string; wrong: number[] }
  second: { exam: string; wrong: number[] }
}
// 첫 응답지 — 중심 의미(주제 · 요지)와 빈칸 · 순서 문항을 틀려 교재가 있는 칸과 없는 칸이 함께 채울 칸이 되게 한다
const CFG: Record<Basis, Cfg> = {
  kice3: { basis: 'kice3', label: '고3 · 수능', grade: 1, first: { exam: '2024', wrong: [20, 22, 23, 24, 31, 32, 36, 37] }, second: { exam: '2025', wrong: [29, 30, 39] } },
  g1: { basis: 'g1', label: '고1 학력평가', grade: 2, first: { exam: 'H2603G1', wrong: [20, 21, 22, 23, 24, 31, 32, 36, 37, 38] }, second: { exam: 'H2609G1', wrong: [29, 30, 39] } },
  // 고2 — 고1 걷기 그대로(같은 목표 등급 · 같은 틀린 번호). 두 번째 응답지는 정답을 가진 H2509G2(H2609G2 정답은 e2e 에 없다)
  g2: { basis: 'g2', label: '고2 학력평가', grade: 2, first: { exam: 'H2603G2', wrong: [20, 21, 22, 23, 24, 31, 32, 36, 37, 38] }, second: { exam: 'H2509G2', wrong: [29, 30, 39] } },
}

test.describe.configure({ mode: 'default' }) // 한 테스트의 실패(소프트 확인 포함)가 다른 테스트를 건너뛰게 하지 않는다 — 워커는 하나라 차례로 돈다
test.setTimeout(900_000)

async function openGoal(browser: Browser, storage: LoopState['storage'], viewport = { width: 1440, height: 900 }): Promise<{ ctx: BrowserContext; page: Page; errors: string[]; events: string[] }> {
  const ctx = await browser.newContext({ storageState: storage, viewport, baseURL: BASE, locale: 'ko-KR', timezoneId: 'Asia/Seoul' })
  const events = await muteAnalytics(ctx)
  const page = await ctx.newPage()
  const errors = watchErrors(page)
  await page.goto('/csat/goal', { waitUntil: 'load', timeout: 180_000 })
  await page.getByTestId('goal-reach').waitFor({ timeout: 180_000 })
  return { ctx, page, errors, events }
}
/** 서버가 쓰는 계산 시각(view.asOf) — 1단계는 실제보다 열흘 넘게 앞이어야 한다 */
async function serverAsOf(ctx: BrowserContext): Promise<string | null> {
  const res = await ctx.request.get('/api/csat/goal-reach')
  if (res.status() !== 200) return null
  return ((await res.json()) as { view?: { asOf?: string } }).view?.asOf ?? null
}
const mapStates = (page: Page) => page.locator('[data-testid="cell-map"] td[data-state]').evaluateAll((els) => els.map((e) => `${e.getAttribute('data-testid')}:${e.getAttribute('data-state')}:${e.getAttribute('data-n')}`))

async function sheetBulk(page: Page, exam: string, takenAt: string, answers: string) {
  await page.getByTestId('open-sheet').click()
  await page.getByTestId('sheet-exam').selectOption(exam)
  await page.getByTestId('sheet-date').fill(takenAt)
  await page.getByTestId('sheet-finished-yes').check()
  await page.getByTestId('sheet-bulk').fill(answers)
  await page.getByTestId('sheet-bulk-fill').click()
  await expect(page.getByTestId('sheet-progress')).toHaveText('45문항 중 45문항에 답을 넣었어요.')
}

// ───────────────────────────── 1단계 — 서버 시계 15일 전 ─────────────────────────────
test.describe('B-2 1단계(서버 시계를 15일 앞에 둔 서버)', () => {
  test.skip(PHASE !== 'p1', 'WORKF_PHASE=p1 로 시계를 옮긴 서버에서만 돈다(건너뜀은 통과가 아니다)')

  for (const basis of ['kice3', 'g1', 'g2'] as const) {
    const cfg = CFG[basis]
    const L = `B-2 ${cfg.label}`
    test(`${L} — 기준 → 목표 → 응답지 → 채울 칸 → 계획(교재) → 이번 주에 할 것 → 꼭지 완료`, async ({ browser }) => {
      const acc = await freshAccount(browser, `wf-goal-${basis}`)
      console.log(`[work-f] ${L} 합성 계정 ${acc.email}`)
      const { ctx, page, errors, events } = await openGoal(browser, acc.storageState)
      const state: LoopState = { email: acc.email, storage: acc.storageState, basis, bankCell: null, noBankCell: null, productId: null, lessonDone: false, savedAt: realNow().toISOString() }

      // 1 기준 고르기 — 처음 화면은 기준부터(학년을 묻지 않는다)
      await check(L, '1 기준 고르기 화면', async () => {
        await expect(page.getByTestId('basis-picker')).toBeVisible()
        await expect(page.getByTestId('goal-form')).toHaveCount(0)
        expect(await axeViolations(page, '[data-testid="goal-reach"]')).toEqual([])
      })
      await page.getByTestId(`basis-${basis}`).check()
      await afterReload(page, () => page.getByTestId('basis-save').click())
      await check(L, '1 기준 저장', async () => { await expect(page.getByTestId('basis-bar')).toHaveAttribute('data-basis', basis) })
      // 서버 시계 확인 — 1단계는 실제보다 열흘 넘게 앞(과거)이어야 2단계에서 2주 점검이 선다
      const asOf = await serverAsOf(ctx)
      expect(asOf, '서버 시계를 읽지 못했다(엔진 스위치가 켜졌는가)').not.toBeNull()
      expect(realNow().getTime() - Date.parse(asOf!), `서버 시계 ${asOf} — CSAT_GOAL_TEST_NOW 를 실제−15일로 띄웠는가`).toBeGreaterThan(10 * 86_400_000)

      // 2 목표 — 빈 상태의 말
      await check(L, '2 목표 전 빈 상태가 다음 할 일을 말한다', async () => { await expect(page.getByTestId('stage-need-goal')).toContainText('목표 등급') })
      await page.getByTestId('goal-grade').selectOption(String(cfg.grade))
      await page.getByTestId('goal-date').fill(inMonths(5))
      await page.getByTestId('goal-hours').fill('6')
      await afterReload(page, () => page.getByTestId('goal-save').click())
      await check(L, '2 목표 저장', async () => { await expect(page.getByTestId('stage-need-record')).toBeVisible() })
      await check(L, '2 응답지 전 빈 상태가 무엇을 넣을지 말한다', async () => {
        await expect(page.getByTestId('stage-need-record')).toContainText('응답지')
        if (basis !== 'kice3') expect(await page.getByTestId('starter-exam').count()).toBeGreaterThan(0)
      })

      // 3 응답지 — 서버 시계(실제−15일)보다 닷새 앞에 본 시험
      await sheetBulk(page, cfg.first.exam, daysAgo(20), sheetOf(KEYS[cfg.first.exam], cfg.first.wrong))
      await check(L, '3 응답지 입력 화면 접근성(axe)', async () => { expect(await axeViolations(page, '[data-testid="records"]')).toEqual([]) })
      await afterReload(page, () => page.getByTestId('sheet-save').click())
      await check(L, '3 응답지 저장', async () => { await expect(page.getByTestId('record-row')).toHaveCount(1) })

      // 4 채울 칸
      await check(L, '4 지도 · 채울 칸', async () => {
        await expect(page.getByTestId('cell-map')).toBeVisible()
        expect(await page.getByTestId('gap-cell').count()).toBeGreaterThan(0)
        expect(await axeViolations(page, '[data-testid="goal-reach"]')).toEqual([])
      })
      await check(L, '4 「분석할 문항」 이 기출분석으로 이어진다(교재가 아니다)', async () => {
        const links = page.getByTestId('analyze-item').locator('a')
        expect(await links.count()).toBeGreaterThan(0)
        for (const href of await links.evaluateAll((as) => as.map((a) => a.getAttribute('href') ?? ''))) expect(href).toMatch(/^\/csat\/item\/[^?]+\?dx=/)
      })

      // 5 계획 — 교재가 있는 칸 하나 · 교재가 없는 칸이 하는 말
      await expect(page.getByTestId('plan')).toBeVisible()
      const lines = page.getByTestId('plan-line')
      const cells = await lines.evaluateAll((els) => els.map((e) => e.getAttribute('data-cell') ?? ''))
      for (const c of cells) {
        const offers = await page.getByTestId(`plan-material-${c}`).getByTestId('bank-offer').count().catch(() => 0)
        if (offers > 0 && !state.bankCell) state.bankCell = c
        if (offers === 0 && !state.noBankCell) state.noBankCell = c
      }
      console.log(`[work-f] ${L} 계획 줄 ${cells.join(' ')} · 교재 있는 칸 ${state.bankCell} · 없는 칸 ${state.noBankCell}`)
      await check(L, '5 교재 은행에 맞는 교재가 없는 칸이 그 사실을 말한다', async () => {
        expect(state.noBankCell, '교재가 없는 계획 줄이 없다(이 응답지로는 확인 못 함)').not.toBeNull()
        // 계획 줄의 교재 자리는 `plan-no-offer-<칸>` 에 noOfferSays 의 말(「…교재… 앱 밖에서 …」)을 둔다(옛 「앱 밖에서(교재는 준비 중)」 문구는 없어졌다)
        const says = page.getByTestId(`plan-no-offer-${state.noBankCell}`)
        await expect(says).toContainText('교재')
        await expect(says).toContainText('앱 밖에서')
      })
      const okBank = await check(L, '5 채울 칸에 맞는 열린 교재가 계획 줄에 나온다', async () => { expect(state.bankCell, `계획 줄 ${cells.join(' ')} 어디에도 교재가 없다`).not.toBeNull() })
      if (okBank) {
        const cell = state.bankCell!
        // E2E-B-1: 같은 칸인데 채울 칸 목록의 「교재」 는 「준비 중」, 계획 줄에는 교재가 있다 — 두 곳의 말이 어긋난다
        await check(L, '5 채울 칸의 「교재」 와 계획 줄의 교재가 같은 말을 한다(E2E-B-1)', async () => {
          const gt = page.locator(`[data-testid="gap-cell"][data-cell="${cell}"] [data-testid="guidance-textbook"]`)
          if ((await gt.count()) > 0) await expect(gt).not.toHaveText('준비 중')
        })
        const material = page.getByTestId(`plan-material-${cell}`)
        state.productId = await material.getByTestId('bank-offer').first().getAttribute('data-product')
        await check(L, '5 교재 줄의 한계 표기(추정 · AI 검수)', async () => {
          // 한계 표기는 교재마다 `bank-fit-says`(fitSays — 맞춤 · 이웃 · 띠 말 + AI 검수)에 있다(옛 `bank-note` 자리는 없어졌다)
          await expect(material.getByTestId('bank-fit-says').first()).toContainText('AI 검수만 거쳤어요')
        })
        await material.getByTestId(`plan-product-add-${cell}`).first().click()
        await page.getByTestId(`plan-lessons-${cell}`).selectOption('2')
        for (const box of await page.locator('input[data-testid^="plan-include-"]').all()) {
          if ((await box.getAttribute('data-testid')) !== `plan-include-${cell}` && (await box.isChecked())) await box.uncheck()
        }
      }
      await page.getByTestId('plan-save').click()
      await check(L, '5 계획 저장', async () => { await expect(page.getByTestId('goal-notice')).toContainText('계획을 저장했어요', { timeout: 60_000 }) })
      await page.reload({ waitUntil: 'load' })
      await page.getByTestId('goal-reach').waitFor({ timeout: 180_000 })

      // 6 이번 주에 할 것
      const week = page.getByTestId('week-tasks')
      const okWeek = await check(L, '6 「이번 주에 할 것」 에 교재의 다음 꼭지', async () => {
        await expect(week).toBeVisible()
        await expect(week.locator(`[data-kind="bank"][data-cell="${state.bankCell}"]`)).toContainText('이번 주 2꼭지 중 0꼭지 마침')
        expect(await week.getByTestId('week-lesson-open').count()).toBeGreaterThan(0)
        expect(await axeViolations(page, '[data-testid="plan"]')).toEqual([])
      })

      // 7 교재 꼭지 완료
      if (okWeek) {
        await Promise.all([page.waitForURL(/\/csat\/goal\/lesson\//, { timeout: 180_000 }), week.getByTestId('week-lesson-open').first().click()])
        await check(L, '7 꼭지 화면이 열린다', async () => { await page.getByTestId('bank-lesson').waitFor({ timeout: 180_000 }) })
        await check(L, '7 꼭지 두 문항 풀기 → 마침', async () => {
          for (let i = 0; i < 2; i++) {
            await page.getByRole('radio').first().click()
            await page.getByRole('button', { name: '제출' }).click()
            await expect(page.getByText(/정확해요|아쉬워요/).first()).toBeVisible({ timeout: 60_000 })
            if (i === 0) expect(await axeViolations(page, '[data-testid="bank-lesson"]')).toEqual([])
            await page.getByRole('button', { name: i === 0 ? '다음' : '마치기' }).click()
          }
          await expect(page.getByTestId('bank-lesson-finished')).toBeVisible({ timeout: 60_000 })
          state.lessonDone = true
        })
        // 마친 화면에서 학습지도로 돌아가는 길
        await check(L, '7 마친 화면에 학습지도로 돌아가는 길이 있다', async () => {
          await expect(page.locator('a[href="/csat/goal"], a[href^="/csat/goal?"], a[href^="/csat/goal#"]').first()).toBeVisible()
        })
        await page.goto('/csat/goal', { waitUntil: 'load', timeout: 180_000 })
        await page.getByTestId('goal-reach').waitFor({ timeout: 180_000 })
        await check(L, '7 돌아오면 교재 전체 진행이 1꼭지 오른다', async () => {
          await expect(page.getByTestId('week-tasks').locator('[data-kind="bank"]')).toContainText(/중 1꼭지\)/)
        })
        // 꼭지 마친 시각은 DB 의 실제 시각이고 「이번 주」 는 서버 시계(15일 전)의 주다 — 여기 숫자가 0 이면 시계를 옮긴 탓일 수 있다(결함으로 세지 않고 기록만)
        const weekLine = (await page.getByTestId('week-tasks').locator('[data-kind="bank"]').textContent().catch(() => '')) ?? ''
        record(L, '7 (참고) 이번 주 꼭지 수 — 서버 시계를 옮긴 상태', true, weekLine.replace(/\s+/g, ' ').trim().slice(0, 120))
      }
      for (const name of ['csat_goal_basis_chosen', 'csat_goal_sheet_saved', 'csat_goal_plan_saved']) await check(L, `분석 이벤트 ${name}`, async () => { expect(events.some((e) => e.includes(`"${name}"`))).toBe(true) })
      await check(L, '콘솔 · 서버 오류 없음', async () => { expect(errors).toEqual([]) })
      saveLoopState(`goal-${basis}`, state)
      await ctx.close()
    })
  }

  test('B-2 좁은 너비(390px) · 키보드만 — 기준 → 목표 → 응답지 → 계획 저장', async ({ browser }) => {
    const L = 'B-2 390px·키보드'
    const acc = await freshAccount(browser, 'wf-goal-kbd')
    console.log(`[work-f] ${L} 합성 계정 ${acc.email}`)
    const { ctx, page, errors } = await openGoal(browser, acc.storageState, { width: 390, height: 844 })
    const narrow = async (where: string) => check(L, `${where} — 가로 넘침 없음 · axe`, async () => {
      expect(await overflowX(page), `가로 넘침(px) — ${(await overflowCulprits(page)).join(' ')}`).toBeLessThanOrEqual(0)
      expect(await axeViolations(page, '[data-testid="goal-reach"]')).toEqual([])
    })
    await narrow('기준 고르기')
    // 기준 — 라디오 묶음에 Tab 으로 들어가 화살표로 고르고, 「이 기준으로 보기」 에서 Enter
    await check(L, '기준을 키보드로 고른다', async () => {
      await page.locator('body').click({ position: { x: 1, y: 1 } })
      await tabTo(page, ['basis-g1', 'basis-g2', 'basis-kice3'])
      for (let i = 0; i < 4 && !(await page.getByTestId('basis-g1').isChecked()); i++) await page.keyboard.press('ArrowDown')
      await expect(page.getByTestId('basis-g1')).toBeChecked()
      await tabTo(page, 'basis-save')
      await afterReload(page, () => page.keyboard.press('Enter'))
      await expect(page.getByTestId('basis-bar')).toHaveAttribute('data-basis', 'g1')
    })
    await narrow('목표')
    await check(L, '목표를 키보드로 정한다(선택 상자 · 날짜 · 숫자)', async () => {
      await tabTo(page, 'goal-grade')
      await arrowSelect(page, 'goal-grade', '3')
      await tabTo(page, 'goal-date')
      expect(await typeDate(page, 'goal-date', inMonths(5)), '날짜 칸에 키보드로 날짜가 들어가지 않는다').toBe(true)
      await tabTo(page, 'goal-hours')
      await page.keyboard.type('5')
      await tabTo(page, 'goal-save')
      await afterReload(page, () => page.keyboard.press('Enter'))
      await expect(page.getByTestId('stage-need-record')).toBeVisible()
    })
    await narrow('응답지 전')
    await check(L, '응답지를 키보드로 넣는다(45문항 숫자)', async () => {
      await tabTo(page, 'open-sheet')
      await page.keyboard.press('Enter')
      await tabTo(page, 'sheet-exam')
      await arrowSelect(page, 'sheet-exam', 'H2603G1')
      await tabTo(page, 'sheet-date')
      expect(await typeDate(page, 'sheet-date', daysAgo(20)), '본 날짜를 키보드로 넣지 못했다').toBe(true)
      const at = await tabTo(page, ['sheet-finished-yes', 'sheet-finished-no'])
      if (at === 'sheet-finished-no') await page.keyboard.press('ArrowUp')
      await page.keyboard.press('Space')
      await expect(page.getByTestId('sheet-finished-yes')).toBeChecked()
      await tabTo(page, 'sheet-1-1', 400)
      // 사람이 누르는 빠르기(키 사이 약 60ms) — 지연 없이 45번을 몰아 누르면 2026-11-17 한 번 두 키가 빠졌다(43/45 · 사람 속도에서는 재현 안 됨 · 기록만)
      for (const d of sheetOf(KEYS.H2603G1, [20, 21, 22, 23, 24, 31, 32])) { await page.keyboard.press(d, { delay: 30 }); await page.waitForTimeout(30) }
      await expect(page.getByTestId('sheet-progress')).toHaveText('45문항 중 45문항에 답을 넣었어요.')
    })
    await narrow('응답지 입력')
    await check(L, '응답지 저장(Enter) → 지도', async () => {
      await tabTo(page, 'sheet-save', 400)
      await afterReload(page, () => page.keyboard.press('Enter'))
      await expect(page.getByTestId('cell-map')).toBeVisible()
    })
    // E2E-B-2: 지도 표(cell-map)와 계획 표(plan)가 좁은 너비에서 화면 밖으로 나간다
    await narrow('지도 · 채울 칸 · 계획(E2E-B-2)')
    await check(L, '계획 저장(Enter)', async () => {
      await tabTo(page, 'plan-save', 600)
      expect(await focusedTestId(page)).toBe('plan-save')
      await page.keyboard.press('Enter')
      await expect(page.getByTestId('goal-notice')).toContainText('계획을 저장했어요', { timeout: 60_000 })
    })
    await check(L, '콘솔 · 서버 오류 없음', async () => { expect(errors).toEqual([]) })
    await ctx.close()
  })

  test('B-2 빈 상태 · 오류 상태에서 화면이 하는 말', async ({ browser }) => {
    const L = 'B-2 빈·오류 상태'
    const acc = await freshAccount(browser, 'wf-goal-err')
    console.log(`[work-f] ${L} 합성 계정 ${acc.email}`)
    const { ctx, page } = await openGoal(browser, acc.storageState)
    // 저장 실패(서버 500 · 본문 없음) — 학습자에게 무슨 일인지 말하는가
    await page.route('**/api/csat/goal-reach', (route) => (route.request().method() === 'POST' ? route.fulfill({ status: 500, body: 'Internal Server Error' }) : route.continue()))
    await page.getByTestId('basis-kice3').check()
    await page.getByTestId('basis-save').click()
    await check(L, '기준 저장 실패를 말한다(서버 500)', async () => {
      await expect(page.getByTestId('goal-error')).toBeVisible({ timeout: 30_000 })
      await expect(page.getByTestId('goal-error')).toContainText('저장하지 못했어요')
      await expect(page.getByTestId('goal-error')).not.toContainText(/Internal|undefined|Error/)
    })
    await page.unroute('**/api/csat/goal-reach')
    await page.getByTestId('basis-kice3').check()
    await afterReload(page, () => page.getByTestId('basis-save').click())
    await page.getByTestId('goal-grade').selectOption('2')
    await page.getByTestId('goal-date').fill(inMonths(5))
    await page.getByTestId('goal-hours').fill('5')
    await afterReload(page, () => page.getByTestId('goal-save').click())
    await check(L, '응답지 없는 고3 · 수능 기준 — 무엇을 넣을지 · 점수만 넣으면 지도가 비는 까닭을 말한다', async () => {
      await expect(page.getByTestId('stage-need-record')).toContainText('점수만 넣으면 지도에는 아무것도 놓이지 않고')
    })
    // 내일 날짜의 응답지 — 무엇이 틀렸는지 말하는가(E2E-B-3)
    await page.getByTestId('open-sheet').click()
    await page.getByTestId('sheet-exam').selectOption('2025')
    await page.getByTestId('sheet-date').fill(daysAgo(-1))
    await page.getByTestId('sheet-finished-yes').check()
    await page.getByTestId('sheet-bulk').fill(KEYS['2025'])
    await page.getByTestId('sheet-bulk-fill').click()
    await page.getByTestId('sheet-save').click()
    await check(L, '내일 날짜의 응답지 — 날짜가 틀렸다고 말한다(E2E-B-3)', async () => { // S53: 응답지 저장 실패는 저장 단추 옆(sheet-error)에서 말한다
      const err = page.getByTestId('sheet-error')
      await expect(err).toBeVisible({ timeout: 30_000 })
      await expect(err).toContainText(/날짜|미래|오늘/)
    })
    record(L, '(참고) 내일 날짜에 화면이 한 말', true, ((await page.getByTestId('sheet-error').textContent().catch(() => '')) ?? '').trim().slice(0, 160))
    await check(L, '내일 날짜의 응답지는 저장되지 않는다', async () => {
      await page.reload({ waitUntil: 'load' })
      await page.getByTestId('goal-reach').waitFor({ timeout: 180_000 })
      await expect(page.getByTestId('record-row')).toHaveCount(0)
    })
    // 읽기 실패 — 화면 자체를 다시 열 때 서버가 실패하면
    const api = await browser.newContext({ storageState: acc.storageState, baseURL: BASE })
    await check(L, '잘못된 동작 요청은 학습자 문장으로 거절한다(API)', async () => {
      const res = await api.request.post('/api/csat/goal-reach', { data: { action: 'no_such_action', clientKey: crypto.randomUUID() } })
      expect(res.status()).toBe(400)
      const body = (await res.json()) as { error?: string }
      expect(typeof body.error).toBe('string')
      expect(body.error).not.toMatch(/undefined|TypeError|stack/)
    })
    await api.close()
    await ctx.close()
  })
})

// ───────────────────────────── 2단계 — 실제 시각 ─────────────────────────────
test.describe('B-2 2단계(실제 시각의 서버)', () => {
  test.skip(PHASE !== 'p2', 'WORKF_PHASE=p2 로 실제 시각 서버에서만 돈다(건너뜀은 통과가 아니다)')

  for (const basis of ['kice3', 'g1', 'g2'] as const) {
    const cfg = CFG[basis]
    const L = `B-2 ${cfg.label}`
    test(`${L} — 2주 점검 → 두 번째 응답지 → 달라진 지도`, async ({ browser }) => {
      const state = loadLoopState(`goal-${basis}`)
      expect(state, '1단계(p1) 기록이 없다 — 1단계를 먼저 돌린다').not.toBeNull()
      console.log(`[work-f] ${L} 이어 쓰는 합성 계정 ${state!.email}`)
      const { ctx, page, errors } = await openGoal(browser, state!.storage)
      const asOf = await serverAsOf(ctx)
      expect(Math.abs(realNow().getTime() - Date.parse(asOf ?? '1970-01-01')), `서버 시계 ${asOf} — 2단계는 CSAT_GOAL_TEST_NOW 없이 띄운다`).toBeLessThan(86_400_000)

      // 8 두 주 뒤 — 교재 줄의 2주가 끝나 점검을 기다리면 「이번 주에 할 것」 자리가 그 까닭과 교재 진행을 말한다(E2E-B-4 · 2026-11-17 고침).
      //   점검을 기다리지 않으면(줄이 열려 있으면) 「이번 주에 할 것」 에 교재 진행이 그대로 보인다
      await check(L, '8 두 주 뒤에도 교재 진행이 보인다(E2E-B-4)', async () => {
        expect(state!.lessonDone, '1단계에서 꼭지를 마치지 못했다').toBe(true)
        const paused = page.getByTestId('week-paused')
        const pausedShown = await paused.isVisible().catch(() => false)
        const cpBank = page.locator(`[data-testid="checkpoint"][data-cell="${state!.bankCell}"] [data-testid="checkpoint-bank"]`)
        // 어느 쪽이 실제로 화면에 나왔는지 남긴다(2라운드 — 리드 요청)
        record(L, '8 (기록) 화면에 나온 것', true, `week-paused ${pausedShown ? '보임' : '없음'} · checkpoint-bank ${(await cpBank.isVisible().catch(() => false)) ? '보임' : '없음'} · week-tasks ${(await page.getByTestId('week-tasks').isVisible().catch(() => false)) ? '보임' : '없음'} — ${((await paused.textContent().catch(() => '')) ?? '').replace(/\s+/g, ' ').trim().slice(0, 160)}`)
        if (pausedShown) {
          await expect(paused.locator(`[data-cell="${state!.bankCell}"]`)).toContainText('2주가 지나 이 칸을 점검할 때예요')
          await expect(paused).toContainText(/중 1꼭지 마침/)
          await expect(cpBank).toContainText(/중 1꼭지 마침/)
        } else {
          await expect(page.getByTestId('week-tasks').locator('[data-kind="bank"]')).toContainText(/중 1꼭지\)/)
        }
      })

      // 9 2주 점검
      const okCheck = await check(L, '9 2주 점검이 선다', async () => {
        await expect(page.getByTestId('checkpoints')).toBeVisible()
        expect(await page.getByTestId('checkpoint').count()).toBeGreaterThan(0)
      })
      if (okCheck) {
        await check(L, '9 점검 문장이 그 칸의 사실을 말한다', async () => {
          const cp = page.getByTestId('checkpoint').first()
          await expect(cp.getByTestId('checkpoint-message')).not.toHaveText('')
          const outcome = await cp.getAttribute('data-outcome')
          console.log(`[work-f] ${L} 점검 칸 ${await cp.getAttribute('data-cell')} · ${outcome} · ${(await cp.getByTestId('checkpoint-message').textContent())?.slice(0, 120)}`)
          if (outcome !== 'filled') expect(await cp.getByTestId('proposals').locator('button').count()).toBeGreaterThan(0)
          expect(await axeViolations(page, '[data-testid="checkpoints"]')).toEqual([])
        })
      }
      // 계획 진행 상자 — 제목 이름(순조 · 주의 · 손볼 때)과 바꿔 말한 까닭(data-says)을 남긴다(f-sim S-2 · 2라운드)
      const outlook = page.getByTestId('outlook')
      if (await outlook.isVisible().catch(() => false)) record(L, '9 (기록) 계획 진행', true, `data-level ${await outlook.getAttribute('data-level')} · data-says ${await outlook.getAttribute('data-says') ?? '없음'} — ${((await outlook.textContent()) ?? '').replace(/\s+/g, ' ').slice(0, 160)}`)
      await check(L, '9 계획 진행 제목은 용어표의 이름(순조 · 주의 · 손볼 때)', async () => {
        if (await outlook.isVisible().catch(() => false)) await expect(outlook.locator('h3')).toHaveText(/^계획 진행 — (순조|주의|손볼 때)$/)
      })
      const before = await mapStates(page)

      // 10 두 번째 응답지
      await sheetBulk(page, cfg.second.exam, daysAgo(2), sheetOf(KEYS[cfg.second.exam], cfg.second.wrong))
      await afterReload(page, () => page.getByTestId('sheet-save').click())
      await check(L, '10 두 번째 응답지 저장', async () => { await expect(page.getByTestId('record-row')).toHaveCount(2) })

      // 11 달라진 지도
      await check(L, '11 지도가 달라진다', async () => { expect(await mapStates(page)).not.toEqual(before) })
      await check(L, '11 「달라진 것」 이 칸마다 전후를 말한다', async () => {
        const ch = page.getByTestId('changes')
        await expect(ch).toBeVisible()
        expect(await ch.locator('li').count()).toBeGreaterThan(0)
        await expect(ch.locator('li').first()).toContainText('→')
      })
      await check(L, '11 점검이 새 응답지를 반영한다', async () => {
        const cp = page.getByTestId('checkpoint').first()
        await expect(cp).toBeVisible()
        await expect(cp).not.toHaveAttribute('data-outcome', 'pending')
      })
      const proposal = page.getByTestId('proposals').first().locator('button').first()
      if (await proposal.isVisible().catch(() => false)) {
        await proposal.click()
        await check(L, '11 점검 뒤 고르기 → 계획 고침', async () => { await expect(page.getByTestId('goal-notice')).toContainText('고른 대로 계획을 고쳤어요', { timeout: 60_000 }) })
      } else if (await page.locator('[data-testid^="ack-"]').first().isVisible().catch(() => false)) {
        await page.locator('[data-testid^="ack-"]').first().click()
        await check(L, '11 점검 확인', async () => { await expect(page.getByTestId('goal-notice')).toContainText('고른 대로 계획을 고쳤어요', { timeout: 60_000 }) })
      }
      await check(L, '11 달라진 지도 접근성(axe)', async () => { expect(await axeViolations(page, '[data-testid="goal-reach"]')).toEqual([]) })
      await check(L, '콘솔 · 서버 오류 없음', async () => { expect(errors).toEqual([]) })
      await ctx.close()
    })
  }
})

// ───────────── 새 안내 두 상황(f-sim S-3 · S-8 · 2라운드) — 한 바퀴에는 없는 상황이라 짧게 따로 ─────────────
test.describe('B-2 새 안내(실제 시각의 서버)', () => {
  test.skip(PHASE !== 'p2', 'WORKF_PHASE=p2 로 실제 시각 서버에서만 돈다(건너뜀은 통과가 아니다)')
  const daysAhead = (n: number) => new Date(realNow().getTime() + n * 86_400_000 + 9 * 3_600_000).toISOString().slice(0, 10)
  /** 준비는 API 로 — 기준 · 목표(고3 · 수능) · 응답지 한 장 */
  async function prepare(browser: Browser, short: string, goal: { grade: number; date: string; weeklyMinutes: number }, wrong: number[]) {
    const acc = await freshAccount(browser, short)
    console.log(`[work-f] 새 안내 합성 계정 ${acc.email}`)
    const api = await browser.newContext({ storageState: acc.storageState, baseURL: BASE })
    api.setDefaultTimeout(180_000)
    expect((await api.request.post('/api/csat/goal-reach', { data: { action: 'basis', clientKey: crypto.randomUUID(), basis: 'kice3' }, timeout: 180_000 })).status()).toBe(200)
    const g = await api.request.put('/api/csat/diagnosis/map/goal', { data: { target: [90, 80, 70, 60, 50, 40][goal.grade - 1], grade: goal.grade, exam: 'suneung', date: goal.date, budget: { weeklyMinutes: goal.weeklyMinutes }, expectedGoalVersion: null, clientKey: crypto.randomUUID() }, timeout: 180_000 })
    expect(g.status(), await g.text()).toBe(200)
    const choices = Object.fromEntries([...sheetOf(KEYS['2024'], wrong)].map((d, i) => [i + 1, Number(d)]))
    const saved = await api.request.post('/api/csat/diagnosis/sessions', { data: { examId: '2024', mode: 'live', takenAt: daysAgo(5), clientKey: crypto.randomUUID(), choices, flags: {} }, timeout: 180_000 })
    expect(saved.status(), await saved.text()).toBe(200)
    await api.close()
    return openGoal(browser, acc.storageState)
  }

  test('S-8 — 실제 점수가 이미 목표 등급보다 높으면 그 사실을 말한다', async ({ browser }) => {
    const L = 'B-2 새 안내 S-8'
    // 거의 다 맞힌 응답지(1등급) · 목표 4등급
    const { ctx, page, errors } = await prepare(browser, 'wf-goal-above', { grade: 4, date: inMonths(5), weeklyMinutes: 300 }, [31])
    await check(L, '목표 줄 아래 「이미 높아요」', async () => {
      await expect(page.getByTestId('above-target')).toContainText('목표(4등급)보다 이미 높아요')
      record(L, '(기록) 화면의 말', true, ((await page.getByTestId('above-target').textContent()) ?? '').trim())
    })
    await check(L, 'axe', async () => { expect(await axeViolations(page, '[data-testid="current"]')).toEqual([]) })
    await check(L, '콘솔 · 서버 오류 없음', async () => { expect(errors).toEqual([]) })
    await ctx.close()
  })

  test('S-3 — 목표일까지 2주 미만이면 「주간 시간 늘리기」 를 빼고 그 까닭을 말한다', async ({ browser }) => {
    const L = 'B-2 새 안내 S-3'
    // 목표일 엿새 뒤 · 주 1시간 · 많이 틀린 응답지 → 배분이 모자라고(coverage < 1) 남은 주가 한 칸 주기(2주)보다 짧다
    const { ctx, page, errors } = await prepare(browser, 'wf-goal-short', { grade: 1, date: daysAhead(6), weeklyMinutes: 60 }, [20, 21, 22, 23, 24, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42])
    await check(L, '배분 부족 상자에 「2주가 들어가지 않아요」', async () => {
      await expect(page.getByTestId('shortfall')).toBeVisible()
      await expect(page.getByTestId('shortfall-period')).toContainText('한 칸 주기(2주)가 들어가지 않아요')
      record(L, '(기록) 배분 부족 상자', true, ((await page.getByTestId('shortfall').textContent()) ?? '').replace(/\s+/g, ' ').slice(0, 200))
    })
    await check(L, '계획 진행에서 「주간 시간 늘리기」 를 권하지 않는다', async () => {
      const outlook = page.getByTestId('outlook')
      if (await outlook.isVisible().catch(() => false)) {
        await expect(outlook).not.toContainText('주간 시간 늘리기')
        await expect(outlook.locator('h3')).toHaveText(/^계획 진행 — (순조|주의|손볼 때)$/)
        record(L, '(기록) 계획 진행', true, ((await outlook.textContent()) ?? '').replace(/\s+/g, ' ').slice(0, 200))
      }
    })
    await check(L, 'axe', async () => { expect(await axeViolations(page, '[data-testid="goal-reach"]')).toEqual([]) })
    await check(L, '콘솔 · 서버 오류 없음', async () => { expect(errors).toEqual([]) })
    await ctx.close()
  })
})
