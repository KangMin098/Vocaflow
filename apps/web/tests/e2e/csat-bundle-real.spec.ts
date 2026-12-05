// apps/web/tests/e2e/csat-bundle-real.spec.ts
//
// 기출 묶음 실서버 완주 — page.route 모의 없음. 채점 · 공개 · 강의 조각 · 대조 장 모두 실제 API 가 한다.
// 묶음 아홉(purpose · blank · insert · gist · irrelevant · grammar · order · imply · summary)을 키보드만으로 지나며 장면 6장씩을 docs/csat-learner/samples/<유형>/ 에 찍는다.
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
/** 시안 비교 캡처(지시문 6 §2) — SHOT_DIR=v6 이면 장면마다 움직임 중간 · 끝 두 장을 samples/<유형>/<SHOT_DIR>/ 에. WIDTH 로 폭(375 등) */
const SHOT_DIR = process.env.SHOT_DIR ?? ''
const WIDTH = Number(process.env.WIDTH ?? 1440)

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
  { id: 'blank-01', dir: 'blank', wrong: { choice: 1, tap: 2 }, transfer: { choice: 2, sentence: 6 } },
  // 삽입 전이 — 앞 고리 문장(5)을 짚는다: 묶음 허용 근거(acceptEvidence)로 「근거 같음」 이어야 한다(지시문 5 §3)
  { id: 'insert-01', dir: 'insert', wrong: { choice: 1, tap: 2 }, transfer: { choice: 3, sentence: 5 } },
  { id: 'gist-01', dir: 'gist', wrong: { choice: 2, tap: 2 }, transfer: { choice: 1, sentence: 6 } },
  { id: 'irrelevant-01', dir: 'irrelevant', wrong: { choice: 2, tap: 2 }, transfer: { choice: 4, sentence: 5 } },
  // 어법 — 근거를 밑줄로 짚는다(문장 번호는 그 밑줄의 문장)
  { id: 'grammar-01', dir: 'grammar', wrong: { choice: 1, tap: 1 }, transfer: { choice: 2, sentence: 2 } },
  // 순서 · 함축 · 요약(지시문 8 §2)
  { id: 'order-01', dir: 'order', wrong: { choice: 1, tap: 2 }, transfer: { choice: 4, sentence: 5 } },
  { id: 'imply-01', dir: 'imply', wrong: { choice: 1, tap: 6 }, transfer: { choice: 3, sentence: 9 } },
  { id: 'summary-01', dir: 'summary', wrong: { choice: 1, tap: 2 }, transfer: { choice: 2, sentence: 6 } },
  { id: 'vocab-01', dir: 'vocab', wrong: { choice: 1, tap: 4 }, transfer: { choice: 5, sentence: 6 } },
  { id: 'fact-01', dir: 'fact', wrong: { choice: 1, tap: 1 }, transfer: { choice: 5, sentence: 7 } },
  { id: 'claim-01', dir: 'claim', wrong: { choice: 1, tap: 3 }, transfer: { choice: 2, sentence: 7 } },
]
const ONLY = process.env.BUNDLES?.split(',').filter(Boolean) ?? null

async function press(page: Page, testId: string, timeout = 20_000) {
  const el = page.getByTestId(testId)
  await expect(el).toBeVisible({ timeout })
  await expect(el).toBeEnabled({ timeout })
  await el.focus()
  await page.keyboard.press('Enter')
}


/** 가져갈 한 줄 채우기(지시문 6 §5) — 조각을 차례로 눌러 빈 곳을 다 채운다(틀린 조각은 되돌아온다) */
async function fillTake(page: Page, scope: 'bundle-take' | 'bundle-recall', onFirstWrong?: () => Promise<void>) {
  const box = page.getByTestId(scope)
  await expect(box).toBeVisible({ timeout: 30_000 })
  const pieces = box.locator('[data-testid^="bundle-take-piece-"]')
  // 첫 조각은 늘 틀린 조각(bankOf) — 되돌아오는 장면을 한 번 본다
  await pieces.first().focus()
  await page.keyboard.press('Enter')
  if (onFirstWrong) await onFirstWrong()
  for (let round = 0; round < 4 && (await box.getAttribute('data-done')) !== 'true'; round++) {
    const n = await pieces.count()
    for (let k = 0; k < n && (await box.getAttribute('data-done')) !== 'true'; k++) {
      const b = pieces.nth(k)
      if (!(await b.isEnabled())) continue
      await b.focus()
      await page.keyboard.press('Enter')
    }
  }
  await expect(box).toHaveAttribute('data-done', 'true')
}

/** 장면을 모는 강의가 되묻기에서 멈춰 있으면 한 번 답하고 이어 간다(지시문 7 §2 — 강의가 장면 박자를 몬다) */
async function answerPauses(page: Page) {
  const ask = page.locator('section[data-mode="asking"] [data-testid$="-pause"]').first()
  if (!(await ask.count())) return
  const pick = ask.locator('button:not([disabled])').first()
  if (await pick.count()) {
    await pick.focus()
    await page.keyboard.press('Enter')
  }
  const go = page.locator('section[data-mode="answered"] [data-testid$="-continue"]').first()
  if (await go.count()) {
    await go.focus()
    await page.keyboard.press('Enter')
  }
}

/** 근거 문장 고르기 — 문제지가 열려 있으면 원문 문장을(주 경로), 아니면 번호 막대를 누른다 */
async function pickSentence(page: Page, n: number) {
  // 어법 — 밑줄 단추 중 그 문장에 놓인 첫 밑줄
  const under = page.getByTestId('judge-underline-pick')
  if (await under.count()) {
    const btn = under.locator('button')
    const labels = await btn.evaluateAll((xs) => xs.map((x) => x.getAttribute('aria-label') ?? ''))
    const i = labels.findIndex((l) => l.includes(`(${n + 1}번째 문장)`))
    expect(i, `밑줄 중 ${n + 1}번째 문장`).toBeGreaterThanOrEqual(0)
    await btn.nth(i).focus()
    await page.keyboard.press('Enter')
    return 'underline'
  }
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

for (const w of WALKS.filter((x) => !ONLY || ONLY.includes(x.id))) {
  test(`실서버 묶음 ${w.id} — 키보드만으로 완주하고 장면 6장을 찍는다`, async ({ page }) => {
    test.setTimeout(300_000)
    await page.setViewportSize({ width: WIDTH, height: WIDTH < 600 ? 812 : 900 })
    const papers: Record<string, string | null> = {}
    const shot = async (name: string) => {
      // 원문 곁판 상태(dev-local = 로컬 PDF 가 붙음 · device/없음)를 기록한다
      const p = page.getByTestId('item-paper')
      papers[name] = (await p.count()) ? await p.first().getAttribute('data-source') : null
      const drop = await page.getByTestId('bundle-paper').count()
      if (drop && papers[name] == null) papers[name] = 'no-pdf'
      await page.screenshot({ path: path.join(SAMPLES, w.dir, SHOT_DIR, `${PREFIX}${name}.png`), fullPage: true })
    }
    /** 장면 하나 — 움직임 중간 한 장, 끝(박자가 다 놓임) 한 장. 장면 요소만 찍는다 */
    const sceneShots = async (name: string, testId: string) => {
      if (!SHOT_DIR) {
        await page.waitForTimeout(SETTLE)
        return shot(name)
      }
      const el = page.getByTestId(testId).first()
      if (!(await el.count())) return shot(name) // 이 오답엔 짝 자료가 없다 — 글 공개만
      await expect(el).toBeVisible()
      await el.scrollIntoViewIfNeeded()
      await page.waitForTimeout(1_900)
      await el.screenshot({ path: path.join(SAMPLES, w.dir, SHOT_DIR, `${name}-mid.png`) })
      await expect(async () => {
        await answerPauses(page)
        const [b, n] = await el.evaluate((x) => [Number(x.getAttribute('data-beat')), Number(x.getAttribute('data-total'))])
        expect(b).toBeGreaterThanOrEqual(testId === 'bundle-overlay' ? 4 : n)
      }).toPass({ timeout: 120_000 })
      await page.waitForTimeout(1_200)
      await el.screenshot({ path: path.join(SAMPLES, w.dir, SHOT_DIR, `${name}-end.png`) })
    }

    await page.goto(`/csat/bundle/${w.id}`)
    await expect(page.getByTestId('bundle-flow')).toBeVisible({ timeout: 60_000 })
    // 시험지 준비 — 회차별 확인이 끝날 때까지(개발 서버는 로컬 문제지를 이때 한 번 읽는다)
    const prep = page.getByTestId('bundle-paper-prep')
    if (await prep.count()) await expect(prep).toHaveAttribute('data-busy', 'false', { timeout: 180_000 })
    const prepState = await page.locator('[data-testid^="bundle-paper-"][data-state]').evaluateAll((xs) => xs.map((x) => `${x.getAttribute('data-testid')}=${x.getAttribute('data-state')}`))
    await shot('01-start')

    // 처음 뜬 개발 서버 — 화면 스크립트가 붙기 전 누름은 무시된다. 반응이 올 때까지 다시 누른다
    await expect(async () => {
      if (!(await page.getByTestId('bundle-task-feedback').isVisible())) await press(page, 'bundle-task-1')
      await expect(page.getByTestId('bundle-task-feedback')).toBeVisible({ timeout: 10_000 })
    }).toPass({ timeout: 120_000 })
    await press(page, 'bundle-start')

    // 문항 1 — 같이 가는 길
    await expect(page.getByTestId('judge-first')).toBeVisible()
    await page.waitForTimeout(2_500) // 로컬 문제지 곁판이 뜨는 시간
    await shot('02-judge')
    // 개발 서버가 처음 뜬 직후엔 화면 스크립트가 붙기 전에 단추를 누를 수 있다 — 길이 열릴 때까지 다시 누른다
    // (첫 컴파일 reveal · judgment 가 30초를 넘기도 한다)
    await expect(async () => {
      if (!(await page.getByTestId('bundle-guided').isVisible())) {
        const btn = page.getByTestId('bundle-recommend-guided')
        if ((await btn.isVisible()) && (await btn.isEnabled())) {
          await btn.focus()
          await page.keyboard.press('Enter')
        }
      }
      await expect(page.getByTestId('bundle-guided')).toBeVisible({ timeout: 20_000 })
    }).toPass({ timeout: 120_000 })
    await press(page, 'bundle-lecture-start')
    await expect(page.getByTestId('bundle-lecture-pause')).toBeVisible({ timeout: 60_000 })
    await page.waitForTimeout(800)
    await shot('04-guided-pause')
    await press(page, 'bundle-guided-summary')
    await press(page, 'bundle-next')
    await fillTake(page, 'bundle-take')
    await press(page, 'bundle-take-next')

    // 문항 2 시작 — 한 줄을 먼저 떠올린다(한 곳만)
    await fillTake(page, 'bundle-recall')
    if (SHOT_DIR) await shot('07-recall')
    await press(page, 'bundle-recall-go')

    // 문항 2 — 오답 → 대조 길
    await press(page, `judge-choice-${w.wrong.choice}`)
    const how2 = await pickSentence(page, w.wrong.tap)
    await press(page, 'judge-confidence-unsure')
    await press(page, 'judge-submit')
    await expect(page.getByTestId('bundle-contrast-ask')).toBeVisible({ timeout: 30_000 })
    await press(page, `bundle-contrast-map-s${w.wrong.tap}`)
    await expect(page.getByTestId('bundle-contrast-reveal')).toBeVisible()
    await sceneShots('03-contrast-reveal', `bundle-lure-scene-${w.wrong.choice}`)
    if (SHOT_DIR) await shot('03-contrast-reveal-page')
    // 한 장면씩: 내 오답 어긋남 → 근거 → 정답 → (요청 시) 나머지 오답
    await press(page, 'bundle-scene-answer')
    await sceneShots('03a-answer-scene', 'bundle-transform')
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
    // 문항 끝 — 가져갈 한 줄: 틀린 조각이 되돌아오는 순간(중간) · 다 채운 뒤 세 층(끝)
    await fillTake(page, 'bundle-take', async () => {
      await page.waitForTimeout(500)
      if (SHOT_DIR) await page.getByTestId('bundle-take').screenshot({ path: path.join(SAMPLES, w.dir, SHOT_DIR, '08-take-mid.png') })
    })
    await page.waitForTimeout(900)
    if (SHOT_DIR) await page.getByTestId('bundle-take').screenshot({ path: path.join(SAMPLES, w.dir, SHOT_DIR, '08-take-end.png') })
    await press(page, 'bundle-take-next')

    // 대조 장 — 나란히(겹치기 전)도 한 장
    await expect(page.getByTestId('bundle-overlay-go')).toBeVisible({ timeout: 30_000 })
    if (PREFIX) await shot('05a-contrast-apart')
    await press(page, 'bundle-overlay-go', 30_000)
    await expect(page.getByTestId('bundle-criterion')).toBeVisible()
    await sceneShots('05-contrast-overlay', 'bundle-overlay')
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
    // 전이는 정답 + 근거 문장으로 판단한다 — 「근거 같음」(held)
    expect(outcome).toBe('held')
    await press(page, 'bundle-finish-go')
    await expect(page.getByTestId('bundle-finish')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
    console.log(`[bundle-real] ${w.id} transfer=${outcome} prep=${prepState.join(',')} pick2=${how2} pickT=${how3} papers=${JSON.stringify(papers)}`)
  })
}
