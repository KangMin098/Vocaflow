// apps/web/tests/e2e/csat-hakpyeong-screens.spec.ts
//
// **학력평가(고1~3) 문항 화면 점검(S12 §1-1) — 평가원 문항과 같은 것이 나오는가를 문항마다 재서 표로 남긴다.**
// 학평 문항의 「판단 먼저」 는 개발 환경 스위치(`CSAT_JUDGE_FIRST_HAKPYEONG=1`) 뒤다 — 이 스펙은 그 스위치를 켠 서버에서 돈다.
//   실행: 서버 `CSAT_JUDGE_FIRST_HAKPYEONG=1 NEXT_DIST_DIR=.next-3115 npx next dev -p 3115`
//         PLAYWRIGHT_BASE_URL=http://localhost:3115 HP_SCREEN_OUT=<폴더> npx playwright test tests/e2e/csat-hakpyeong-screens.spec.ts
// 재는 것(문항마다): 열리는가 · 왼쪽 문제지(기기/개발 로컬 추출 · 크롭 · 없음) · 판단 먼저가 서는가 · 문장 막대 수 ·
//   「바로 해설 보기」 뒤 대조 판이 열리는가 · 더 깊이 장면 목록 · 근거 지도 · 화면 오류.
// 단언은 「깨지지 않는다」 까지만 한다(열림 · 대조 판 · 페이지 오류 0). 평가원과 다른 점은 결과 파일(`hakpyeong-screens.json`)로 낸다 — 다르다고 실패시키지 않는다.
// ⚠️ 개발 DB 에 **실제로 쓴다**(해설 열람이 노출 원장 · 극장 세션에 남는다 — 합성 계정). 분석 이벤트만 가로챈다.

import fs from 'node:fs'
import path from 'node:path'

import { expect, test, type BrowserContext } from '@playwright/test'

import { freshAccount } from './utils/fresh-account'
import { waitTheaterSettled } from './utils/judge-first'

const ITEMS: { slug: string; group: string }[] = [
  // 평가원(견줄 기준)
  { slug: 'M2706-20', group: 'kice' }, { slug: 'M2706-27', group: 'kice' }, { slug: 'M2706-38', group: 'kice' },
  // 고1 — 주장 · 안내문 · 빈칸(본문 추출 표시 불량) · 삽입 · 장문 제목
  { slug: 'H2609G1-20', group: 'g1' }, { slug: 'H2609G1-27', group: 'g1' }, { slug: 'H2609G1-31', group: 'g1' }, { slug: 'H2609G1-38', group: 'g1' }, { slug: 'H2609G1-41', group: 'g1' },
  // 고2 — 함축 · 도표(분석 없음) · 어법 · 순서 · 장문 제목
  { slug: 'H2609G2-21', group: 'g2' }, { slug: 'H2609G2-25', group: 'g2' }, { slug: 'H2609G2-29', group: 'g2' }, { slug: 'H2609G2-36', group: 'g2' }, { slug: 'H2609G2-41', group: 'g2' },
  // 고3 — 목적 · 제목 · 안내문 · 빈칸 · 장문 순서(오답 따라가기 재료가 실린 회차)
  { slug: 'H2607G3-18', group: 'g3' }, { slug: 'H2607G3-24', group: 'g3' }, { slug: 'H2607G3-27', group: 'g3' }, { slug: 'H2607G3-34', group: 'g3' }, { slug: 'H2607G3-43', group: 'g3' },
]
const OUT = process.env.HP_SCREEN_OUT ? path.resolve(process.env.HP_SCREEN_OUT) : null
const BASE = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3000'
let storage: Awaited<ReturnType<BrowserContext['storageState']>>

// 문항마다 따로 본다 — 한 문항이 실패해도 나머지를 계속 잰다(계정은 한 번만 만든다)
test.setTimeout(240_000)

test.beforeAll(async ({ browser }) => {
  const acc = await freshAccount(browser, 'hpscreen')
  storage = acc.storageState
  console.log(`[hakpyeong-screens] account ${acc.email}`)
})
// 문항마다 결과를 제 파일로 낸다(<폴더>/rows/<문항>.json) — 한 문항이 실패해 작업자가 다시 떠도 앞 문항의 결과가 남는다
const saveRow = (row: Record<string, unknown>) => {
  if (!OUT) return
  fs.mkdirSync(path.join(OUT, 'rows'), { recursive: true })
  fs.writeFileSync(path.join(OUT, 'rows', `${String(row.slug)}.json`), JSON.stringify(row, null, 1))
}

for (const it of ITEMS) {
  test(`${it.group} ${it.slug} — 화면이 깨지지 않고 열린다`, async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: storage, viewport: { width: 1440, height: 900 }, baseURL: BASE })
    await ctx.route('**/api/analytics/event', (route) => route.fulfill({ json: { ok: true } }))
    const page = await ctx.newPage()
    const errors: string[] = []
    const failed: string[] = []
    page.on('pageerror', (e) => errors.push(e.message.split('\n')[0].slice(0, 160)))
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().split('\n')[0].slice(0, 160)) })
    page.on('response', (r) => { if (r.status() >= 500) failed.push(`${r.status()} ${new URL(r.url()).pathname}`) })
    const res = await page.goto(`/csat/item/${it.slug}`, { waitUntil: 'domcontentloaded', timeout: 120_000 })
    const row: Record<string, unknown> = { slug: it.slug, group: it.group, http: res?.status() ?? null }
    const frame = page.getByTestId('workspace-frame')
    row.theater = await frame.first().waitFor({ state: 'visible', timeout: 60_000 }).then(() => true).catch(() => false)
    if (!row.theater) {
      // 극장이 서지 않는 문항(분석 없음 · 비공개) — 무엇이 보이는지만 적는다
      row.body = (await page.locator('main').first().innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 160)
      row.errors = errors
      if (OUT) await page.screenshot({ path: path.join(OUT, `${it.slug}.png`) }).catch(() => {})
      saveRow(row)
      await ctx.close()
      expect(errors.filter((e) => !/404|Failed to load resource/.test(e))).toEqual([])
      return
    }
    await waitTheaterSettled(page, 90_000)
    row.title = (await page.getByTestId('workspace-head').innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 80)
    // 왼쪽 문제지 — 추출본(문장 표시 가능) · 종이 그대로(크롭) · 없음
    const paper = page.getByTestId('item-paper')
    const crop = page.getByTestId('item-paper-crop')
    const missing = page.getByTestId('item-paper-missing')
    await paper.or(crop).or(missing).first().waitFor({ state: 'visible', timeout: 90_000 }).catch(() => {})
    row.paper = (await paper.isVisible().catch(() => false)) ? `text:${await paper.getAttribute('data-source')}` : (await crop.isVisible().catch(() => false)) ? 'crop' : (await missing.isVisible().catch(() => false)) ? 'missing' : 'none'
    if (row.paper && String(row.paper).startsWith('text')) row.paper_chars = (await paper.innerText().catch(() => '')).length
    // 판단 먼저
    const judge = page.getByTestId('judge-first')
    row.judge_first = await judge.isVisible().catch(() => false)
    row.judgment_tool = await page.getByTestId('judgment-tool-d').isVisible().catch(() => false)
    if (row.judge_first) {
      row.sentence_bars = await page.locator('[data-testid^="judge-sentence-"]').count()
      row.judge_hint_paper = await page.getByTestId('judge-hint').getAttribute('data-paper').catch(() => null)
      if ((row.sentence_bars as number) > 0) {
        await page.getByTestId('judge-sentence-0').click()
        row.paper_mark = await page.locator('[data-testid^="paper-mark"]').count()
        await page.getByTestId('judge-sentence-0').click()
      }
      await page.getByTestId('judge-skip').click()
    }
    // 판단 먼저가 서지 않는 문항 = 판단 도구(TypeJudgment)가 붙는 유형(학평의 순서 · 무관 · 요약 등) — 제 판단 경로를 가진다. 대조 판은 그 도구 뒤에 열린다
    row.flow = row.judge_first ? 'judge-first' : 'judgment-tool'
    const contrast = page.getByTestId('pane-contrast')
    row.contrast = row.judge_first ? await contrast.waitFor({ state: 'visible', timeout: 60_000 }).then(() => true).catch(() => false) : null
    if (row.contrast) row.contrast_chars = (await contrast.innerText().catch(() => '')).length
    // 더 깊이 장면 · 근거 지도
    const toggle = page.getByTestId('deeper-toggle')
    if (await toggle.isVisible().catch(() => false)) {
      if ((await toggle.getAttribute('aria-expanded')) !== 'true') await toggle.click()
      row.scenes = await page.locator('[data-testid="deeper-scene"]').evaluateAll((els) => els.map((e) => e.getAttribute('data-scene')))
    } else row.scenes = await page.locator('[data-testid="inquiry-dock"] [data-scene]').evaluateAll((els) => els.map((e) => e.getAttribute('data-scene')))
    row.map_withheld = await page.getByTestId('map-withheld').isVisible().catch(() => false)
    row.errors = errors
    row.failed = failed
    row.dock = await page.getByTestId('inquiry-dock').isVisible().catch(() => false)
    if (OUT) await page.screenshot({ path: path.join(OUT, `${it.slug}.png`) }).catch(() => {})
    saveRow(row)
    await ctx.close()
    if (row.judge_first) expect(row.contrast, `${it.slug}: 대조 판이 열리지 않는다`).toBe(true)
    else expect(row.dock, `${it.slug}: 장면 도크가 없다`).toBe(true)
    expect(failed, `${it.slug}: 서버 오류`).toEqual([])
  })
}
