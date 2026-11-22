// apps/web/tests/e2e/csat-v3-m5-explore.spec.ts
//
// v3 M5 실화면 상호작용 — 직접 조작한다(캡처만 하지 않는다). PC 1280 · 1440(라이트. /csat 3B 스킨에 다크 규칙이 없어 다크는 미검증).
//   장면 이동(2026#34 · 빈칸/순서/삽입/어법/도표) · 비교 목록 키보드 선택 · 이 문항 근거 강조/해제 · 상대 문항 이동 → 같은 쌍 → 복귀 ·
//   원리 수준 · 성립/금지 조건 · 노트 저장 실패(기기 저장 실패 주입) → 입력 보존 → 다시 저장 → 새로 고침 재진입 · 학습 지도 복귀 유지 ·
//   데이터 없는 상태 · 가로 넘침 · 페이지 오류.
// CI 의 e2e 잡은 이 스펙을 돌리지 않는다(ci.yml 은 smoke 5종만) — 로컬 실행 결과로만 보고한다.
//   PLAYWRIGHT_BASE_URL=http://localhost:3218 pnpm --filter web exec playwright test csat-v3-m5-explore
import { mkdirSync } from 'node:fs'
import path from 'node:path'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { passJudge, reachLoopNav } from './utils/judge-first'
import { loginFresh } from './utils/fresh-account'

/** v2 — 바로 해설은 단계식 대조로 선다 · 장면(문항 성립 · 기출 비교)은 한 바퀴 끝 「더 깊이」 안(B d14a0e389). 이미 보이면 그대로 */
async function viaDeeper(page: Page, testId: string, scene: string): Promise<void> {
  if (await page.getByTestId(testId).isVisible().catch(() => false)) return
  await reachLoopNav(page)
  const toggle = page.getByTestId('deeper-toggle').filter({ visible: true }).first()
  if ((await toggle.getAttribute('aria-expanded')) !== 'true') await toggle.click()
  await page.locator(`[data-testid="deeper-scene"][data-scene="${scene}"]`).filter({ visible: true }).first().click()
}

const SHOTS = path.resolve('test-results-csat-learner/m5-explore')

test.describe.configure({ mode: 'serial' })
test.setTimeout(420_000)

async function login(page: Page) {
  await page.route('**/api/analytics/event', (route) => route.fulfill({ json: { ok: true } }))
  // 새 계정(테스트마다) — 공유 계정의 앞선 공개 · 판단 기록이 판단 먼저 문항의 첫 상태를 바꾼다
  await loginFresh(page, 'm5')
}
/** 접근성(WCAG 2.1 A/AA) — 이번에 만든 패널 영역만, serious · critical 위반 0 */
async function axeClean(page: Page, selector: string) {
  const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).include(selector).analyze()
  const bad = res.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.impact}/${v.id} ×${v.nodes.length} ${v.nodes[0]?.target?.join(' ') ?? ''}`)
  expect(bad, `${selector} 접근성`).toEqual([])
}
async function noOverflow(page: Page, what: string) {
  const o = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(o, `${what} 가로 넘침`).toBeLessThanOrEqual(0)
}

for (const width of [1280, 1440]) {
  test(`M5 탐구 상호작용 ${width}`, async ({ page }) => {
    mkdirSync(SHOTS, { recursive: true })
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.setViewportSize({ width, height: 900 })
    // 기기 저장 실패 주입 스위치 — window.__failPut 이 true 면 IndexedDB put 이 던진다
    await page.addInitScript(() => {
      const orig = IDBObjectStore.prototype.put
      IDBObjectStore.prototype.put = function (this: IDBObjectStore, ...args: Parameters<IDBObjectStore['put']>) {
        if ((window as unknown as { __failPut?: boolean }).__failPut) throw new DOMException('주입된 저장 실패', 'QuotaExceededError')
        return orig.apply(this, args)
      } as IDBObjectStore['put']
    })
    await login(page)

    // ① 장면 이동 — 2026#34 일곱 장면 탭을 직접 누른다
    await page.goto('/csat/item/2026-34?scene=task', { waitUntil: 'domcontentloaded' })
    await passJudge(page, 'task')
    // 도크는 자료 있는 장면만 보인다(A6 · 915c349cd) — 보이는 장면을 모두 누른다(일곱 장면 중 자료 없는 것은 빠진다)
    const labels = await page.locator('[data-testid="dock-scene"]').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') ?? ''))
    expect(labels.length, '도크 장면').toBeGreaterThan(3)
    for (const label of labels) {
      await page.locator(`[data-testid="dock-scene"][aria-label="${label}"]`).click()
      await expect(page).toHaveURL(/scene=/)
    }
    // 2026#34 는 검수된 비교가 없다 — 도크에 「기출 비교」 장면이 아예 없다(옛 「데이터 없음 이유」 패널 단언은 도크 거름으로 대체)
    await expect(page.locator('[data-testid="dock-scene"][aria-label="기출 비교"]')).toHaveCount(0)
    await noOverflow(page, '2026#34')

    // ② 순서 · 어법 · 도표 — 문항 성립 장면이 열리고 넘침이 없다
    for (const slug of ['2026-36', '2026-29', '2026-25']) {
      await page.goto(`/csat/item/${slug}?scene=judgment`, { waitUntil: 'domcontentloaded' })
      await passJudge(page, 'judgment')
      // v2 — 바로 해설은 단계식 대조로 선다 · 문항 성립은 한 바퀴 끝 「더 깊이」 안(B d14a0e389)
      await viaDeeper(page, 'v3-judgment', 'judgment')
      await expect(page.getByTestId('v3-judgment')).toBeVisible({ timeout: 60_000 })
      await noOverflow(page, slug)
    }

    // ③ 삽입 2026#38 — 학습 지도에서 온 맥락(from=map)으로 비교 장면
    await page.goto('/csat/item/2026-38?scene=compare&from=map', { waitUntil: 'domcontentloaded' })
    // v2 한 바퀴 — 「학습 지도로」 는 「이 문항에서 얻은 것」 에 선다(2차 ④). 거기서 확인한 뒤 「더 깊이」 로 비교 장면에 간다
    await reachLoopNav(page)
    await expect(page.getByTestId('item-back-map')).toBeVisible()
    if ((await page.getByTestId('deeper-toggle').getAttribute('aria-expanded')) !== 'true') await page.getByTestId('deeper-toggle').click()
    await page.locator('[data-testid="deeper-scene"][data-scene="compare"]').click()
    const list = page.getByTestId('v3-pair-list')
    await expect(list).toBeVisible({ timeout: 60_000 })
    const options = page.getByTestId('v3-pair-option')
    expect(await options.count()).toBeGreaterThan(0)
    await expect(page.getByTestId('v3-pair')).toHaveCount(0) // 고르기 전에는 상세 없음

    // 키보드: 첫 항목에 초점 → Enter 로 선택
    // 서버가 그린 목록에 React 처리기가 붙기 전 Enter 는 버려진다(1440 에서 간헐 실패 — 2026-10-13 측정) — 붙은 뒤 키보드 조작
    await expect.poll(() => options.first().evaluate((el) => Object.keys(el).some((k) => k.startsWith('__reactProps'))), { timeout: 60_000 }).toBe(true)
    await options.first().focus()
    await page.keyboard.press('Enter')
    const detail = page.getByTestId('v3-pair')
    await expect(detail).toBeVisible()
    await expect(page).toHaveURL(/pair=/)
    const pairId = new URL(page.url()).searchParams.get('pair')!
    // 대응 · 판정 조건 · 한계가 보인다
    await expect(detail.getByTestId('v3-mapping').first()).toBeVisible()
    await expect(detail).toContainText('이 비교가 말하지 않는 것')
    // 이 문항 근거 강조 → 해제
    const ev = detail.getByTestId('v3-mapping-self').first()
    await ev.click()
    await expect(ev).toHaveAttribute('aria-pressed', 'true')
    // 왼쪽 지문 지도가 그 근거 문장을 실제로 비춘다(학습자가 고른 근거 표시)
    await expect(page.getByTestId('map-chosen-evidence')).toBeVisible({ timeout: 30_000 })
    await page.screenshot({ path: path.join(SHOTS, `compare-selected_${width}.png`) })
    await ev.click()
    await expect(ev).toHaveAttribute('aria-pressed', 'false')
    await expect(page.getByTestId('map-chosen-evidence')).toHaveCount(0)
    // 강조를 켠 채 다른 쌍으로 바꾸면 옛 쌍의 강조가 꺼진다(보이는 비교 ↔ 지도 강조 일치)
    await detail.getByTestId('v3-mapping-self').first().click()
    await expect(page.getByTestId('map-chosen-evidence')).toBeVisible({ timeout: 30_000 })
    if ((await options.count()) > 1) {
      await options.nth(1).click()
      await expect(page.getByTestId('map-chosen-evidence')).toHaveCount(0)
      await expect(page.getByTestId('v3-pair').getByTestId('v3-mapping-self').first()).toHaveAttribute('aria-pressed', 'false')
      await options.first().click()
    }
    // 강조를 켠 채 Esc(목록에서) 로 선택 해제 → 강조도 꺼진다 → 다시 선택
    await page.getByTestId('v3-pair').getByTestId('v3-mapping-self').first().click()
    await expect(page.getByTestId('map-chosen-evidence')).toBeVisible({ timeout: 30_000 })
    // 서버가 그린 목록에 React 처리기가 붙기 전 Enter 는 버려진다(1440 에서 간헐 실패 — 2026-10-13 측정) — 붙은 뒤 키보드 조작
    await expect.poll(() => options.first().evaluate((el) => Object.keys(el).some((k) => k.startsWith('__reactProps'))), { timeout: 60_000 }).toBe(true)
    await options.first().focus()
    await page.keyboard.press('Escape')
    await expect(page.getByTestId('v3-pair')).toHaveCount(0)
    await expect(page.getByTestId('map-chosen-evidence')).toHaveCount(0)
    await page.keyboard.press('Enter')
    await expect(page.getByTestId('v3-pair')).toBeVisible()
    // 강조를 켠 채 다른 장면으로 가면 꺼진다(보이지 않는 비교가 지도를 계속 비추지 않음)
    await page.getByTestId('v3-pair').getByTestId('v3-mapping-self').first().click()
    await expect(page.getByTestId('map-chosen-evidence')).toBeVisible({ timeout: 30_000 })
    await page.locator('[data-testid="dock-scene"][aria-label="원문 이해"]').click()
    // 비교 강조는 꺼진다. v3.1 교수 설명이 있는 문항(2026#38)은 원문 이해 장면이 고른 의미의 문장을 대신 비춘다
    if (await page.getByTestId('ms-panel').count()) {
      await expect(page.getByTestId('ms-explain')).toBeVisible()
    } else {
      await expect(page.getByTestId('map-chosen-evidence')).toHaveCount(0)
    }
    await page.locator('[data-testid="dock-scene"][aria-label="기출 비교"]').click()
    await expect(page.getByTestId('v3-pair')).toBeVisible() // 주소의 pair 로 같은 쌍이 다시 열린다

    // 상대 문항으로 이동 → 같은 쌍이 열려 있고 · 학습 지도 복귀 유지 · 돌아오기
    await page.getByTestId('v3-pair-go-other').click()
    await page.waitForURL(/back=2026-38/, { waitUntil: 'commit', timeout: 90_000 })
    // 상대 문항도 판단 먼저 문항이다(새 계정 · 처음 여는 문항) — 판단 칸을 건너뛰고 기출 비교 장면으로 돌아온다
    await passJudge(page, 'compare')
    await viaDeeper(page, 'v3-pair', 'compare')
    await expect(page.getByTestId('v3-pair')).toBeVisible({ timeout: 60_000 })
    expect(new URL(page.url()).searchParams.get('pair')).toBe(pairId)
    // 「학습 지도로」 링크는 v2 한 바퀴에서 「얻은 것」 에만 선다 — 복귀 맥락(from=map)이 주소에 남는지로 본다
    expect(new URL(page.url()).searchParams.get('from')).toBe('map')
    await page.getByTestId('v3-compare-return').first().click()
    await page.waitForURL(/\/csat\/item\/2026-38/, { waitUntil: 'commit', timeout: 90_000 })
    // 돌아온 문항은 이미 해설을 본 문항 — 정답 자료는 누를 때만 받는다(「해설 다시 보기」) · 그 뒤 기출 비교 장면으로
    await passJudge(page, 'compare')
    await expect(page.getByTestId('v3-pair')).toBeVisible({ timeout: 60_000 })
    expect(new URL(page.url()).searchParams.get('pair')).toBe(pairId)
    await noOverflow(page, '2026#38 비교')
    await axeClean(page, '[data-testid="v3-compare"]')

    // ④ 조건부 원리 — 수준 · 성립/금지 조건
    await page.locator('[data-testid="dock-scene"][aria-label="조건부 원리"]').click()
    const levels = page.getByTestId('v3-principle-levels')
    await expect(levels).toBeVisible()
    await expect(levels).toContainText('이 문항에서 얻은 잠정 원리')

    // ⑤ 학습 정리(T-0091) — 준비된 관계 · 근거 · 원리 · 다음 활동, 서술 입력 없음 · 새로 고침 뒤 같은 장면(scene=explain)
    await page.locator('[data-testid="dock-scene"][aria-label="학습 정리"]').click()
    const summary = page.getByTestId('learning-summary')
    await expect(summary).toBeVisible()
    await expect(summary.locator('textarea')).toHaveCount(0)
    await summary.getByTestId('summary-stage-2').click()
    await expect(summary.getByTestId('summary-checks')).toHaveAttribute('data-readiness', /^(prepared|preparing)$/)
    await page.screenshot({ path: path.join(SHOTS, `summary_${width}.png`) })
    await axeClean(page, '[data-testid="learning-summary"]')
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('learning-summary')).toBeVisible({ timeout: 60_000 })

    // ⑥ 학습 지도 복귀 — 링크가 지도로 간다
    // v3 M1(7c91e0c7e)부터 「학습 지도로」 는 지도 홈(/csat)에 복귀 문맥을 싣는다 — 이 기대값은 M1 이전 값이었다(main 에서도 같은 실패)
    await expect(page.getByTestId('item-back-map')).toHaveAttribute('href', /^\/csat\?from=item&item=2026-38/)
    // 주소만이 아니라 지도 과제 맥락(task · ws · step)이 「학습 지도로」 에 실려 홈까지 이어지는지(2026-10-13 기출 찾기 통합 검수)
    await page.goto('/csat/item/2026-38?scene=compare&from=map&task=t.m5-check&ws=ws.read&step=evidence', { waitUntil: 'domcontentloaded' })
    const back = page.getByTestId('item-back-map')
    await expect(back).toBeVisible({ timeout: 60_000 })
    const href = new URL((await back.getAttribute('href'))!, 'http://x')
    expect(href.pathname).toBe('/csat')
    expect(Object.fromEntries(['from', 'item', 'task', 'ws', 'step'].map((k) => [k, href.searchParams.get(k)]))).toEqual({ from: 'item', item: '2026-38', task: 't.m5-check', ws: 'ws.read', step: 'evidence' })
    await back.click()
    await page.waitForURL((u) => u.pathname === '/csat' && u.searchParams.get('task') === 't.m5-check', { timeout: 60_000 })
    // 홈은 그 과제 칸을 찾거나 「못 찾았다」 고 말한다(대기로 남지 않는다) — 이 과제 id 는 지도에 없으므로 found=false 가 정상
    await expect(page.getByTestId('home-return')).toBeVisible({ timeout: 60_000 })
    await expect(page.getByTestId('home-return-task')).toHaveAttribute('data-found', 'false', { timeout: 30_000 })
    expect(errors, '페이지 오류').toEqual([])
  })
}

test('로그인 없이 비교 · 노트 주소로 오면 로그인으로 보내고 돌아올 곳을 지킨다(원문 · 비교 미노출)', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } })
  const page = await ctx.newPage()
  const res = await page.goto('/csat/item/2026-38?scene=compare&pair=x', { waitUntil: 'domcontentloaded' })
  await page.waitForURL(/\/login/, { timeout: 60_000 })
  const next = new URL(page.url()).searchParams.get('next') ?? ''
  expect(next).toContain('/csat/item/2026-38')
  expect(res?.status() ?? 0).toBeLessThan(500)
  await expect(page.getByTestId('v3-compare')).toHaveCount(0)
  await expect(page.getByTestId('reasoning-note')).toHaveCount(0)
  await ctx.close()
})
