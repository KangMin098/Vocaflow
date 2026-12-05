// apps/web/tests/e2e/csat-item-flow.spec.ts
//
// 단독 문항 새 과정 실서버 완주(지시 10 · INBOX 즉시 18:35 §1) — page.route 모의 없음.
// `/csat/item/[slug]` 가 item-v1 자료로 「먼저 판단 → 근거가 정답이 되는 장면 → 가져갈 한 줄 → 마침」으로 열리는지 키보드만으로 걷는다.
// 정답 보호: 제출 전까지 받은 모든 응답 본문(문서 · RSC · API)에 정답 번호 · 근거 문장 번호 · 강의 텍스트가 없어야 한다.
// 필요한 것: 개발 서버(CSAT_BUNDLE_SAMPLES=1 · .env.local) · PLAYWRIGHT_BASE_URL · 새 합성 학습자 계정(utils/fresh-account).
//   WIDTH=375 SHOT_DIR=v10-375 로 좁은 폭을 따로 돌린다.
import fs from 'node:fs'
import path from 'node:path'
import { test, expect, type Page } from '@playwright/test'
import { freshAccount, type FreshAccount } from './utils/fresh-account'

const ITEMS_DIR = path.resolve(__dirname, '../../src/lib/csat/items')
const SHOTS = path.resolve(__dirname, '../../../../docs/csat-learner/samples/item', process.env.SHOT_DIR ?? 'v10')
const WIDTH = Number(process.env.WIDTH ?? 1440)

type Walk = { id: string; slug: string; dir: string; choice: number; sentence: number }
// 시나리오 고정값(정답 · 근거 문장 0부터) — 공개 화면 자료가 아니라 걷기용
const WALKS: Walk[] = [
  { id: '2026#18', slug: '2026-18', dir: 'purpose', choice: 2, sentence: 5 },
  { id: '2026#19', slug: '2026-19', dir: 'mood', choice: 1, sentence: 10 },
  { id: '2026#28', slug: '2026-28', dir: 'notice', choice: 4, sentence: 3 },
  { id: '2026#43', slug: '2026-43', dir: 'xorder', choice: 5, sentence: 9 },
]
const ONLY = process.env.ITEMS?.split(',').filter(Boolean) ?? null

/** 문항의 강의 텍스트 몇 줄 — 제출 전 응답에 나오면 안 된다 */
function lectureProbes(id: string): string[] {
  type It = { note?: { lureHow?: Record<string, string> }; typeScene?: { content?: string; pick?: string }; case_line?: { cue?: string } }
  const file = JSON.parse(fs.readFileSync(path.join(ITEMS_DIR, `${id.split('#')[0]}.json`), 'utf8')) as { items: Record<string, It> }
  const it = file.items[id]
  const texts = [it?.case_line?.cue, it?.typeScene?.content, ...Object.values(it?.note?.lureHow ?? {})].filter((s): s is string => !!s && s.length >= 12)
  if (!texts.length) throw new Error(`${id}: 강의 텍스트 탐침을 못 만들었다`)
  return texts.map((s) => s.slice(0, 20))
}

async function press(page: Page, testId: string, timeout = 30_000) {
  const el = page.getByTestId(testId).first()
  await expect(el).toBeVisible({ timeout })
  await expect(el).toBeEnabled({ timeout })
  await el.focus()
  await page.keyboard.press('Enter')
}

async function pickSentence(page: Page, n: number) {
  const paperPick = page.getByTestId('judge-paper-pick')
  const bars = page.getByTestId(`judge-sentence-${n}`)
  await expect(paperPick.or(bars).first()).toBeVisible({ timeout: 60_000 })
  if (await paperPick.count()) {
    const s = page.locator(`[data-testid="paper-sentence-pick"] button[data-sentence="${n + 1}"]`).first()
    await s.focus()
    await page.keyboard.press('Enter')
    return
  }
  await bars.focus()
  await page.keyboard.press('Enter')
}

/** 강의가 되묻기에서 멈춰 있으면 답하고 이어 간다 */
async function answerPauses(page: Page) {
  const ask = page.locator('section[data-mode="asking"] [data-testid$="-pause"]').first()
  if (await ask.count()) {
    const pick = ask.locator('button:not([disabled])').first()
    if (await pick.count()) {
      await pick.focus()
      await page.keyboard.press('Enter')
    }
  }
  const go = page.locator('section[data-mode="answered"] [data-testid$="-continue"]').first()
  if (await go.count()) {
    await go.focus()
    await page.keyboard.press('Enter')
  }
}

async function fillTake(page: Page) {
  const box = page.getByTestId('bundle-take')
  await expect(box).toBeVisible({ timeout: 30_000 })
  const pieces = box.locator('[data-testid^="bundle-take-piece-"]')
  for (let round = 0; round < 5 && (await box.getAttribute('data-done')) !== 'true'; round++) {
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

let account: FreshAccount['storageState'] | null = null
test.beforeAll(async ({ browser }) => {
  test.setTimeout(240_000)
  account = (await freshAccount(browser, 'item-flow')).storageState
})
test.use({ storageState: async ({}, use) => use(account ?? undefined) })

for (const w of WALKS.filter((x) => !ONLY || ONLY.includes(x.id))) {
  test(`단독 문항 ${w.id} — 판단 → 장면 → 한 줄 → 마침, 제출 전 정답 보호`, async ({ page }) => {
    test.setTimeout(300_000)
    await page.setViewportSize({ width: WIDTH, height: WIDTH < 600 ? 812 : 900 })
    fs.mkdirSync(SHOTS, { recursive: true })
    const shot = (name: string) => page.screenshot({ path: path.join(SHOTS, `${w.dir}-${name}.png`), fullPage: true })

    // 제출 전 응답 본문을 모은다
    let submitted = false
    const bodies: { url: string; body: string }[] = []
    page.on('response', async (res) => {
      if (submitted) return
      const ct = res.headers()['content-type'] ?? ''
      if (!/json|text|x-component/.test(ct)) return
      try {
        bodies.push({ url: res.url(), body: await res.text() })
      } catch {
        /* 본문 없는 응답 */
      }
    })

    await page.goto(`/csat/item/${w.slug}`)
    await expect(page.getByTestId('item-flow')).toBeVisible({ timeout: 90_000 })
    await expect(page.getByTestId('item-flow')).toHaveAttribute('data-stage', 'item0')
    await expect(page.getByTestId('judge-first')).toBeVisible({ timeout: 60_000 })
    await page.waitForTimeout(1_500)
    await shot('01-judge')

    // 먼저 판단 — 처음 뜬 개발 서버는 스크립트가 붙기 전 누름을 놓친다: 선택이 잡힐 때까지 다시 누른다
    await expect(async () => {
      await press(page, `judge-choice-${w.choice}`, 10_000)
      await expect(page.getByTestId(`judge-choice-${w.choice}`)).toHaveAttribute('aria-pressed', 'true', { timeout: 5_000 })
    }).toPass({ timeout: 120_000 })
    await pickSentence(page, w.sentence)
    const sure = page.getByTestId('judge-confidence-sure')
    if (await sure.count()) {
      await sure.focus()
      await page.keyboard.press('Enter')
    }

    // ── 정답 보호: 제출 전 응답 검사 ──
    const probes = lectureProbes(w.id)
    const leaks: string[] = []
    for (const { url, body } of bodies) {
      if (/"answer"\s*:\s*\d/.test(body)) leaks.push(`${url} — answer 키`)
      if (/"correct(?:Choice)?"\s*:\s*\d/.test(body)) leaks.push(`${url} — correct 키`)
      if (/"evidence"\s*:\s*\[\s*\d/.test(body)) leaks.push(`${url} — evidence 번호`)
      if (/"(?:acceptEvidence|lureSpots)"/.test(body)) leaks.push(`${url} — 근거 허용/오답 자리`)
      for (const p of probes) if (body.includes(p)) leaks.push(`${url} — 강의 텍스트 「${p}」`)
    }
    expect(leaks, `제출 전 응답에 정답 · 근거 · 강의가 있다`).toEqual([])
    expect(bodies.length, '제출 전 응답을 하나도 못 모았다').toBeGreaterThan(0)

    submitted = true
    await press(page, 'judge-submit')

    // 장면 — 근거가 정답이 되는 장면이 끝 박자까지 간다
    await expect(page.getByTestId('bundle-transform').or(page.getByTestId('bundle-scene-answer')).first()).toBeVisible({ timeout: 60_000 })
    if (await page.getByTestId('bundle-scene-answer').count()) await press(page, 'bundle-scene-answer')
    const scene = page.getByTestId('bundle-transform').first()
    await expect(scene).toBeVisible({ timeout: 30_000 })
    await scene.scrollIntoViewIfNeeded()
    await expect(async () => {
      await answerPauses(page)
      const [b, n] = await scene.evaluate((x) => [Number(x.getAttribute('data-beat')), Number(x.getAttribute('data-total'))])
      expect(b).toBeGreaterThanOrEqual(n)
    }).toPass({ timeout: 150_000 })
    await page.waitForTimeout(1_200)
    await shot('02-scene')

    // 가져갈 한 줄
    await press(page, 'bundle-next')
    await fillTake(page)
    await page.waitForTimeout(800)
    await shot('03-take')
    await press(page, 'bundle-take-next')

    // 마침
    await expect(page.getByTestId('item-flow')).toHaveAttribute('data-stage', 'finish', { timeout: 30_000 })
    await expect(page.getByTestId('item-flow-finish')).toBeVisible()
    await shot('04-finish')
  })
}
