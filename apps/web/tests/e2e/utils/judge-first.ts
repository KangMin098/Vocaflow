// apps/web/tests/e2e/utils/judge-first.ts
import { expect, type Page } from '@playwright/test'

/**
 * 판단 먼저(JudgeFirst) 단계가 떠 있으면 「바로 해설 보기」(judge-skip)로 건너뛰고(정답 공개 1회),
 * 대조(pane-contrast)에서 「더 깊이」로 원하는 장면에 돌아온다.
 * 공유 dev 계정이 이미 판단한 문항(judge.prior)·기기 세션이 공개된 문항은 판단 단계가 안 뜨므로 아무것도 안 한다.
 * 판단 단계가 나타난다고 단언하지 않는다(계정 이력에 따라 달라진다).
 */
export async function passJudge(page: Page, scene?: string): Promise<boolean> {
  const skip = page.getByTestId('judge-skip')
  const settled = skip
    .or(page.getByTestId('inquiry-dock'))
    .or(page.getByTestId('pane-contrast'))
    .or(page.getByTestId('scene-question'))
  await settled.first().waitFor({ state: 'visible', timeout: 30_000 }).catch(() => {})
  if (!(await skip.isVisible().catch(() => false))) {
    // 앞선 방문에서 「바로 해설 보기」로 공개한 문항은 다시 열면 판단 단계도, 공개 상태도 없다 —
    // 정답 공개는 방문마다 학습자 동의(판단 장면의 「정답 보기」)로 다시 연다(R147). 장면을 지정한 호출만 그 길로 공개하고 원래 장면으로 돌아온다.
    if (scene === undefined) return false
    const dock = page.getByTestId('inquiry-dock')
    if (!(await dock.isVisible().catch(() => false))) return false
    const reveal = page.getByTestId('answer-reveal')
    if (!(await reveal.isVisible().catch(() => false))) {
      await dock.locator('[data-scene="judgment"]').first().click()
      await reveal.waitFor({ state: 'visible', timeout: 5_000 }).catch(() => {})
    }
    const used = await reveal.isVisible().catch(() => false)
    if (used) {
      await reveal.click()
      await expect(reveal).toHaveCount(0, { timeout: 30_000 })
    }
    if (scene !== 'judgment') await dock.locator(`[data-scene="${scene}"]`).first().click()
    return used
  }
  await skip.click()
  await expect(page.getByTestId('pane-contrast')).toBeVisible({ timeout: 60_000 })
  if (scene !== undefined) {
    const toggle = page.getByTestId('deeper-toggle')
    if (!(await toggle.isVisible().catch(() => false))) return true
    if ((await toggle.getAttribute('aria-expanded')) !== 'true') await toggle.click()
    const target = page.locator(`[data-testid="deeper-scene"][data-scene="${scene}"]`)
    if ((await target.count()) === 0) {
      // 더 깊이 목록에 없는 장면(옛 별칭 explain 등) — 공개된 뒤라 같은 주소를 다시 열면 옛 흐름으로 그 장면에 선다
      await page.reload({ waitUntil: 'domcontentloaded' })
      return true
    }
    await target.click()
    await expect(page.getByTestId('pane-contrast')).toHaveCount(0, { timeout: 15_000 })
  }
  return true
}
