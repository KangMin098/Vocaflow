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
  if (!(await toggle.isVisible().catch(() => false))) return
  if ((await toggle.getAttribute('aria-expanded')) !== 'true') await toggle.click()
  const target = page.locator(`[data-testid="deeper-scene"][data-scene="${scene}"]`)
  if ((await target.count()) === 0) {
    // 더 깊이 목록에 없는 장면(옛 별칭 explain 등) — 공개된 뒤라 같은 주소를 다시 열면 옛 흐름으로 그 장면에 선다
    await page.reload({ waitUntil: 'domcontentloaded' })
    await waitTheaterSettled(page)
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
    await expect(page.getByTestId('pane-contrast')).toBeVisible({ timeout: 60_000 })
    if (scene !== undefined) await leaveContrastTo(page, scene)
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
