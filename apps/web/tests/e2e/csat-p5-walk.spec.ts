// apps/web/tests/e2e/csat-p5-walk.spec.ts
//
// P5 실서버 걷기(docs/csat-learner/P5_WALK.md) — page.route 모의 없음.
//   ① P4 새 묶음 다섯(purpose-02 · blank-05 · order-03 · grammar-02 · summary-02)의 첫 문항을 판단 → 장면 → 한 줄까지
//   ② 단독 문항 /csat/item/<slug>(M2109 · M2309 · M2509 · 2014A)를 판단 → 장면 → 한 줄 → 마침 + 묶음 링크
//   ③ /csat/dissect · ?item= 리다이렉트 ④ ?phase=delayed&src= 재확인이 새 과정으로 열림
//   모든 판단은 제출 전 응답 본문(문서 · RSC · API)에 answer · evidence · lureSpots · 강의 텍스트가 없는지 검사한다.
// 계정: 새 계정을 만들지 않는다 — 앞선 걷기가 남긴 로그인 상태 파일(P5_STATE, 기본 playwright-auth/.fresh-item-flow.json)을 쓴다.
// 실행: PLAYWRIGHT_BASE_URL=http://localhost:3047 pnpm exec playwright test tests/e2e/csat-p5-walk.spec.ts --workers=1
//   (개발 서버는 CSAT_BUNDLE_SAMPLES=1 로 띄운다)
import fs from 'node:fs'
import path from 'node:path'
import { test, expect, type Page } from '@playwright/test'

const CSAT = path.resolve(__dirname, '../../src/lib/csat')
const SHOTS = path.resolve(__dirname, '../../../../docs/csat-learner/samples/p5', process.env.SHOT_DIR ?? 'walk')
const WIDTH = Number(process.env.WIDTH ?? 1440)
const STATE = path.resolve(__dirname, '../..', process.env.P5_STATE ?? 'playwright-auth/.fresh-item-flow.json')

type Note = { evidence?: number[]; lureSpots?: Record<string, number[]> }
type ItemJson = { note?: Note & { lureHow?: Record<string, string> }; typeScene?: { content?: string }; case_line?: { cue?: string } }
const itemOf = (id: string): ItemJson | undefined => (JSON.parse(fs.readFileSync(path.join(CSAT, 'items', `${id.split('#')[0]}.json`), 'utf8')) as { items: Record<string, ItemJson> }).items[id]

/** 시나리오 고정값 — 정답 = 오답 자리(lureSpots)에 없는 선지 · 근거 = evidence 첫 문장 */
function keyOf(note: Note | undefined): { choice: number; sentence: number } {
  const wrong = Object.keys(note?.lureSpots ?? {}).map(Number)
  const choice = [1, 2, 3, 4, 5].find((c) => !wrong.includes(c))
  if (!choice || wrong.length !== 4 || !note?.evidence?.length) throw new Error('정답 · 근거를 정할 수 없다')
  return { choice, sentence: note.evidence[0] }
}

/** 강의 텍스트 탐침 — 묶음은 그 문항의 lureHow 까지 */
function probes(id: string, extra: Record<string, string> = {}): string[] {
  const it = itemOf(id)
  const texts = [it?.case_line?.cue, it?.typeScene?.content, ...Object.values(it?.note?.lureHow ?? {}), ...Object.values(extra)].filter((s): s is string => !!s && s.length >= 12)
  return texts.map((s) => s.slice(0, 20))
}

function leaksOf(bodies: { url: string; body: string }[], ps: string[]): string[] {
  const out: string[] = []
  for (const { url, body } of bodies) {
    if (/"answer"\s*:\s*\d/.test(body)) out.push(`${url} — answer 키`)
    if (/"correct(?:Choice)?"\s*:\s*\d/.test(body)) out.push(`${url} — correct 키`)
    if (/"evidence"\s*:\s*\[\s*\d/.test(body)) out.push(`${url} — evidence 번호`)
    if (/"(?:acceptEvidence|lureSpots|lureHow)"/.test(body)) out.push(`${url} — 근거 허용/오답 자리`)
    for (const p of ps) if (body.includes(p)) out.push(`${url} — 강의 텍스트 「${p}」`)
  }
  return out
}

function collect(page: Page) {
  const s = { submitted: false, bodies: [] as { url: string; body: string }[] }
  page.on('response', async (res) => {
    if (s.submitted) return
    const ct = res.headers()['content-type'] ?? ''
    if (!/json|text|x-component/.test(ct)) return
    try {
      s.bodies.push({ url: res.url(), body: await res.text() })
    } catch {
      /* 본문 없는 응답 */
    }
  })
  return s
}

async function press(page: Page, testId: string, timeout = 30_000) {
  const el = page.getByTestId(testId).first()
  await expect(el).toBeVisible({ timeout })
  await expect(el).toBeEnabled({ timeout })
  await el.focus()
  await page.keyboard.press('Enter')
}

async function pickSentence(page: Page, n: number) {
  const under = page.getByTestId('judge-underline-pick')
  const paperPick = page.getByTestId('judge-paper-pick')
  const bars = page.getByTestId(`judge-sentence-${n}`)
  await expect(under.or(paperPick).or(bars).first()).toBeVisible({ timeout: 60_000 })
  if (await under.count()) {
    const btn = under.locator('button')
    const labels = await btn.evaluateAll((xs) => xs.map((x) => x.getAttribute('aria-label') ?? ''))
    const i = Math.max(0, labels.findIndex((l) => l.includes(`(${n + 1}번째 문장)`)))
    await btn.nth(i).focus()
    await page.keyboard.press('Enter')
    return
  }
  if (await paperPick.count()) {
    const s = page.locator(`[data-testid="paper-sentence-pick"] button[data-sentence="${n + 1}"]`).first()
    await s.focus()
    await page.keyboard.press('Enter')
    return
  }
  await bars.focus()
  await page.keyboard.press('Enter')
}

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

/** 판단(제출 전 정답 보호 검사) → 장면 끝 박자 → 한 줄 채움 */
async function judgeSceneTake(page: Page, key: { choice: number; sentence: number }, col: ReturnType<typeof collect>, ps: string[], shot: (n: string) => Promise<unknown>) {
  await expect(page.getByTestId('judge-first')).toBeVisible({ timeout: 90_000 })
  await page.waitForTimeout(1_500)
  await shot('01-judge')
  await expect(async () => {
    await press(page, `judge-choice-${key.choice}`, 10_000)
    await expect(page.getByTestId(`judge-choice-${key.choice}`)).toHaveAttribute('aria-pressed', 'true', { timeout: 5_000 })
  }).toPass({ timeout: 120_000 })
  await pickSentence(page, key.sentence)
  const sure = page.getByTestId('judge-confidence-sure')
  if (await sure.count()) {
    await sure.focus()
    await page.keyboard.press('Enter')
  }
  expect(col.bodies.length, '제출 전 응답을 하나도 못 모았다').toBeGreaterThan(0)
  expect(leaksOf(col.bodies, ps), '제출 전 응답에 정답 · 근거 · 강의가 있다').toEqual([])
  col.submitted = true
  await press(page, 'judge-submit')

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
  await page.waitForTimeout(1_000)
  await shot('02-scene')
  await press(page, 'bundle-next')
  await fillTake(page)
  await page.waitForTimeout(600)
  await shot('03-take')
}

test.use({ storageState: STATE })
test.beforeAll(() => {
  if (!fs.existsSync(STATE)) throw new Error(`로그인 상태 파일 없음: ${path.basename(STATE)} — 새 계정은 만들지 않는다`)
})

const shooter = (page: Page, dir: string) => {
  fs.mkdirSync(path.join(SHOTS, dir), { recursive: true })
  return (name: string) => page.screenshot({ path: path.join(SHOTS, dir, `${name}.png`), fullPage: true })
}

// ① 새 묶음 — 첫 문항 판단 → 장면 → 한 줄
const BUNDLES = ['purpose-02', 'blank-05', 'order-03', 'grammar-02', 'summary-02'].filter((b) => !process.env.BUNDLES || process.env.BUNDLES.split(',').includes(b))
for (const id of BUNDLES) {
  test(`묶음 ${id} — 판단 → 장면 → 한 줄`, async ({ page }) => {
    test.setTimeout(300_000)
    await page.setViewportSize({ width: WIDTH, height: WIDTH < 600 ? 812 : 900 })
    const def = JSON.parse(fs.readFileSync(path.join(CSAT, 'bundles', `${id}.json`), 'utf8')) as { items: { id: string }[]; itemNotes: Record<string, Note & { lureHow?: Record<string, string> }> }
    const first = def.items[0].id
    const key = keyOf(def.itemNotes[first])
    const col = collect(page)
    const shot = shooter(page, id)

    const res = await page.goto(`/csat/bundle/${id}`)
    expect(res?.status()).toBe(200)
    expect(new URL(page.url()).pathname).toBe(`/csat/bundle/${id}`)
    await expect(page.getByTestId('bundle-flow')).toBeVisible({ timeout: 90_000 })
    const prep = page.getByTestId('bundle-paper-prep')
    if (await prep.count()) await expect(prep).toHaveAttribute('data-busy', 'false', { timeout: 180_000 })
    await shot('00-start')
    await expect(async () => {
      if (!(await page.getByTestId('bundle-task-feedback').isVisible())) await press(page, 'bundle-task-1', 10_000)
      await expect(page.getByTestId('bundle-task-feedback')).toBeVisible({ timeout: 10_000 })
    }).toPass({ timeout: 120_000 })
    if (await page.getByTestId('bundle-no-paper-go').isVisible()) await press(page, 'bundle-no-paper-go')
    await press(page, 'bundle-start')
    await expect(page.getByTestId('bundle-flow')).toHaveAttribute('data-stage', 'item0', { timeout: 30_000 })

    // 묶음 HTML/RSC 에 있으면 안 되는 그 묶음 전체의 lureHow
    const ps = def.items.flatMap((x) => probes(x.id, def.itemNotes[x.id]?.lureHow ?? {}))
    await judgeSceneTake(page, key, col, ps, shot)
  })
}

// ② 단독 문항 — 판단 → 장면 → 한 줄 → 마침 + 묶음 링크
const ITEMS: { id: string; slug: string }[] = [
  { id: 'M2109#18', slug: 'M2109-18' },
  { id: 'M2309#29', slug: 'M2309-29' },
  { id: 'M2509#23', slug: 'M2509-23' },
  { id: '2014A#36', slug: '2014A-36' },
].filter((x) => !process.env.ITEMS || process.env.ITEMS.split(',').includes(x.slug))
for (const w of ITEMS) {
  test(`단독 문항 ${w.slug} — 판단 → 장면 → 한 줄 → 마침`, async ({ page }) => {
    test.setTimeout(300_000)
    await page.setViewportSize({ width: WIDTH, height: WIDTH < 600 ? 812 : 900 })
    const col = collect(page)
    const shot = shooter(page, `item-${w.slug}`)
    const res = await page.goto(`/csat/item/${w.slug}`)
    expect(res?.status()).toBe(200)
    await expect(page.getByTestId('item-flow')).toBeVisible({ timeout: 90_000 })
    await expect(page.getByTestId('item-flow')).toHaveAttribute('data-stage', 'item0')
    await judgeSceneTake(page, keyOf(itemOf(w.id)?.note), col, probes(w.id), shot)
    await press(page, 'bundle-take-next')
    await expect(page.getByTestId('item-flow')).toHaveAttribute('data-stage', 'finish', { timeout: 30_000 })
    await expect(page.getByTestId('item-flow-finish')).toBeVisible()
    const link = page.getByTestId('item-flow-bundle-link')
    test.info().annotations.push({ type: 'bundle-link', description: (await link.count()) ? ((await link.getAttribute('href')) ?? '') : 'none' })
    await shot('04-finish')
  })
}

// ③ 옛 해부 → 새 과정 리다이렉트
test('/csat/dissect · ?item= 리다이렉트', async ({ page }) => {
  test.setTimeout(180_000)
  // 흐름 중 redirect 는 클라이언트 이동으로 끝날 수 있다 — 주소가 바뀔 때까지 기다린다
  await page.goto('/csat/dissect')
  await page.waitForURL((u) => u.pathname === '/csat/bundle', { timeout: 90_000 })
  await page.goto('/csat/dissect?item=2026-18')
  await page.waitForURL((u) => u.pathname === '/csat/item/2026-18', { timeout: 90_000 })
  await expect(page.getByTestId('item-flow')).toBeVisible({ timeout: 90_000 })
  await page.goto('/csat/dissect?item=..%2Fx')
  await page.waitForURL((u) => u.pathname === '/csat/bundle', { timeout: 90_000 })
})

// item-v1 이 등록된 문항이어야 새 과정이 열린다(items/flow.ts FILES)
const RECHECK = { id: process.env.RECHECK_ID ?? '2026#18', slug: process.env.RECHECK_SLUG ?? '2026-18', src: process.env.RECHECK_SRC ?? 'M2609-18' }
// ④ 재확인 — 새 과정이 한 줄을 가린 채 판단부터
test('재확인 ?phase=delayed&src= 가 새 과정으로 열린다', async ({ page }) => {
  test.setTimeout(300_000)
  await page.setViewportSize({ width: WIDTH, height: WIDTH < 600 ? 812 : 900 })
  const col = collect(page)
  await page.goto(`/csat/item/${RECHECK.slug}?phase=delayed&src=${RECHECK.src}`)
  const flow = page.getByTestId('item-flow')
  await expect(flow).toBeVisible({ timeout: 90_000 })
  await expect(flow).toHaveAttribute('data-recheck', 'true')
  await expect(page.getByTestId('judge-first')).toBeVisible({ timeout: 60_000 })
  await page.waitForTimeout(1_000)
  await shooter(page, 'recheck')('01-judge')
  expect(leaksOf(col.bodies, probes(RECHECK.id))).toEqual([])
})
