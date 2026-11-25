// apps/web/tests/e2e/utils/judge-first.ts
import { expect, type Page } from '@playwright/test'

/**
 * 극장이 기기 세션을 읽어 「판단 단계를 켤지」 결정할 때까지 기다린다.
 * 서버 렌더 직후에는 판단 단계가 꺼진 채 도크 · 판이 먼저 보이고, 세션을 읽은 뒤에야 판단 단계가 켜진다
 * (AnalysisTheater 마운트 effect). 세션이 정해지면 오른쪽 열에 「이 문항 마치기」(finish-item) 또는 「마친 문항」 이 서고,
 * 판단 단계는 같은 렌더에서 켜진다 — 그래서 이것이 결정 신호다. 극장이 아닌 화면이면 바로 돌아온다.
 */
export async function waitTheaterSettled(page: Page, timeout = 30_000): Promise<void> {
  const frame = page.getByTestId('workspace-frame')
  if ((await frame.count()) === 0) {
    await frame.first().waitFor({ state: 'attached', timeout: 10_000 }).catch(() => {})
    if ((await frame.count()) === 0) return
  }
  await page
    .getByTestId('finish-item')
    .or(page.getByTestId('finished-badge'))
    .or(page.getByTestId('session-open-blocked'))
    .or(page.getByTestId('judge-first'))
    .first()
    .waitFor({ state: 'visible', timeout })
    .catch(() => {})
}

/** 대조(pane-contrast)에서 「더 깊이」 로 원하는 장면에 선다 */
async function leaveContrastTo(page: Page, scene: string): Promise<void> {
  const toggle = page.getByTestId('deeper-toggle')
  // v2 한 바퀴: 「더 깊이」 는 대조 → 기준 → 적용 → 「이 문항에서 얻은 것」 에서만 선다 — 「다음」 단추로 그 자리까지 간다
  const next = page.getByTestId('loop-next')
  // 대조가 막 선 직후에는 붙박이 단추가 아직 없다(단계 전환 움직임) — 둘 중 하나가 설 때까지 기다린다
  await toggle.or(next).first().waitFor({ state: 'visible', timeout: 30_000 }).catch(() => {})
  for (let i = 0; i < 4 && !(await toggle.isVisible().catch(() => false)); i++) {
    if (!(await next.isVisible().catch(() => false))) break
    const was = await next.getAttribute('data-next').catch(() => null)
    await next.click()
    await expect.poll(async () => (await toggle.isVisible().catch(() => false)) || (await next.getAttribute('data-next').catch(() => null)) !== was, { timeout: 15_000 }).toBe(true)
  }
  if (!(await toggle.isVisible().catch(() => false))) return
  if ((await toggle.getAttribute('aria-expanded')) !== 'true') await toggle.click()
  const target = page.locator(`[data-testid="deeper-scene"][data-scene="${scene}"]`)
  if ((await target.count()) === 0) {
    // 더 깊이 목록에 없는 장면(옛 별칭 explain 등) — 공개된 뒤라 같은 주소를 다시 열면 옛 흐름으로 그 장면에 선다
    await page.reload({ waitUntil: 'domcontentloaded' })
    await waitTheaterSettled(page)
    // v2: 다시 열면 「해설 다시 보기」 · 「내 판단과 대조 다시 보기」 문이 선다 — 열고 나서 도크의 그 장면으로
    const reopen = page.getByTestId('judge-skipped-open').or(page.getByTestId('judge-prior-open')).filter({ visible: true }).first()
    if (await reopen.isVisible().catch(() => false)) {
      await reopen.click()
      await expect(reopen).toHaveCount(0, { timeout: 30_000 })
    }
    const dockTarget = page.locator(`[data-testid="dock-scene"][data-scene="${scene}"]`).first()
    if (await dockTarget.isVisible().catch(() => false)) await dockTarget.click()
    return
  }
  await target.click()
  await expect(page.getByTestId('pane-contrast')).toHaveCount(0, { timeout: 15_000 })
}

/**
 * 판단 먼저(JudgeFirst) 단계를 지나 정답을 연다(한 방문에 한 번).
 * - 판단 단계(judge-first) → 「바로 해설 보기」(judge-skip) → 대조
 * - 전에 해설을 먼저 본 문항(judge-skipped-before) → 「해설 다시 보기」 → 대조
 * - 전에 판단을 남긴 문항(judge-prior) → 「내 판단과 대조 다시 보기」 → 대조
 * - 그 밖(판단 도구 없음 · 이미 공개) → 장면을 지정한 호출만 판단 장면의 「정답 보기」 로 공개한다
 * scene 을 주면 대조에서 「더 깊이」 로 그 장면에 돌아온다. 정답을 이번에 열었으면 true.
 */
export async function passJudge(page: Page, scene?: string): Promise<boolean> {
  await waitTheaterSettled(page)
  const skip = page.getByTestId('judge-skip')
  const skippedOpen = page.getByTestId('judge-skipped-open')
  const priorOpen = page.getByTestId('judge-prior-open')
  const opener = (await skip.isVisible().catch(() => false))
    ? skip
    : (await skippedOpen.isVisible().catch(() => false))
      ? skippedOpen
      : (await priorOpen.isVisible().catch(() => false))
        ? priorOpen
        : null
  if (opener) {
    await opener.click()
    // 「바로 해설 보기」 는 대조로 가거나(판단 장면) 주소의 장면(예: task)으로 바로 선다 — 둘 중 하나를 기다린다
    const contrast = page.getByTestId('pane-contrast')
    await expect(contrast.or(page.getByTestId('inquiry-dock')).first()).toBeVisible({ timeout: 60_000 })
    await expect(opener).toHaveCount(0, { timeout: 30_000 })
    if (scene === undefined) return true
    if (await contrast.isVisible().catch(() => false)) await leaveContrastTo(page, scene)
    else {
      const target = page.locator(`[data-testid="inquiry-dock"] [data-scene="${scene}"]`).first()
      if ((await target.count()) > 0 && !page.url().includes(`scene=${scene}`)) await target.click()
    }
    return true
  }
  if (scene === undefined) return false
  const dock = page.getByTestId('inquiry-dock')
  if (!(await dock.isVisible().catch(() => false))) return false
  const reveal = page.getByTestId('answer-reveal')
  if (!(await reveal.isVisible().catch(() => false))) {
    const j = dock.locator('[data-scene="judgment"]').first()
    if ((await j.count()) === 0) return false
    await j.click()
    await reveal.waitFor({ state: 'visible', timeout: 5_000 }).catch(() => {})
  }
  const used = await reveal.isVisible().catch(() => false)
  if (used) {
    await reveal.click()
    await expect(reveal).toHaveCount(0, { timeout: 30_000 })
  }
  if (scene !== 'judgment') {
    const target = dock.locator(`[data-scene="${scene}"]`).first()
    if ((await target.count()) > 0) await target.click()
  }
  return used
}

/**
 * 최신 공통 셸의 머리 탐색은 채점 자격·단계와 독립이다. 옛 화면에서만 얻은 것까지 이동한다.
 */
export async function reachLoopNav(page: Page): Promise<void> {
  if (await page.getByTestId('item-head-nav').isVisible().catch(() => false)) {
    await expect(page.getByTestId('analysis-theater')).not.toHaveAttribute('data-record','loading', {timeout:60_000})
    return
  }
  await passJudge(page)
  // 「바로 해설 보기」 가 장면으로 섰으면(대조 없음) 「해설 다시 보기」 문으로 대조를 연다
  const reopen = page.getByTestId('judge-skipped-open').or(page.getByTestId('judge-prior-open')).filter({ visible: true }).first()
  // 「여는 중…」 이 끝날 때까지(대조가 서거나 문이 다시 눌릴 수 있게 될 때까지)
  await expect.poll(async () => (await page.getByTestId('pane-contrast').isVisible().catch(() => false)) || (await reopen.isEnabled().catch(() => false)) || !(await reopen.isVisible().catch(() => false)), { timeout: 60_000 }).toBe(true)
  if (!(await page.getByTestId('pane-contrast').isVisible().catch(() => false)) && (await reopen.isVisible().catch(() => false))) {
    await reopen.click()
    await expect(page.getByTestId('pane-contrast')).toBeVisible({ timeout: 60_000 })
  }
  const nav = page.getByTestId('after-loop-nav')
  for (let i = 0; i < 4; i++) {
    if (await nav.isVisible().catch(() => false)) return
    const next = page.getByTestId('loop-next')
    if (!(await next.isVisible().catch(() => false))) break
    await next.click()
  }
  await expect(nav.or(page.getByTestId('item-back-browse'))).toBeVisible({ timeout: 15_000 })
}
