// apps/web/tests/e2e/csat-one-lap.spec.ts
//
// **기출 한 바퀴(F2 · 2026-11-22) — 문항 열기 → 판단 → 제출 → 해설(대조) 단계.** 지금 화면 기준 최소 경로.
//
// 지키는 계약
//   ① 판단 전 첫 HTML · RSC 응답에 정답 자료가 없다(정답 번호 · 근거 판정 · 해설 키).
//   ② 판단 먼저 단계가 서고, 선지를 고르기 전에는 제출할 수 없다.
//   ③ 제출하면 판정이 오고(맞힌 판단) 해설 단계(대조)가 열린다 — 정답 자료는 이 응답에서 처음 온다.
//   ④~⑥ CSAT_ANALYSIS_V2 새 화면(B1~B6) — 한 바퀴 단계 표시 · 기준 담기 → /csat/criteria · /csat/patterns · 「오늘 다시 볼 것」.
//   전제: 서버가 CSAT_ANALYSIS_V2=1 로 떠 있다(꺼져 있으면 ④ loop-rail · ⑤ 에서 실패 — 건너뛰지 않는다).
//
// ⚠️ 개발 DB 에 판단 기록을 실제로 쓴다(새 합성 계정 `e2e-csat-lap-…@example.com` · csat-cause-probe 와 같은 경로).
//    분석 이벤트만 가로챈다. 문항 2026-34 는 확인 문항(cause probe)이 실려 있지 않아 맞히면 바로 대조로 간다.
import { expect, test, type Response } from '@playwright/test'

import { freshAccount } from './utils/fresh-account'
import { waitTheaterSettled } from './utils/judge-first'

const ITEM = { slug: '2026-34', answer: 3 }
const ANSWER_LEAK = /정답 [①-⑤]|analysis:reject:\d|"selected_as_answer"|"why_correct"|"how_to_reject"/

test.describe.configure({ timeout: 300_000 })
test.use({ storageState: async ({ browser }, use) => { await use((await freshAccount(browser, 'lap')).storageState) } })

test('한 바퀴 — 첫 HTML 에 정답 없음 → 판단 → 제출 → 해설 단계', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.context().route('**/api/analytics/event', (route) => route.fulfill({ json: { ok: true } }))

  // ① 판단 전 첫 응답 — 로그인 세션 그대로 서버에 직접 묻는다
  const html = await (await page.request.get(`/csat/item/${ITEM.slug}`, { timeout: 180_000 })).text()
  expect(html.length, '첫 HTML 이 비었다').toBeGreaterThan(1000)
  expect(html, '첫 HTML 에 정답 자료').not.toMatch(ANSWER_LEAK)
  const rsc = await (await page.request.get(`/csat/item/${ITEM.slug}`, { headers: { RSC: '1' }, timeout: 180_000 })).text()
  expect(rsc, 'RSC 에 정답 자료').not.toMatch(ANSWER_LEAK)

  const answers: Record<string, unknown>[] = []
  page.on('response', (res: Response) => {
    if (!/\/api\/csat\/item\/[^/]+\/answer$/.test(new URL(res.url()).pathname)) return
    void res.json().then((b) => answers.push(b as Record<string, unknown>)).catch(() => {})
  })

  // ② 문항 열기 — 판단 먼저 단계
  await page.goto(`/csat/item/${ITEM.slug}`, { waitUntil: 'domcontentloaded', timeout: 120_000 })
  await waitTheaterSettled(page, 90_000)
  await expect(page.getByTestId('judge-first')).toBeVisible({ timeout: 60_000 })
  await expect(page.getByTestId('pane-contrast')).toHaveCount(0)
  const submit = page.getByTestId('judge-submit')
  await expect(submit, '선지를 고르기 전에 제출이 열려 있다').toBeDisabled()
  // V2 한 바퀴 단계 표시 — 판단 중
  await expect(page.getByTestId('loop-rail')).toHaveAttribute('data-stage', 'judge')

  // ③ 판단 → 제출 → 판정 · 해설(대조)
  await page.getByTestId(`judge-choice-${ITEM.answer}`).click()
  await expect(page.getByTestId(`judge-choice-${ITEM.answer}`)).toHaveAttribute('aria-pressed', 'true')
  await expect(submit).toBeEnabled()
  await submit.click()
  await expect(page.getByTestId('pane-contrast')).toBeVisible({ timeout: 60_000 })
  await expect(page.getByTestId('judge-first')).toHaveCount(0)
  await expect(page.getByTestId('judge-result')).toHaveAttribute('data-correct', 'true')
  await expect.poll(() => answers.length, { timeout: 15_000 }).toBeGreaterThan(0)
  // V2 — 대조 단계로 넘어갔다(기준 카드가 있으면 담기까지)
  await expect(page.getByTestId('loop-rail')).toHaveAttribute('data-stage', /contrast|criterion|apply/)
  const card = page.getByTestId('criterion-card')
  const kept = await card.isVisible().catch(() => false)
  if (kept) {
    await page.getByTestId('criterion-keep').click()
    await expect(page.getByTestId('loop-rail')).toHaveAttribute('data-stage', 'apply', { timeout: 15_000 })
  }

  // ④ 내 기준 모아 보기 — 담았으면 한 줄 이상, 아니면 빈 상태
  await page.goto('/csat/criteria', { waitUntil: 'domcontentloaded', timeout: 120_000 })
  await expect(page.getByTestId('criteria-screen')).toBeVisible({ timeout: 60_000 })
  if (kept) await expect(page.getByTestId('criteria-item').first()).toBeVisible({ timeout: 30_000 })
  else await expect(page.getByTestId('criteria-empty').or(page.getByTestId('criteria-item').first())).toBeVisible({ timeout: 30_000 })

  // ⑤ 내 오답 패턴 — V2 가 켜져 있으면 옛 진단으로 보내지 않는다
  await page.goto('/csat/patterns', { waitUntil: 'domcontentloaded', timeout: 120_000 })
  expect(new URL(page.url()).pathname, 'V2 가 꺼져 /csat/diagnosis 로 갔다').toBe('/csat/patterns')
  await expect(page.getByTestId('wrong-patterns')).toBeVisible({ timeout: 60_000 })

  // ⑥ 첫 화면 「오늘 다시 볼 것」 — 기록이 있으면 칸이 서고, 숫자는 목록 길이와 같다(오늘 예정이 없으면 칸 자체가 없을 수 있다)
  await page.goto('/csat', { waitUntil: 'domcontentloaded', timeout: 120_000 })
  const recheck = page.getByTestId('recheck-panel')
  if (await recheck.isVisible({ timeout: 30_000 }).catch(() => false)) {
    const n = Number(await recheck.getAttribute('data-count'))
    await expect(recheck.getByTestId('recheck-item')).toHaveCount(n)
    await expect(recheck.getByRole('heading', { level: 2 })).toHaveText(`오늘 다시 볼 것 ${n}`)
  }
})
