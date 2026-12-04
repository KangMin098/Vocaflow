// apps/web/tests/e2e/csat-bundle-real.spec.ts
//
// 기출 묶음 실서버 완주 — page.route 모의 없음. 채점 · 공개 · 강의 조각 · 대조 장 모두 실제 API 가 한다.
// 묶음 셋(purpose-01 · blank-01 · insert-01)을 키보드만으로 지나며 장면 6장씩을 docs/csat-learner/samples/<유형>/ 에 찍는다.
//   문항 1 — 같이 가는 길(「강의와 같이 풀기」 = 판단 없이 열기) → 강의 첫 멈춤에서 찍는다.
//   문항 2 — 일부러 틀린 선지(비튼 자리 자료가 있는 오답) → 대조 길 → 비튼 자리 짚기 → 공개 순간을 찍는다.
//   전이 — 정답 + 근거 문장으로 혼자 판단.
// 필요한 것: 개발 서버(CSAT_BUNDLE_SAMPLES=1 · .env.local) · PLAYWRIGHT_BASE_URL · 새 합성 학습자 계정(utils/fresh-account).
// 개발 서버에서는 이 PC 의 로컬 문제지(`/api/csat/dev-paper`)가 있으면 원문 곁판이 붙는다 — 붙은 장면과 없는 장면을 함께 찍는다.
import path from 'node:path'
import { test, expect, type Page } from '@playwright/test'
import { freshAccount, type FreshAccount } from './utils/fresh-account'

const SAMPLES = path.resolve(__dirname, '../../../../docs/csat-learner/samples')
/** 다시 찍을 때 이전 장을 남기려면 접두어(예: SHOT_PREFIX=after-) — 장면 움직임이 끝날 때까지 기다린다 */
const PREFIX = process.env.SHOT_PREFIX ?? ''
const SETTLE = PREFIX ? 3_200 : 800

type Walk = {
  id: string
  dir: string
  /** 문항 2 에서 고를 오답과, 그 오답이 비튼 자리 중 짚을 문장(0부터) */
  wrong: { choice: number; tap: number }
  /** 전이 문항 정답 · 근거 문장(0부터) */
  transfer: { choice: number; sentence: number }
}
// 정답 · 비튼 자리는 묶음 JSON(itemNotes)의 lureSpots 에서 — 공개된 학습 자료가 아니라 시나리오 고정값이다
const WALKS: Walk[] = [
  { id: 'purpose-01', dir: 'purpose', wrong: { choice: 4, tap: 0 }, transfer: { choice: 3, sentence: 3 } },
  { id: 'blank-01', dir: 'blank', wrong: { choice: 1, tap: 2 }, transfer: { choice: 2, sentence: 4 } },
  { id: 'insert-01', dir: 'insert', wrong: { choice: 1, tap: 2 }, transfer: { choice: 3, sentence: 5 } },
]

async function press(page: Page, testId: string, timeout = 20_000) {
  const el = page.getByTestId(testId)
  await expect(el).toBeVisible({ timeout })
  await expect(el).toBeEnabled({ timeout })
  await el.focus()
  await page.keyboard.press('Enter')
}

/** 근거 문장 고르기 — 문제지가 열려 있으면 원문 문장을(주 경로), 아니면 번호 막대를 누른다 */
async function pickSentence(page: Page, n: number) {
  const paperPick = page.getByTestId('judge-paper-pick')
  const bars = page.getByTestId(`judge-sentence-${n}`)
  await expect(paperPick.or(bars).first()).toBeVisible({ timeout: 60_000 })
  if (await paperPick.count()) {
    const s = page.locator(`[data-testid="paper-sentence-pick"] button[data-sentence="${n + 1}"]`).first()
    await s.focus()
    await page.keyboard.press('Enter')
    await expect(page.getByTestId('judge-paper-picked')).not.toHaveAttribute('data-picked', '')
    return 'paper'
  }
  await bars.focus()
  await page.keyboard.press('Enter')
  return 'bars'
}

let account: FreshAccount['storageState'] | null = null
test.beforeAll(async ({ browser }) => {
  test.setTimeout(240_000)
  account = (await freshAccount(browser, 'bundle-real')).storageState
})
test.use({ storageState: async ({}, use) => use(account ?? undefined) })

for (const w of WALKS) {
  test(`실서버 묶음 ${w.id} — 키보드만으로 완주하고 장면 6장을 찍는다`, async ({ page }) => {
    test.setTimeout(300_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    const papers: Record<string, string | null> = {}
    const shot = async (name: string) => {
      // 원문 곁판 상태(dev-local = 로컬 PDF 가 붙음 · device/없음)를 기록한다
      const p = page.getByTestId('item-paper')
      papers[name] = (await p.count()) ? await p.first().getAttribute('data-source') : null
      const drop = await page.getByTestId('bundle-paper').count()
      if (drop && papers[name] == null) papers[name] = 'no-pdf'
      await page.screenshot({ path: path.join(SAMPLES, w.dir, `${PREFIX}${name}.png`), fullPage: true })
    }

    await page.goto(`/csat/bundle/${w.id}`)
    await expect(page.getByTestId('bundle-flow')).toBeVisible({ timeout: 60_000 })
    // 시험지 준비 — 회차별 확인이 끝날 때까지(개발 서버는 로컬 문제지를 이때 한 번 읽는다)
    const prep = page.getByTestId('bundle-paper-prep')
    if (await prep.count()) await expect(prep).toHaveAttribute('data-busy', 'false', { timeout: 180_000 })
    const prepState = await page.locator('[data-testid^="bundle-paper-"][data-state]').evaluateAll((xs) => xs.map((x) => `${x.getAttribute('data-testid')}=${x.getAttribute('data-state')}`))
    await shot('01-start')

    await press(page, 'bundle-task-1')
    await expect(page.getByTestId('bundle-task-feedback')).toBeVisible()
    await press(page, 'bundle-start')

    // 문항 1 — 같이 가는 길
    await expect(page.getByTestId('judge-first')).toBeVisible()
    await page.waitForTimeout(2_500) // 로컬 문제지 곁판이 뜨는 시간
    await shot('02-judge')
    await press(page, 'bundle-recommend-guided')
    await expect(page.getByTestId('bundle-guided')).toBeVisible({ timeout: 30_000 })
    await press(page, 'bundle-lecture-start')
    await expect(page.getByTestId('bundle-lecture-pause')).toBeVisible({ timeout: 60_000 })
    await page.waitForTimeout(800)
    await shot('04-guided-pause')
    await press(page, 'bundle-guided-summary')
    await press(page, 'bundle-next')

    // 문항 2 — 오답 → 대조 길
    await press(page, `judge-choice-${w.wrong.choice}`)
    const how2 = await pickSentence(page, w.wrong.tap)
    await press(page, 'judge-confidence-unsure')
    await press(page, 'judge-submit')
    await expect(page.getByTestId('bundle-contrast-ask')).toBeVisible({ timeout: 30_000 })
    await press(page, `bundle-contrast-map-s${w.wrong.tap}`)
    await expect(page.getByTestId('bundle-contrast-reveal')).toBeVisible()
    await page.waitForTimeout(SETTLE)
    await shot('03-contrast-reveal')
    // 한 장면씩: 내 오답 어긋남 → 근거 → 정답 → (요청 시) 나머지 오답
    await press(page, 'bundle-scene-answer')
    await page.waitForTimeout(SETTLE)
    await shot('03a-answer-scene')
    if (await page.getByTestId('bundle-scene-others').count()) {
      await press(page, 'bundle-scene-others')
      const other = page.locator('[data-testid^="bundle-lure-other-"]').first()
      if (await other.count()) {
        await other.focus()
        await page.keyboard.press('Enter')
      }
      await page.waitForTimeout(SETTLE)
      await shot('03b-lure-other')
    }
    await press(page, 'bundle-next')

    // 대조 장 — 나란히(겹치기 전)도 한 장
    await expect(page.getByTestId('bundle-overlay-go')).toBeVisible({ timeout: 30_000 })
    if (PREFIX) await shot('05a-contrast-apart')
    await press(page, 'bundle-overlay-go', 30_000)
    await expect(page.getByTestId('bundle-criterion')).toBeVisible()
    await page.waitForTimeout(SETTLE)
    await shot('05-contrast-page')
    await press(page, 'bundle-criterion-save')
    await press(page, 'bundle-to-transfer')

    // 전이 — 혼자
    await press(page, `judge-choice-${w.transfer.choice}`)
    const how3 = await pickSentence(page, w.transfer.sentence)
    await press(page, 'judge-submit')
    await expect(page.getByTestId('bundle-transfer-result')).toBeVisible({ timeout: 30_000 })
    await page.waitForTimeout(SETTLE)
    await shot('06-transfer-result')
    const outcome = await page.getByTestId('bundle-transfer').getAttribute('data-outcome')
    await press(page, 'bundle-finish-go')
    await expect(page.getByTestId('bundle-finish')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
    console.log(`[bundle-real] ${w.id} transfer=${outcome} prep=${prepState.join(',')} pick2=${how2} pickT=${how3} papers=${JSON.stringify(papers)}`)
  })
}
