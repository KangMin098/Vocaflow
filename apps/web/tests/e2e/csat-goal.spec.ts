// apps/web/tests/e2e/csat-goal.spec.ts
//
// **학습지도 v5 「목표까지」(`/csat/goal`) — 스위치를 켜기 전 점검(S13).** 새 합성 계정으로 실제 저장까지 간다.
//   ① 고3 · 수능 기준 — 기준 고르기 → 목표 → 응답지(키보드 숫자 입력) → 채울 칸 → 계획 저장 → 응답지 하나 더(한꺼번에 넣기) → 계획 고치기
//   ② 고1 학력평가 기준 — 기준 고르기부터 계획 저장까지 · 한계 표기 다섯
//   ③ 짧은 확인 — 어휘 · 읽기 속도 제출, 건너뛰기 · 계획의 방법 고르기(키보드)
//   ⑤ 짧은 확인의 기준별 값 — 고1 · 고2 기준 계정에서 그 기준의 지문에 견줘 말한다(S14)
//   중복 저장 방지(① 같은 회차 · 같은 날짜는 새로 만들지 않는다 / ② 다른 날짜는 따로 들어간다) · 답을 넣지 않은 문항 확인 · 다섯 문항씩 다시 보기(S14)
//   ④ 스위치가 꺼졌을 때 — API 는 404 · 화면은 `/csat` 으로 돌려보낸다 · 기존 `/csat` 은 그대로 열린다
// 접근성: 각 장면에서 axe(WCAG 2 A · AA)를 돌리고, 응답지 45문항 · 짧은 확인 · 계획 고르기를 키보드로 한다.
//
// ⚠️ 이 스펙은 **엔진 스위치를 아는 서버**에서만 돈다. 기본 실행(3000 · 스위치 꺼짐)에서는 전부 건너뛴다 — 건너뜀은 통과가 아니다.
//      켠 서버:  CSAT_MAP_ENGINE=v5 NEXT_DIST_DIR=.next-b3106 npx next dev -p 3106
//                CSAT_GOAL_E2E=v5  PLAYWRIGHT_BASE_URL=http://localhost:3106 npx playwright test tests/e2e/csat-goal.spec.ts
//      끈 서버:  NEXT_DIST_DIR=.next-b3106 npx next dev -p 3106
//                CSAT_GOAL_E2E=off PLAYWRIGHT_BASE_URL=http://localhost:3106 npx playwright test tests/e2e/csat-goal.spec.ts
// ⚠️ 개발 DB 에 **실제로 쓴다**(csat_dx_session · csat_dx_response · csat_goal_* · csat_map_goal_version — 합성 계정). 분석 이벤트만 가로챈다.
//    서버 시계를 옮기지 않는다(CSAT_GOAL_TEST_NOW 없이) — 2주 점검은 시계를 옮겨야 해서 이 스펙에 없다(엔진 테스트 flow.test.ts 가 본다).
//    응답지의 「본 날짜」 는 오늘에서 며칠 앞으로 잡는다 — 미래 날짜는 서버가 받지 않는다.

import crypto from 'node:crypto'

import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test'

import { freshAccount } from './utils/fresh-account'

const MODE = process.env.CSAT_GOAL_E2E
const BASE = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3000'
// 공개된 정답(1~45번) — 응답지를 「거의 다 맞고 몇 문항 틀린」 모양으로 만들려고 쓴다
const KEY: Record<string, string> = {
  '2024': '514323434251511231154125423324225434434125533',
  '2025': '215314345231152241353125443324122545344125234',
  H2603G1: '444513544221122432125535434523112143543135253',
  H2603G2: '132522145223114145152422433443155445243135233',
}
/** 정답에서 지정한 문항만 틀린 답으로 바꾼 45자리 */
const sheet = (examId: string, wrong: number[]) => [...KEY[examId]].map((d, i) => (wrong.includes(i + 1) ? String((Number(d) % 5) + 1) : d)).join('')
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000 + 9 * 3_600_000).toISOString().slice(0, 10)
const inMonths = (n: number) => { const d = new Date(Date.now() + n * 30 * 86_400_000); return d.toISOString().slice(0, 10) }

type Storage = Awaited<ReturnType<BrowserContext['storageState']>>
async function openGoal(browser: Browser, storage: Storage): Promise<{ ctx: BrowserContext; page: Page; errors: string[]; events: string[] }> {
  const ctx = await browser.newContext({ storageState: storage, viewport: { width: 1440, height: 900 }, baseURL: BASE, locale: 'ko-KR', timezoneId: 'Asia/Seoul' })
  const events: string[] = []
  await ctx.route('**/api/analytics/event', (route) => { events.push(route.request().postData() ?? ''); return route.fulfill({ json: { ok: true } }) })
  const page = await ctx.newPage()
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(`pageerror ${String(e).slice(0, 200)}`))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)) })
  page.on('response', (r) => { if (r.status() >= 500) errors.push(`${r.status()} ${new URL(r.url()).pathname}`) })
  await page.goto('/csat/goal', { waitUntil: 'load', timeout: 180_000 })
  await page.getByTestId('goal-reach').waitFor({ timeout: 180_000 })
  return { ctx, page, errors, events }
}
/** 보낸 이벤트 가운데 그 이름이 있는가 */
const sent = (events: string[], name: string) => events.some((e) => e.includes(`"${name}"`))
/** 저장 뒤 화면이 새로 열릴 때까지 */
async function afterReload(page: Page, click: () => Promise<void>) {
  await Promise.all([page.waitForEvent('load', { timeout: 180_000 }), click()])
  await page.getByTestId('goal-reach').waitFor({ timeout: 180_000 })
}
async function pickBasis(page: Page, basis: 'g1' | 'g2' | 'kice3') {
  await page.getByTestId(`basis-${basis}`).check()
  await afterReload(page, () => page.getByTestId('basis-save').click())
  await expect(page.getByTestId('basis-bar')).toHaveAttribute('data-basis', basis)
}
async function setGoal(page: Page, grade: number) {
  await page.getByTestId('goal-grade').selectOption(String(grade))
  await page.getByTestId('goal-date').fill(inMonths(5))
  await page.getByTestId('goal-hours').fill('5')
  await afterReload(page, () => page.getByTestId('goal-save').click())
}
async function sheetHead(page: Page, examId: string, takenAt: string) {
  await page.getByTestId('open-sheet').click()
  await page.getByTestId('sheet-exam').selectOption(examId)
  await page.getByTestId('sheet-date').fill(takenAt)
  await page.getByTestId('sheet-finished-yes').check()
}
/** 키보드로 누른다 — 쓸 수 있게 될 때까지 기다린 뒤 초점을 두고 키를 누른다(저장 중에는 단추가 잠겨 있다) */
async function key(page: Page, testId: string, k: 'Enter' | 'Space') {
  const el = page.getByTestId(testId)
  await expect(el).toBeEnabled({ timeout: 60_000 })
  await el.focus()
  await page.keyboard.press(k)
}
/** WCAG 2 A · AA 위반 — 화면 본문(`goal-reach`)만 본다(앱 셸은 다른 스펙이 본다) */
async function axe(page: Page, where: string) {
  const r = await new AxeBuilder({ page }).include('[data-testid="goal-reach"]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  const found = r.violations.map((v) => `${v.id}(${v.impact}) ×${v.nodes.length} — ${v.nodes[0]?.target.join(' ')}`)
  expect(found, `axe · ${where}`).toEqual([])
}

test.describe.configure({ mode: 'serial' })
test.setTimeout(600_000)

test.describe('스위치 켬(CSAT_MAP_ENGINE=v5)', () => {
  test.skip(MODE !== 'v5', 'CSAT_GOAL_E2E=v5 로 스위치를 켠 서버에서만 돈다(기본 실행에서는 건너뜀 — 통과가 아니다)')

  test('① 고3 · 수능 기준 — 목표 → 응답지(키보드) → 채울 칸 → 계획 저장 → 응답지 누적(한꺼번에 넣기) → 계획 고치기', async ({ browser }) => {
    const acc = await freshAccount(browser, 'goal-kice')
    console.log(`[csat-goal] ① ${acc.email}`)
    const { ctx, page, errors, events } = await openGoal(browser, acc.storageState)
    // 처음 — 기준부터 고른다. 학년을 묻지 않는다
    await expect(page.getByTestId('basis-picker')).toBeVisible()
    await expect(page.getByTestId('goal-form')).toHaveCount(0)
    await axe(page, '기준 고르기')
    await pickBasis(page, 'kice3')
    await expect(page.getByTestId('stage-need-goal')).toBeVisible()
    await setGoal(page, 2)
    await expect(page.getByTestId('stage-need-record')).toBeVisible()

    // 응답지 1 — 키보드 숫자만으로 45문항(한 문항에 한 번 누름 · 다음 문항으로 저절로 넘어간다)
    const firstDay = daysAgo(12)
    await sheetHead(page, '2024', firstDay)
    await axe(page, '응답지 입력')
    const first = sheet('2024', [31, 32, 33, 34])
    await page.getByTestId('sheet-1-1').focus()
    for (const d of first) await page.keyboard.press(d)
    await expect(page.getByTestId('sheet-progress')).toHaveText('45문항 중 45문항에 답을 넣었어요.')
    for (const no of [1, 18, 45]) await expect(page.getByTestId(`sheet-${no}-${first[no - 1]}`)).toHaveAttribute('aria-checked', 'true')
    // 한 문항에 탭 정지점은 하나 — 답 단추 다섯 가운데 하나만 tabindex 0
    expect(await page.locator('[data-sheet-row="18"] [tabindex="0"]').count()).toBe(1)
    // ↑ 로 돌아가 0 으로 지우고 다시 넣을 수 있다
    await page.getByTestId(`sheet-45-${first[44]}`).focus()
    await page.keyboard.press('ArrowUp'); await page.keyboard.press('0')
    await expect(page.getByTestId('sheet-progress')).toHaveText('45문항 중 44문항에 답을 넣었어요.')
    await page.keyboard.press(first[43])
    await expect(page.getByTestId('sheet-progress')).toHaveText('45문항 중 45문항에 답을 넣었어요.')
    await page.getByTestId('sheet-save').focus()
    await afterReload(page, () => page.keyboard.press('Enter'))
    await expect(page.getByTestId('record-row')).toHaveCount(1)
    await expect(page.getByTestId('cell-map')).toBeVisible()
    expect(await page.getByTestId('gap-cell').count()).toBeGreaterThan(0)
    await axe(page, '지도 · 채울 칸 · 계획')
    // 용어 풀이가 머리에 있다 · 네 상태를 모두 풀이한다
    await expect(page.getByTestId('term-cell')).toContainText('칸은 문제 유형 하나와 난도 한 단계가 만나는 자리예요')
    await expect(page.getByTestId('cell-map')).toContainText('비어 있음 = 절반 미만')

    // 중복 저장 방지 — 같은 회차 · 같은 날짜를 다시 넣으면 새로 만들지 않고 「이미 넣은 기록이에요 — 고칠까요?」
    await sheetHead(page, '2024', firstDay)
    await page.getByTestId('sheet-bulk').fill(first)
    await page.getByTestId('sheet-bulk-fill').click()
    // 다섯 문항씩 다시 보기 — 넣은 답 그대로
    await expect(page.getByTestId('sheet-review-group')).toHaveCount(9)
    await expect(page.getByTestId('sheet-review-group').first()).toContainText([...first.slice(0, 5)].join(' '))
    await page.getByTestId('sheet-save').click()
    await expect(page.getByTestId('sheet-same')).toBeVisible()
    await expect(page.getByTestId('sheet-same')).toContainText('이미 넣은 기록이에요 — 고칠까요?')
    await expect(page.getByTestId('sheet-same')).toHaveAttribute('data-differing', '0')
    await axe(page, '이미 넣은 기록 확인')
    await afterReload(page, () => page.getByTestId('sheet-same-fix').click())
    await expect(page.getByTestId('record-row')).toHaveCount(1)
    // 답이 다른 응답지도 같은 날짜면 새로 만들지 않는다 — 몇 문항이 다른지 말하고, 그만두면 그대로다
    await sheetHead(page, '2024', firstDay)
    await page.getByTestId('sheet-bulk').fill(sheet('2024', [20, 21]))
    await page.getByTestId('sheet-bulk-fill').click()
    await page.getByTestId('sheet-save').click()
    await expect(page.getByTestId('sheet-same')).toHaveAttribute('data-differing', '6')
    await page.getByTestId('sheet-same-cancel').click()
    await page.reload({ waitUntil: 'load' })
    await expect(page.getByTestId('record-row')).toHaveCount(1)

    // 계획 저장 — 그 뒤로는 학습자가 고치기 전에 바뀌지 않는다
    await page.getByTestId('plan-save').click()
    await expect(page.getByTestId('goal-notice')).toContainText('계획을 저장했어요')
    await page.reload({ waitUntil: 'load' })
    const weeks = await page.getByTestId('week').evaluateAll((els) => els.map((e) => `${e.getAttribute('data-week')}:${e.getAttribute('data-cells')}`))
    expect(weeks.length).toBeGreaterThan(0)

    // 응답지 2 — 한꺼번에 넣기. 다른 문항들을 틀려 채울 칸이 달라진다
    await sheetHead(page, '2025', daysAgo(3))
    await page.getByTestId('sheet-bulk').fill(sheet('2025', [20, 21, 22, 23, 24, 29, 30, 35, 36, 37, 38, 39, 40, 41, 42]).replace(/(.{5})/g, '$1 '))
    await page.getByTestId('sheet-bulk').press('Enter')
    await expect(page.getByTestId('sheet-bulk-note')).toContainText('1번부터 45문항을 채웠어요.')
    await expect(page.getByTestId('sheet-progress')).toHaveText('45문항 중 45문항에 답을 넣었어요.')
    await afterReload(page, () => page.getByTestId('sheet-save').click())
    await expect(page.getByTestId('record-row')).toHaveCount(2)
    // 계획 줄 · 주차는 그대로이고, 채울 칸이 바뀐 것을 알리기만 한다
    expect(await page.getByTestId('week').evaluateAll((els) => els.map((e) => `${e.getAttribute('data-week')}:${e.getAttribute('data-cells')}`))).toEqual(weeks)
    await expect(page.getByTestId('plan-change')).toBeVisible()
    await page.getByTestId('plan-rebuild').click()
    await expect(page.getByTestId('goal-notice')).toContainText('이번 주부터 계획을 고쳤어요')
    await expect(page.getByTestId('plan-change')).toHaveCount(0)
    // 분석 이벤트 — 이름만 본다(속성에 정오 · 점수 · 칸이 없다는 것은 단위 테스트가 고정)
    for (const name of ['csat_goal_basis_chosen', 'csat_goal_sheet_saved', 'csat_goal_plan_saved']) expect(sent(events, name), name).toBe(true)
    expect(errors, '콘솔 · 서버 오류').toEqual([])
    await ctx.close()
  })

  test('② 고1 학력평가 기준 — 기준 고르기부터 계획 저장까지 · 한계 표기 다섯', async ({ browser }) => {
    const acc = await freshAccount(browser, 'goal-g1')
    console.log(`[csat-goal] ② ${acc.email}`)
    const { ctx, page, errors } = await openGoal(browser, acc.storageState)
    await expect(page.getByTestId('basis-picker')).toContainText('중학생이거나 처음이라면 고1 기준부터')
    await pickBasis(page, 'g1')
    await expect(page.locator('[data-testid="basis-limits"] li')).toHaveCount(5)
    await expect(page.getByTestId('open-score')).toHaveCount(0)
    await setGoal(page, 3)
    // 응답지가 없는 학습자(선행 포함) — 그 기준의 회차 이름만 보여 준다(문항은 주지 않는다)
    expect(await page.getByTestId('starter-exam').count()).toBeGreaterThan(0)
    await sheetHead(page, 'H2603G1', daysAgo(20))
    await page.getByTestId('sheet-bulk').fill(sheet('H2603G1', [3, 8, 11, 21, 22, 23, 24, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42]))
    await page.getByTestId('sheet-bulk-fill').click()
    await afterReload(page, () => page.getByTestId('sheet-save').click())
    await expect(page.getByTestId('current')).toContainText('고1 학력평가 3등급')
    await expect(page.getByTestId('hak-listening-note')).toBeVisible()
    expect(await page.locator('[data-testid^="cell-L0-"]').count()).toBeGreaterThan(0)
    expect(await page.getByTestId('gap-cell').count()).toBeGreaterThan(0)
    await axe(page, '고1 기준 지도 · 채울 칸')
    await page.getByTestId('plan-save').click()
    await expect(page.getByTestId('goal-notice')).toContainText('계획을 저장했어요')
    // 같은 회차를 **다른 날** 다시 본 것은 따로 들어간다 · 답을 넣지 않은 문항이 있으면 저장 전에 한 번 더 묻는다
    await sheetHead(page, 'H2603G1', daysAgo(6))
    await page.getByTestId('sheet-bulk').fill(sheet('H2603G1', [31, 33]).slice(0, 43) + '00')
    await page.getByTestId('sheet-bulk-fill').click()
    await expect(page.getByTestId('sheet-progress')).toHaveText('45문항 중 43문항에 답을 넣었어요.')
    await page.getByTestId('sheet-save').click()
    await expect(page.getByTestId('sheet-blank')).toContainText('답을 넣지 않은 문항 2개 — 이대로 저장할까요?')
    await expect(page.getByTestId('sheet-blank')).toContainText('44 · 45번')
    await afterReload(page, () => page.getByTestId('sheet-blank-save').click())
    await expect(page.getByTestId('record-row')).toHaveCount(2)
    // 추천 회차는 그 기준의 시험만
    const api = await ctx.request.get('/api/csat/goal-reach')
    const view = ((await api.json()) as { view: { basis: string; recommend: { examId: string }[] } }).view
    expect(view.basis).toBe('g1')
    for (const r of view.recommend) expect(r.examId).toMatch(/G1$/)
    expect(errors, '콘솔 · 서버 오류').toEqual([])
    await ctx.close()
  })

  test('③ 짧은 확인 — 어휘 · 읽기 속도 제출 · 건너뛰기 · 계획의 방법 고르기(키보드)', async ({ browser }) => {
    const acc = await freshAccount(browser, 'goal-check')
    console.log(`[csat-goal] ③ ${acc.email}`)
    // 준비는 API 로(화면 입력은 ① 이 본다): 기준 → 목표 → 응답지
    const api = await browser.newContext({ storageState: acc.storageState, baseURL: BASE })
    expect((await api.request.post('/api/csat/goal-reach', { data: { action: 'basis', clientKey: crypto.randomUUID(), basis: 'kice3' } })).status()).toBe(200)
    expect((await api.request.put('/api/csat/diagnosis/map/goal', { data: { target: 80, grade: 2, exam: 'suneung', date: inMonths(5), budget: { weeklyMinutes: 300 }, expectedGoalVersion: null, clientKey: crypto.randomUUID() } })).status()).toBe(200)
    const answers = sheet('2024', [21, 22, 23, 24, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42])
    const saved = await api.request.post('/api/csat/diagnosis/sessions', { data: { examId: '2024', mode: 'live', takenAt: daysAgo(8), clientKey: crypto.randomUUID(), choices: Object.fromEntries([...answers].map((d, i) => [i + 1, Number(d)])), flags: {} } })
    expect(saved.status(), await saved.text()).toBe(200)
    await api.close()

    const { ctx, page, errors, events } = await openGoal(browser, acc.storageState)
    const offers = page.locator('[data-testid="short-check"]:not([data-cell^="L"])')
    // 짧은 확인을 권하는 칸은 응답지에 따라 하나일 수도 있다 — 한 칸에서 건너뛰기 → 다시 보기 → 어휘 → 읽기 속도를 차례로 한다
    expect(await offers.count()).toBeGreaterThanOrEqual(1)
    const c = (await offers.first().getAttribute('data-cell'))!
    const before = await page.locator('[data-testid^="cell-"][data-state]').evaluateAll((els) => els.map((e) => `${e.getAttribute('data-testid')}=${e.getAttribute('data-state')}:${e.getAttribute('data-n')}`))

    // 건너뛰기 — 계획은 그대로 세울 수 있다
    await page.getByTestId(`check-skip-${c}`).click()
    await expect(offers.first().getByTestId('check-skipped')).toBeVisible()
    await key(page, `check-reopen-${c}`, 'Enter')

    // 어휘 확인 — 키보드로: 낱말마다 고르고(Space) 제출(Enter)
    await key(page, `check-open-${c}`, 'Enter')
    await key(page, `check-tool-${c}-vocab_check`, 'Space')
    await key(page, `check-start-${c}`, 'Enter')
    await page.getByTestId('vocab-form').waitFor({ timeout: 120_000 })
    await axe(page, '어휘 확인')
    const items = await page.getByTestId('vocab-item').count()
    expect(items).toBeGreaterThan(0)
    for (let i = 1; i <= items; i++) { await key(page, `vocab-${i}-${i % 5 === 0 ? 0 : 1}`, 'Space') }
    await key(page, 'vocab-submit', 'Enter')
    await expect(page.getByTestId('vocab-check-result')).toBeVisible({ timeout: 120_000 })
    expect(await page.getByTestId('vocab-stratum').count()).toBeGreaterThan(0)
    await expect(page.getByTestId('vocab-stratum').first()).toContainText('평가원 독해 지문 낱말의')

    // 읽기 속도 확인 — 키보드로: 읽기 시작 → 다 읽었어요 → 진술 가리기 → 다음
    await key(page, `check-open-${c}`, 'Enter')
    await key(page, `check-tool-${c}-speed_check`, 'Space')
    await key(page, `check-start-${c}`, 'Enter')
    await page.getByTestId('speed-form').waitFor({ timeout: 120_000 })
    await axe(page, '읽기 속도 확인')
    for (let p = 0; p < 4 && (await page.getByTestId('speed-begin').count()) > 0; p++) {
      await key(page, 'speed-begin', 'Enter')
      await page.getByTestId('speed-passage').waitFor({ timeout: 30_000 })
      await page.waitForTimeout(3_000)
      await key(page, 'speed-read-done', 'Enter')
      const n = await page.getByTestId('speed-statement').count()
      for (let i = 1; i <= n; i++) { await key(page, `speed-${i}-yes`, 'Space') }
      await key(page, 'speed-next', 'Enter')
      await page.waitForTimeout(800)
    }
    await expect(page.getByTestId('speed-check-result')).toBeVisible({ timeout: 120_000 })
    await expect(page.getByTestId('speed-required')).toContainText('수능 독해 지문을 시간 안에 한 번 읽으려면')
    await axe(page, '짧은 확인 결과')
    for (const name of ['csat_goal_short_check_started', 'csat_goal_short_check_ended']) expect(sent(events, name), name).toBe(true)

    // 짧은 확인은 지도 · 채울 칸에 들어가지 않는다
    expect(await page.locator('[data-testid^="cell-"][data-state]').evaluateAll((els) => els.map((e) => `${e.getAttribute('data-testid')}=${e.getAttribute('data-state')}:${e.getAttribute('data-n')}`))).toEqual(before)

    // 계획 고르기 — 키보드로: 방법을 바꾸고(선택 상자) 한 줄을 빼고(Space) 저장(Enter)
    const line = page.getByTestId('plan-line').first()
    const cell = (await line.getAttribute('data-cell'))!
    const method = page.getByTestId(`plan-method-${cell}`)
    const options = await method.locator('option').evaluateAll((els) => els.map((e) => (e as HTMLOptionElement).value))
    await method.focus()
    if (options.length > 1) { await method.selectOption(options[1]); await expect(method).toHaveValue(options[1]) }
    const last = page.getByTestId('plan-line').last()
    const lastCell = (await last.getAttribute('data-cell'))!
    await key(page, `plan-include-${lastCell}`, 'Space')
    await expect(page.getByTestId(`plan-include-${lastCell}`)).not.toBeChecked()
    await key(page, 'plan-save', 'Enter')
    await expect(page.getByTestId('goal-notice')).toContainText('계획을 저장했어요')
    expect(errors, '콘솔 · 서버 오류').toEqual([])
    await ctx.close()
  })
})

test.describe('스위치 켬 — 짧은 확인의 기준별 값(S14)', () => {
  test.skip(MODE !== 'v5', 'CSAT_GOAL_E2E=v5 로 스위치를 켠 서버에서만 돈다(기본 실행에서는 건너뜀 — 통과가 아니다)')
  for (const [basis, examId, label] of [['g1', 'H2603G1', '고1 학력평가'], ['g2', 'H2603G2', '고2 학력평가']] as const) {
    test(`⑤ ${label} 기준 — 어휘 · 읽기 속도가 그 기준의 지문에 견줘 말한다`, async ({ browser }) => {
      const acc = await freshAccount(browser, `goal-${basis}v`)
      console.log(`[csat-goal] ⑤ ${basis} ${acc.email}`)
      const api = await browser.newContext({ storageState: acc.storageState, baseURL: BASE })
      const call = (data: Record<string, unknown>) => api.request.post('/api/csat/goal-reach', { data })
      expect((await call({ action: 'basis', clientKey: crypto.randomUUID(), basis })).status()).toBe(200)
      expect((await call({ action: 'basis_goal', clientKey: crypto.randomUUID(), basis, grade: 2, date: inMonths(5), weeklyMinutes: 300 })).status()).toBe(200)
      const answers = sheet(examId, [21, 22, 23, 24, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42])
      const takenAt = daysAgo(8), choices = Object.fromEntries([...answers].map((d, i) => [i + 1, Number(d)]))
      const saved = await api.request.post('/api/csat/diagnosis/sessions', { data: { examId, mode: 'live', takenAt, clientKey: crypto.randomUUID(), choices, flags: {} } })
      expect(saved.status(), await saved.text()).toBe(200)
      // 중복 확인 API — 같은 회차 · 같은 날짜는 찾고, 다른 날짜는 찾지 않는다
      const same = (await (await call({ action: 'sheet_precheck', examId, takenAt, choices })).json()) as { existing: { differing: number }[] }
      expect(same.existing.map((x) => x.differing)).toEqual([0])
      expect(((await (await call({ action: 'sheet_precheck', examId, takenAt: daysAgo(7), choices })).json()) as { existing: unknown[] }).existing).toEqual([])
      await api.close()

      const { ctx, page, errors } = await openGoal(browser, acc.storageState)
      await expect(page.getByTestId('basis-bar')).toHaveAttribute('data-basis', basis)
      const offers = page.locator('[data-testid="short-check"]:not([data-cell^="L"])')
      expect(await offers.count()).toBeGreaterThanOrEqual(1)
      const c = (await offers.first().getAttribute('data-cell'))!
      // 어휘 — 층별 사실과 범위를 그 기준의 지문으로 말한다
      await key(page, `check-open-${c}`, 'Enter')
      await key(page, `check-tool-${c}-vocab_check`, 'Space')
      await key(page, `check-start-${c}`, 'Enter')
      await page.getByTestId('vocab-form').waitFor({ timeout: 120_000 })
      const items = await page.getByTestId('vocab-item').count()
      for (let i = 1; i <= items; i++) await key(page, `vocab-${i}-1`, 'Space')
      await key(page, 'vocab-submit', 'Enter')
      await expect(page.getByTestId('vocab-check-result')).toBeVisible({ timeout: 120_000 })
      await expect(page.getByTestId('vocab-stratum').first()).toContainText(`${label} 독해 지문 낱말의`)
      await expect(page.getByTestId('vocab-range')).toContainText(`${label} 독해 지문의 낱말 가운데`)
      await expect(page.getByTestId('vocab-check').getByTestId('check-basis')).toContainText(`${label} 기준의 지문에 견줘 말해요`)
      await expect(page.getByTestId('check-basis-note')).toHaveCount(0)
      // 읽기 속도 — 필요한 속도는 그 기준의 값(범위)
      await key(page, `check-open-${c}`, 'Enter')
      await key(page, `check-tool-${c}-speed_check`, 'Space')
      await key(page, `check-start-${c}`, 'Enter')
      await page.getByTestId('speed-form').waitFor({ timeout: 120_000 })
      for (let p = 0; p < 4 && (await page.getByTestId('speed-begin').count()) > 0; p++) {
        await key(page, 'speed-begin', 'Enter')
        await page.getByTestId('speed-passage').waitFor({ timeout: 30_000 })
        await page.waitForTimeout(3_000)
        await key(page, 'speed-read-done', 'Enter')
        const n = await page.getByTestId('speed-statement').count()
        for (let i = 1; i <= n; i++) await key(page, `speed-${i}-yes`, 'Space')
        await key(page, 'speed-next', 'Enter')
        await page.waitForTimeout(800)
      }
      await expect(page.getByTestId('speed-check-result')).toBeVisible({ timeout: 120_000 })
      await expect(page.getByTestId('speed-required')).toContainText(`${label} 독해 지문을 시간 안에 한 번 읽으려면 약 ${basis === 'g1' ? '80~100' : '80~110'}낱말`)
      const notes = await page.getByTestId('speed-notes').innerText()
      // 고1 기준: 고1 에 맞춰 쓴 글 묶음(`speed-set-g1-*` — 트랙 A 가 2026-11-15 에 냄)이 있으면 그것을 쓰고, 없을 때만 「조금 길어요」 라고 말한다.
      // 고2 기준: 공통 묶음을 쓰고 그 말을 하지 않는다. 다른 기준용 묶음이 섞이지 않는다
      const setId = (await page.getByTestId('speed-check-result').getAttribute('data-set')) ?? ''
      const g1Set = /-g1-/.test(setId)
      expect(g1Set && basis !== 'g1', `${basis} 기준에 고1 묶음(${setId})이 나왔다`).toBe(false)
      expect(notes.includes('이 글은 고1 시험 지문보다 조금 길어요.'), setId).toBe(basis === 'g1' && !g1Set)
      console.log(`[csat-goal] ⑤ ${basis} 읽기 속도 묶음 ${setId}`)
      await axe(page, `${label} 기준 짧은 확인 결과`)
      expect(errors, '콘솔 · 서버 오류').toEqual([])
      await ctx.close()
    })
  }
})

test.describe('스위치 끔(기본 — CSAT_MAP_ENGINE 없음)', () => {
  test.skip(MODE !== 'off', 'CSAT_GOAL_E2E=off 로 스위치를 끈 서버에서만 돈다(기본 실행에서는 건너뜀 — 통과가 아니다)')

  test('④ API 는 404 · 화면은 /csat 으로 돌려보낸다 · 기존 /csat 은 그대로 열리고 /csat/goal 로 가는 길이 없다', async ({ browser }) => {
    const acc = await freshAccount(browser, 'goal-off')
    console.log(`[csat-goal] ④ ${acc.email}`)
    const ctx = await browser.newContext({ storageState: acc.storageState, viewport: { width: 1440, height: 900 }, baseURL: BASE })
    await ctx.route('**/api/analytics/event', (route) => route.fulfill({ json: { ok: true } }))
    // API — 로그인했어도 404(가드보다 앞). 쓰기 동작도 같다
    expect((await ctx.request.get('/api/csat/goal-reach')).status()).toBe(404)
    for (const action of ['basis', 'plan', 'check_start', 'record_meta']) expect((await ctx.request.post('/api/csat/goal-reach', { data: { action, clientKey: crypto.randomUUID(), basis: 'g1' } })).status(), action).toBe(404)
    // 화면 — 404 가 아니라 기존 학습지도로 돌려보낸다
    const page = await ctx.newPage()
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)))
    await page.goto('/csat/goal', { waitUntil: 'load', timeout: 180_000 })
    // 서버가 보내는 이동은 로드 직후에 일어난다 — 주소가 바뀔 때까지 기다린다
    await page.waitForURL((u) => u.pathname === '/csat', { timeout: 120_000 })
    await expect(page.getByTestId('goal-reach')).toHaveCount(0)
    // 기존 /csat — 그대로 열리고, 새 화면으로 가는 링크가 없다
    await expect(page.getByRole('navigation', { name: '기출분석공간 메뉴' })).toBeVisible({ timeout: 180_000 }) // 개발 서버의 첫 컴파일이 길다
    await expect(page.locator('a[href^="/csat/goal"]')).toHaveCount(0)
    await page.goto('/csat/diagnosis', { waitUntil: 'load', timeout: 180_000 })
    expect(new URL(page.url()).pathname).toBe('/csat/diagnosis')
    await expect(page.getByRole('navigation', { name: '기출분석공간 메뉴' })).toBeVisible({ timeout: 180_000 })
    await expect(page.locator('a[href^="/csat/goal"]')).toHaveCount(0)
    expect(errors, '화면 오류').toEqual([])
    await ctx.close()
  })
})
