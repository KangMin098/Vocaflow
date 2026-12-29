// apps/web/tests/e2e/work-f-walk-20261119.spec.ts
//
// **작업 F · 학습자 경로 검수(2026-11-19 · F1 §1-2) — 처음 온 학습자로 「목표까지」 를 걷는다.** 고치지 않고 찾아서 적는다.
//   새 합성 계정 둘(고1 기준 · 고3 · 수능 기준): 기준 → 응답지 입력 → 목표 → 계획(교재 넣기) → 첫 꼭지(교재 은행 꼭지 화면 · 실제로 풀기) → 2주 점검.
//   조작은 좁은 너비(390px)에서 한다. 화면마다 넓은 화면(1440)과 좁은 너비(390) 사진을 둘 다 찍고, 아래를 한 줄씩 남긴다(WORKF_WALK_LOG · JSON 줄):
//     ① 맨 위 「다음에 할 것」 한 줄(data-key · 문장 · 링크가 가리키는 곳이 화면에 있는가) · 첫 화면(접기 위)에 보이는 누를 것
//     ② 화면 글에 나온 낯선 말(칸 · 채울 칸 · 안정 · 흔들림 · 최소선 · 띠 · 원장 · 기준표 · 꼭지 …)의 수와, 같은 화면에 풀이가 있는가
//     ③ 가로 넘침 · 화면 밖 요소 · 44px 미만 누를 것(390)
//     ④ 콘솔 오류 · 실패 요청(4xx · 5xx)
//   390px 에서 누를 수 없으면(가려짐 · 화면 밖) 그 사실을 남기고 1440 에서 한 번 더 누른다 — 막힌 곳을 찾되 걷기는 끝까지 간다.
//
// 두 단계(2주 점검은 서버 시계를 옮겨야 보인다 — work-f-goal-loop 과 같은 방식):
//   1단계: CSAT_MAP_ENGINE=v5 CSAT_MAP_CELL_MIX=1 CSAT_MAP_BAND_FIT=1 CSAT_GOAL_TEST_NOW=<실제−15일> NEXT_DIST_DIR=.next-workf npx next dev -p 3150
//          WORKF_WALK_PHASE=p1 WORKF_WALK_DIR=D:/workspace/projects/_workspace-materials/work-f-data/f2/walk PLAYWRIGHT_BASE_URL=http://localhost:3150 npx playwright test tests/e2e/work-f-walk-20261119.spec.ts
//   2단계: 같은 스위치에서 CSAT_GOAL_TEST_NOW 만 빼고 다시 띄운 뒤 WORKF_WALK_PHASE=p2
// 스위치는 **로컬 개발 서버 환경 변수로만** 켠다(공개 아님 · 코드 기본값 · DB 공개 상태 무변경). 고1 기준을 걷기 위해 CSAT_GOAL_KICE3_ONLY 는 켜지 않는다.
// 학평 문항 화면(판단 먼저 스위치)은 켜지 않고 열지 않는다 — 이 걷기는 「분석할 문항」 링크가 있는지만 본다.
// ⚠️ 개발 DB 에 실제로 쓴다(합성 계정의 기준 · 응답지 · 목표 · 계획 · 교재 꼭지 기록). 분석 이벤트는 가로챈다.
// WORKF_WALK_PHASE 가 없으면 전부 건너뛴다 — 건너뜀은 통과가 아니다. 실제 학습 성과는 재지 않는다.

import fs from 'node:fs'
import path from 'node:path'

import { expect, test, type Browser, type Page } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'

import { freshAccount } from './utils/fresh-account'
import { BASE, KEYS, arrowSelect, axeViolations, daysAgo, inMonths, muteAnalytics, overflowCulprits, overflowX, realNow, sheetOf, typeDate, type Storage } from './work-f-helpers'

const PHASE = process.env.WORKF_WALK_PHASE
const DIR = process.env.WORKF_WALK_DIR || 'D:/workspace/projects/_workspace-materials/work-f-data/f2/walk'
const SHOTS = path.join(DIR, 'shots')
const LOG = path.join(DIR, `walk-${PHASE ?? 'none'}.jsonl`)
const WIDE = { width: 1440, height: 900 }
const NARROW = { width: 390, height: 844 }

type Basis = 'g1' | 'g2' | 'kice3'
const CFG: Record<Basis, { label: string; exam: string; wrong: number[]; grade: number }> = {
  // 중심 의미 · 빈칸 · 내용 일치 · 순서 문항을 고루 틀린 응답지 — 교재가 있는 칸과 없는 칸이 함께 채울 칸이 되게
  g1: { label: '고1 학력평가', exam: 'H2603G1', wrong: [20, 21, 22, 23, 24, 25, 26, 29, 31, 32, 33, 36, 37, 38], grade: 2 },
  kice3: { label: '고3 · 수능', exam: '2024', wrong: [20, 22, 23, 24, 25, 26, 29, 31, 32, 33, 36, 37, 38, 39], grade: 2 },
  // 미검증 메우기(2026-11-19 리드) — 고2 기준
  g2: { label: '고2 학력평가', exam: 'H2603G2', wrong: [20, 21, 22, 23, 24, 25, 26, 29, 31, 32, 33, 36, 37, 38], grade: 2 },
}
/** 공용 정답표(KEYS)에 없는 회차 — 2026년 3월 고2 학력평가 정답(1~45번 · csat-goal.spec.ts 와 같은 값) */
const LOCAL_KEYS: Record<string, string> = {
  H2603G2: '132522145223114145152422433443155445243135233',
  // 넷째 응답지용 고3 회차(개발 DB csat_dx_answer_key)
  '2023': '323423532121443151331125452425221532454114554',
  // 17단계 이웃 카드 걷기용 — 개발 DB csat_dx_answer_key 1~45번 전부(2026-11-21 · 듣기 임시값 1 을 실제 정답으로 — 다 맞힌 학습자가 70점이 되어 점수 도달이 안 보이던 것)
  H2606G1: '451323145441551234525131524443212132533133224',
  H2606G2: '531344535451122134131234434323122532552415455',
  H2609G2: '245352144431145553152212423453211344533114332',
}
const keyOf = (exam: string) => KEYS[exam] ?? LOCAL_KEYS[exam]

/** 화면 글에서 찾는 말 — 학습자가 처음 보면 낯설 수 있는 것(풀이가 같은 화면에 있는지 함께 본다) */
const TERMS = ['칸', '채울 칸', '필요 칸', '안정', '흔들림', '비어 있음', '자료 부족', '최소선', '띠', '원장', '기준표', '난도', '꼭지', '도달', '약한 칸', '확인할 칸', '문항 적음', '이웃', '규칙 B', '주기', '배분', '기초를 매일']
/** 풀이로 보는 문장 — 화면에 있으면 그 말은 「풀이 있음」 으로 친다 */
const GLOSS: Record<string, RegExp> = {
  칸: /칸은 문제 유형 하나와 난도 한 단계가 만나는 자리/,
  '채울 칸': /채울 칸은 목표 등급에 필요한데/,
  안정: /안정 = |안정은 /,
  흔들림: /흔들림 = |흔들림은 /,
  '비어 있음': /비어 있음 = /,
  '자료 부족': /자료 부족 = /,
  난도: /난도는 그 시험을 본 사람들의 오답률로/,
  꼭지: /꼭지는 |꼭지\(/,
}

interface Walk { basis: Basis; page: Page; errors: string[]; failed: string[]; step: number; blocked: string[] }

function writeLine(o: Record<string, unknown>) {
  fs.mkdirSync(DIR, { recursive: true })
  fs.appendFileSync(LOG, `${JSON.stringify(o)}\n`)
}

/** 화면 하나를 넓은 화면 · 좁은 너비로 보고 남긴다. 조작은 좁은 너비로 돌아와서 한다 */
async function look(w: Walk, id: string, note = '') {
  const { page } = w
  w.step += 1
  const tag = `${w.basis}-${String(w.step).padStart(2, '0')}-${id}`
  fs.mkdirSync(SHOTS, { recursive: true })
  const out: Record<string, unknown> = { phase: PHASE, basis: w.basis, step: w.step, id, url: new URL(page.url()).pathname + new URL(page.url()).hash, note, at: realNow().toISOString() }
  for (const [name, vp] of [['wide', WIDE], ['narrow', NARROW]] as const) {
    await page.setViewportSize(vp)
    await page.waitForTimeout(400)
    await page.screenshot({ path: path.join(SHOTS, `${tag}-${name}.png`), fullPage: true })
    const facts = await page.evaluate(({ vh, terms }) => {
      const main = document.querySelector('main') ?? document.body
      const text = (main as HTMLElement).innerText
      const visible = (el: Element) => { const r = (el as HTMLElement).getBoundingClientRect(); const s = getComputedStyle(el as HTMLElement); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' }
      const actions = Array.from(main.querySelectorAll('a[href], button, input[type="submit"]')).filter(visible)
      const aboveFold = actions.filter((el) => { const r = el.getBoundingClientRect(); return r.top + window.scrollY < vh }).map((el) => ((el as HTMLElement).innerText || (el as HTMLInputElement).value || el.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 40)).filter(Boolean)
      const small = Array.from(main.querySelectorAll('a[href], button, input, select, [role="radio"], [role="button"]')).filter(visible).filter((el) => {
        const r = el.getBoundingClientRect()
        // 글 안의 줄 링크(문장 속)는 따로 센다 — 여기서는 단추 · 입력만
        return el.tagName !== 'A' ? (r.height < 44 || r.width < 24) : false
      }).map((el) => `${el.tagName.toLowerCase()}${el.getAttribute('data-testid') ? `@${el.getAttribute('data-testid')}` : ''}:${Math.round(el.getBoundingClientRect().width)}x${Math.round(el.getBoundingClientRect().height)}`)
      const counts: Record<string, number> = {}
      for (const t of terms) { const n = text.split(t).length - 1; if (n > 0) counts[t] = n }
      const next = document.querySelector('[data-testid="next-step"]')
      const link = document.querySelector('[data-testid="next-step-link"]') as HTMLAnchorElement | null
      const href = link?.getAttribute('href') ?? null
      const target = href && href.startsWith('#') ? document.getElementById(href.slice(1)) : null
      return {
        aboveFold: aboveFold.slice(0, 12), aboveFoldCount: aboveFold.length,
        small: small.slice(0, 12), smallCount: small.length,
        terms: counts, text: text.slice(0, 20000),
        next: next ? { key: next.getAttribute('data-key'), says: (next as HTMLElement).innerText.replace(/\s+/g, ' ').trim(), href, targetExists: href ? (href.startsWith('#') ? target !== null : true) : null, targetVisible: target ? visible(target) : null } : null,
      }
    }, { vh: vp.height, terms: TERMS })
    const glossed = Object.keys(facts.terms).filter((t) => GLOSS[t]?.test(facts.text))
    const ox = await overflowX(page)
    out[name] = { overflowX: ox, culprits: ox > 0 ? await overflowCulprits(page) : [], aboveFold: facts.aboveFold, aboveFoldCount: facts.aboveFoldCount, small: facts.small, smallCount: facts.smallCount, terms: facts.terms, glossed, next: facts.next }
  }
  out.errors = w.errors.splice(0)
  out.failed = w.failed.splice(0)
  out.blocked = w.blocked.splice(0)
  try { out.axe = await axeViolations(page, 'main') } catch (e) { out.axe = [`axe 실패: ${String(e).slice(0, 80)}`] }
  writeLine(out)
  console.log(`[walk] ${tag} · next=${JSON.stringify((out.narrow as { next: unknown }).next)} · 390 넘침 ${(out.narrow as { overflowX: number }).overflowX} · 오류 ${(out.errors as string[]).length} · 실패 요청 ${(out.failed as string[]).length} · 막힘 ${(out.blocked as string[]).length}`)
  await page.setViewportSize(NARROW)
}

/** 좁은 너비에서 누른다 — 안 되면 막힘으로 남기고 넓은 화면에서 한 번 더 */
async function act(w: Walk, what: string, fn: () => Promise<void>) {
  await w.page.setViewportSize(NARROW)
  try {
    await fn()
  } catch (e) {
    const msg = (e instanceof Error ? e.message : String(e)).split(/\r?\n/)[0].slice(0, 200)
    w.blocked.push(`390 에서 「${what}」 못 함 — ${msg}`)
    await w.page.setViewportSize(WIDE)
    await fn()
    await w.page.setViewportSize(NARROW)
  }
}

async function openWalk(browser: Browser, basis: Basis, storage: Storage, url = '/csat/goal'): Promise<Walk & { close: () => Promise<void> }> {
  const ctx = await browser.newContext({ storageState: storage, viewport: NARROW, baseURL: BASE, locale: 'ko-KR', timezoneId: 'Asia/Seoul' })
  await muteAnalytics(ctx)
  const page = await ctx.newPage()
  const w: Walk = { basis, page, errors: [], failed: [], step: PHASE === 'p2' ? 20 : 0, blocked: [] }
  page.on('pageerror', (e) => w.errors.push(`pageerror ${String(e).slice(0, 200)}`))
  page.on('console', (m) => { if (m.type() === 'error') w.errors.push(m.text().slice(0, 200)) })
  page.on('response', (r) => { if (r.status() >= 400 && !r.url().includes('/api/analytics/')) w.failed.push(`${r.status()} ${r.request().method()} ${new URL(r.url()).pathname}`) })
  await page.goto(url, { waitUntil: 'load', timeout: 180_000 })
  await settle(page)
  return { ...w, close: () => ctx.close() }
}
/** 화면 전체가 「기록을 불러오지 못했어요」 로 바뀐 경우 — 사실로 남기고(PAGE_FAILS) 한 번 다시 연다(걷기는 이어 간다) */
const PAGE_FAILS: string[] = []
async function settle(page: Page) {
  const ok = page.getByTestId('goal-reach')
  const failed = page.getByRole('heading', { name: '기록을 불러오지 못했어요' })
  await ok.or(failed).first().waitFor({ timeout: 180_000 })
  if (await failed.isVisible().catch(() => false)) {
    const why = `「기록을 불러오지 못했어요」 화면(${new URL(page.url()).pathname}) — 다시 열기 단추 없음 · 다시 열어 이어 감`
    PAGE_FAILS.push(why)
    writeLine({ phase: PHASE, id: 'page-failed', url: page.url().replace(BASE, ''), why })
    await page.reload({ waitUntil: 'load' })
    await ok.waitFor({ timeout: 180_000 })
  }
}
async function reloadAfter(page: Page, fn: () => Promise<void>) {
  await Promise.all([page.waitForEvent('load', { timeout: 180_000 }), fn()])
  await settle(page)
}
const statePath = (basis: Basis) => path.join(DIR, 'state', `walk-${basis}.json`)

test.describe.configure({ mode: 'default' })
test.setTimeout(900_000)

/** 처음 온 학습자 한 바퀴 — 기준 → 응답지 → 목표 → 계획(교재) → 첫 꼭지. 1단계(시계 옮김)와 미검증 메우기(고2 · 실제 시각)가 같이 쓴다 */
async function firstWalk(browser: Browser, basis: Basis) {
    const cfg = CFG[basis]
    const acc = await freshAccount(browser, `wf-walk-${basis}`)
    console.log(`[walk] ${basis} 합성 계정 ${acc.email}`)
    const w = await openWalk(browser, basis, acc.storageState)
    const { page } = w
    await look(w, 'first-visit', '처음 들어온 화면 — 기준 고르기')
    // 처음 범위가 한 기준뿐이면(CSAT_GOAL_KICE3_ONLY) 고르는 칸이 없을 수 있다 — 있을 때만 고른다
    if (await page.getByTestId(`basis-${basis}`).count()) {
      await act(w, '기준 고르기', async () => { await page.getByTestId(`basis-${basis}`).check() })
      await act(w, '이 기준으로 보기', async () => { await reloadAfter(page, () => page.getByTestId('basis-save').click()) })
    }
    await look(w, 'basis-chosen', '기준을 고른 뒤 — 목표 · 응답지')

    // 응답지 먼저(지시의 순서: 응답지 입력 → 목표). 다음에 할 것이 목표를 가리켜도 응답지를 먼저 넣을 수 있는지 본다
    await act(w, '응답지 넣기 열기', async () => { await page.getByTestId('open-sheet').click({ timeout: 15_000 }) })
    await act(w, '회차 · 날짜 · 다 풀었음', async () => {
      await page.getByTestId('sheet-exam').selectOption(cfg.exam, { timeout: 15_000 })
      await page.getByTestId('sheet-date').fill(daysAgo(20))
      await page.getByTestId('sheet-finished-yes').check({ timeout: 15_000 })
    })
    await act(w, '한꺼번에 넣기 → 아래 칸에 채우기', async () => {
      await page.getByTestId('sheet-bulk').fill(sheetOf(keyOf(cfg.exam), cfg.wrong), { timeout: 15_000 })
      await page.getByTestId('sheet-bulk-fill').click({ timeout: 15_000 })
      await expect(page.getByTestId('sheet-progress')).toHaveText('45문항 중 45문항에 답을 넣었어요.')
    })
    await look(w, 'sheet-filled', '응답지 45문항을 넣고 저장 전')
    if (await page.getByTestId('sheet-go-save').isVisible().catch(() => false)) await act(w, '저장하러 가기', async () => { await page.getByTestId('sheet-go-save').click({ timeout: 15_000 }) })
    await act(w, '응답지 저장', async () => { await reloadAfter(page, () => page.getByTestId('sheet-save').click({ timeout: 15_000 })) })
    // 저장 전 확인(답 없음 · 같은 기록 · 밀림)이 뜨면 그대로 저장
    for (const id of ['sheet-blank-save', 'sheet-shift-save']) if (await page.getByTestId(id).isVisible().catch(() => false)) await act(w, id, async () => { await reloadAfter(page, () => page.getByTestId(id).click()) })
    await look(w, 'sheet-saved', '응답지를 저장한 뒤 — 목표 전')

    await act(w, '목표 넣기', async () => {
      await page.getByTestId('goal-grade').selectOption(String(cfg.grade), { timeout: 15_000 })
      await page.getByTestId('goal-date').fill(inMonths(5))
      await page.getByTestId('goal-hours').fill('6')
    })
    await act(w, '목표 저장', async () => { await reloadAfter(page, () => page.getByTestId('goal-save').click({ timeout: 15_000 })) })
    await look(w, 'goal-saved', '목표까지 넣은 뒤 — 지도 · 채울 칸 · 계획(저장 전)')

    // 계획 — 교재가 있는 첫 줄에 교재를 넣고 그대로 시작(다른 줄은 건드리지 않는다 — 처음 온 학습자가 할 법한 대로)
    const cells = await page.getByTestId('plan-line').evaluateAll((els) => els.map((e) => e.getAttribute('data-cell') ?? ''))
    let bankCell: string | null = null
    for (const c of cells) if (!bankCell && (await page.getByTestId(`plan-material-${c}`).getByTestId('bank-offer').count().catch(() => 0)) > 0) bankCell = c
    writeLine({ phase: PHASE, basis, id: 'plan-lines', cells, bankCell })
    if (bankCell) await act(w, `교재 넣기(${bankCell})`, async () => { await page.getByTestId(`plan-product-add-${bankCell}`).first().click({ timeout: 15_000 }) })
    await look(w, 'plan-before-save', `계획 저장 전 — 교재 넣은 칸 ${bankCell ?? '없음'}`)
    await act(w, '이 계획으로 시작', async () => {
      await page.getByTestId('plan-save').click({ timeout: 15_000 })
      await expect(page.getByTestId('goal-notice')).toContainText('계획을 저장했어요', { timeout: 120_000 })
    })
    await page.reload({ waitUntil: 'load' })
    await settle(page)
    await look(w, 'plan-saved', '계획을 시작한 뒤 — 이번 주에 할 것')

    // 첫 꼭지 — 「이번 주에 할 것」 의 [풀기]. 이번 주에 없으면 그 사실을 남긴다(처음 온 학습자는 다른 줄을 빼지 않는다)
    const open = page.getByTestId('week-lesson-open').first()
    const hasLesson = await open.isVisible().catch(() => false)
    writeLine({ phase: PHASE, basis, id: 'first-lesson-available', hasLesson, weekTasks: await page.getByTestId('week-tasks').isVisible().catch(() => false) })
    let lessonDone = false
    if (hasLesson) {
      await act(w, '풀기', async () => { await Promise.all([page.waitForURL(/\/csat\/goal\/lesson\//, { timeout: 180_000 }), open.click({ timeout: 15_000 })]) })
      await page.getByTestId('bank-lesson').waitFor({ timeout: 180_000 })
      await expect(page.getByTestId('bank-lesson-starting')).toHaveCount(0, { timeout: 60_000 })
      await look(w, 'lesson-open', '꼭지 화면 — 첫 문항')
      for (let i = 0; i < 6; i++) {
        if (await page.getByTestId('dcp-done-title').isVisible().catch(() => false)) break
        // 고를 것: 선지 · 밑줄 낱말 모두 role=radio(DcpItems) — 첫 보기를 고른다(맞고 틀림은 서버가 정한다)
        await act(w, `문항 ${i + 1} 답 고르기`, async () => { await page.getByRole('radio').first().click({ timeout: 15_000 }) })
        await act(w, `문항 ${i + 1} 제출`, async () => { await page.getByRole('button', { name: '제출' }).click({ timeout: 15_000 }) })
        await page.getByRole('button', { name: /^(다음|마치기|요약으로)$/ }).first().waitFor({ timeout: 60_000 })
        if (i === 0) await look(w, 'lesson-feedback', '첫 문항 제출 뒤 — 채점 · 해설')
        await act(w, `문항 ${i + 1} 다음`, async () => { await page.getByRole('button', { name: /^(다음|마치기)$/ }).first().click({ timeout: 15_000 }) })
      }
      await expect(page.getByTestId('bank-lesson-finished')).toBeVisible({ timeout: 60_000 })
      lessonDone = true
      await look(w, 'lesson-done', '꼭지를 마친 화면')
      await act(w, '학습지도로 돌아가기', async () => { await Promise.all([page.waitForURL(/\/csat\/goal(\?|#|$)/, { timeout: 180_000 }), page.getByTestId('dcp-back').click({ timeout: 15_000 })]) })
      await settle(page)
      await look(w, 'back-after-lesson', '꼭지를 마치고 돌아온 학습지도')
    }
    fs.mkdirSync(path.dirname(statePath(basis)), { recursive: true })
    fs.writeFileSync(statePath(basis), JSON.stringify({ email: acc.email, storage: acc.storageState, bankCell, lessonDone }))
    await w.close()
}

test.describe('1단계 — 처음 온 학습자(서버 시계 실제−15일)', () => {
  test.skip(PHASE !== 'p1', 'WORKF_WALK_PHASE=p1 로 시계를 옮긴 서버에서만 돈다(건너뜀은 통과가 아니다)')
  for (const basis of ['g1', 'kice3'] as const) {
    test(`${CFG[basis].label} — 기준 → 응답지 → 목표 → 계획 → 첫 꼭지`, async ({ browser }) => {
      await firstWalk(browser, basis)
    })
  }
})

test.describe('2단계 — 2주 뒤(실제 시각)', () => {
  test.skip(PHASE !== 'p2', 'WORKF_WALK_PHASE=p2 로 실제 시각 서버에서만 돈다(건너뜀은 통과가 아니다)')
  for (const basis of ['g1', 'kice3'] as const) {
    test(`${CFG[basis].label} — 2주 점검`, async ({ browser }) => {
      expect(fs.existsSync(statePath(basis)), '1단계 기록이 없다').toBe(true)
      const st = JSON.parse(fs.readFileSync(statePath(basis), 'utf8')) as { email: string; storage: Storage; bankCell: string | null; lessonDone: boolean }
      console.log(`[walk] ${basis} 이어 쓰는 합성 계정 ${st.email}`)
      const w = await openWalk(browser, basis, st.storage)
      const { page } = w
      await look(w, 'two-weeks-later', '2주 뒤 처음 연 화면')
      const link = page.getByTestId('next-step-link')
      if (await link.isVisible().catch(() => false)) {
        await act(w, '다음에 할 것 링크', async () => { await link.click({ timeout: 15_000 }) })
        await page.waitForTimeout(800)
        await page.screenshot({ path: path.join(SHOTS, `${basis}-${String(w.step + 1).padStart(2, '0')}-after-next-link-narrow-viewport.png`) })
        writeLine({ phase: PHASE, basis, id: 'after-next-link', url: page.url().replace(BASE, ''), viewportTopText: await page.evaluate(() => { const el = document.elementFromPoint(195, 120); return (el as HTMLElement | null)?.closest('section')?.querySelector('h2,h3')?.textContent ?? null }) })
      }
      await look(w, 'checkpoints', '2주 점검 — 고르기 전')
      const choice = page.getByTestId('proposals').first().locator('button').first()
      const ack = page.locator('[data-testid^="ack-"]').first()
      if (await choice.isVisible().catch(() => false)) await act(w, '점검 제안 하나 고르기', async () => { await choice.click({ timeout: 15_000 }); await expect(page.getByTestId('goal-notice')).toBeVisible({ timeout: 60_000 }) })
      else if (await ack.isVisible().catch(() => false)) await act(w, '확인했어요', async () => { await ack.click({ timeout: 15_000 }); await expect(page.getByTestId('goal-notice')).toBeVisible({ timeout: 60_000 }) })
      await look(w, 'checkpoint-chosen', '점검 하나를 고른 뒤')
      await page.reload({ waitUntil: 'load' })
      await settle(page)
      await look(w, 'after-checkpoints-reload', '점검을 고르고 다시 연 화면')
      // 남은 칸을 한꺼번에(「모으는 중인 n칸은 모두 같은 방법으로 이어 가기」) — 다 고르면 「이번 주에 할 것」 이 다시 나오는가
      const all = page.getByTestId('keep-all-collecting')
      if (await all.isVisible().catch(() => false)) {
        await act(w, '모으는 중인 칸 모두 이어 가기', async () => { await all.click({ timeout: 15_000 }); await expect(page.getByTestId('goal-notice')).toBeVisible({ timeout: 60_000 }) })
        await page.reload({ waitUntil: 'load' })
        await settle(page)
        writeLine({ phase: PHASE, basis, id: 'after-keep-all', next: await page.getByTestId('next-step').getAttribute('data-key').catch(() => null), weekTasks: await page.getByTestId('week-tasks').isVisible().catch(() => false), lessonOpen: await page.getByTestId('week-lesson-open').count(), checkpointsLeft: await page.getByTestId('checkpoint').count() })
        await look(w, 'after-keep-all', '남은 점검 칸을 모두 「같은 방법으로 이어 가기」 로 고른 뒤')
      }
      await w.close()
    })
  }
})

// ───────────── 꼭지 화면 확인(2026-11-19 리드 추가 · 좁은 너비 390) ─────────────
// 교재 풀이자들이 자료 꼴만 보고 짐작한 화면 위험을 실제 화면으로 가른다(확인됨 / 아님 / 미검증).
// 꼭지 화면은 계획 여부를 보지 않는다(bank_lesson_open = 열린 품목이면 열림) — 그래서 주소로 바로 연다. 화면 모양은 계획에서 [풀기] 로 연 것과 같다.
//   WORKF_WALK_PHASE=lessons(실제 시각 서버 · 엔진 스위치만 있으면 된다) · 결과는 walk-lessons.jsonl · shots/lesson-*.png
const LESSONS: { key: string; what: string; product: string; lesson: string }[] = [
  { key: 'vocab-g2-0739ae46', what: '어휘(고2)', product: '0739ae46-d57e-4135-83d5-c1c5bed1fc2b', lesson: '8c2e557a-391c-46b9-a484-f4d37ab94c93' },
  { key: 'vocab-kice3-9a7d4cb1', what: '어휘(고3)', product: '9a7d4cb1-1d17-4c1d-a0ce-fd878b4a4540', lesson: 'cac01e3a-7fee-497a-8104-68a62becac39' },
  { key: 'summary-g1-4f25e2c5', what: '요약(고1)', product: '4f25e2c5-eddc-4553-b6c8-ee2e2a056ec9', lesson: '190feec1-07c6-4953-962b-a01a81b26b6a' },
  { key: 'summary-kice3-725360be', what: '요약(고3)', product: '725360be-c307-4289-9e14-3f9eb994a773', lesson: 'f9106962-8d50-4428-bc85-f6acb8423512' },
  { key: 'implication-kice3-16e9bfcd', what: '함축(고3)', product: '16e9bfcd-7560-4e39-ae67-348b48883321', lesson: 'f6d82ea9-bb24-45e8-8c6e-55ba2373e07e' },
  { key: 'implication-g1-b6bfa792', what: '함축(고1)', product: 'b6bfa792-e355-4eff-8de8-9b67409b58bb', lesson: '4cb897f7-624b-4a31-a5fe-a1b1dfb72571' },
  { key: 'content-g1-ba67b29b', what: '내용 일치(고1)', product: 'ba67b29b-1542-44a8-a11e-3e5ee6dcbb27', lesson: 'f6e55429-3ee3-4932-85d8-a45d82ca95e1' },
  { key: 'content-g2-6a6d18f9', what: '내용 일치(고2)', product: '6a6d18f9-8a51-4784-b5b3-652af1413f60', lesson: '9b4ab47e-b10e-434f-b79b-f34f62c85cd8' },
  { key: 'content-kice3-e85462b2', what: '내용 일치(고3)', product: 'e85462b2-752a-4756-8be7-eed0438ce7a0', lesson: 'a7b06e2f-1ad6-4c5a-86e3-f284bf70d1aa' },
]

test.describe('꼭지 화면 확인(390)', () => {
  test.skip(PHASE !== 'lessons', 'WORKF_WALK_PHASE=lessons 서버에서만 돈다(건너뜀은 통과가 아니다)')
  test('어휘 · 요약 · 함축 · 내용 일치 꼭지 — 첫 문항 화면', async ({ browser }) => {
    const acc = await freshAccount(browser, 'wf-walk-lessons')
    console.log(`[walk] 꼭지 확인 합성 계정 ${acc.email}`)
    const ctx = await browser.newContext({ storageState: acc.storageState, viewport: NARROW, baseURL: BASE, locale: 'ko-KR', timezoneId: 'Asia/Seoul' })
    await muteAnalytics(ctx)
    const page = await ctx.newPage()
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(`pageerror ${String(e).slice(0, 200)}`))
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)) })
    page.on('response', (r) => { if (r.status() >= 400 && !r.url().includes('/api/analytics/')) errors.push(`${r.status()} ${new URL(r.url()).pathname}`) })
    fs.mkdirSync(SHOTS, { recursive: true })
    for (const l of LESSONS) {
      await page.goto(`/csat/goal/lesson/${l.product}/${l.lesson}`, { waitUntil: 'load', timeout: 180_000 })
      const opened = await page.getByTestId('bank-lesson').or(page.getByTestId('bank-lesson-unavailable')).first().waitFor({ timeout: 180_000 }).then(() => true).catch(() => false)
      if (!opened || (await page.getByTestId('bank-lesson-unavailable').isVisible().catch(() => false))) {
        writeLine({ phase: PHASE, id: 'lesson-check', key: l.key, what: l.what, opened: false, says: ((await page.locator('main').textContent().catch(() => '')) ?? '').slice(0, 200) })
        continue
      }
      await expect(page.getByTestId('bank-lesson-starting')).toHaveCount(0, { timeout: 60_000 })
      await page.getByRole('radio').first().waitFor({ timeout: 60_000 })
      await page.waitForTimeout(400)
      await page.screenshot({ path: path.join(SHOTS, `lesson-${l.key}-narrow.png`), fullPage: true })
      const facts = await page.evaluate(() => {
        const item = document.querySelector('[data-testid="dcp-item-start"]') ?? document.querySelector('section[aria-label]')
        const root = (item ?? document.body) as HTMLElement
        const stemEl = root.querySelector('p') as HTMLElement | null
        const stem = stemEl?.innerText.trim() ?? ''
        // 어휘: 번호(sup)와 밑줄 낱말(u)이 같은 줄에 붙어 있는가 · 지문이 문장마다 줄을 나누는가
        const sups = Array.from(root.querySelectorAll('sup'))
        const pairs = sups.map((s) => {
          const u = s.nextElementSibling as HTMLElement | null
          const a = s.getBoundingClientRect()
          const b = u?.getBoundingClientRect()
          return { label: s.textContent ?? '', word: u?.textContent ?? '', sameLine: !!b && Math.abs((a.top + a.bottom) / 2 - (b.top + b.bottom) / 2) < 14 && a.right <= b.left + 4, wordWraps: u ? u.getClientRects().length > 1 : false }
        })
        const passageP = sups[0]?.closest('p') ?? null
        let sentenceStarts: number[] = []
        let sentences = 0
        if (passageP) {
          const left = passageP.getBoundingClientRect().left + parseFloat(getComputedStyle(passageP).paddingLeft)
          const spans = Array.from(passageP.children) as HTMLElement[]
          sentences = spans.length
          sentenceStarts = spans.map((sp) => { const r = sp.getClientRects()[0]; return r ? Math.round(r.left - left) : -1 })
        }
        // 요약: 요약문 상자(점선 테두리)와 지문 상자 사이 · (A)(B) 자리가 따로 꾸며졌는가
        const ps = Array.from(root.querySelectorAll('p')) as HTMLElement[]
        const dashed = ps.find((p) => getComputedStyle(p).borderTopStyle === 'dashed')
        const passageBox = (Array.from(root.querySelectorAll('div')) as HTMLElement[]).find((d) => getComputedStyle(d).borderTopStyle === 'solid' && d.querySelector('p') && (d.innerText.length > 200)) ?? null
        const gap = dashed && passageBox ? Math.round(dashed.getBoundingClientRect().top - passageBox.getBoundingClientRect().bottom) : null
        const slotStyled = dashed ? Array.from(dashed.querySelectorAll('*')).some((e) => /\(A\)|\(B\)/.test(e.textContent ?? '')) : null
        // 함축: 지문 안 밑줄(u)
        const passageU = passageBox ? (Array.from(passageBox.querySelectorAll('u')) as HTMLElement[]).map((u) => u.innerText.slice(0, 60)) : []
        // 내용 일치: 발문의 「않는」 이 따로 강조되는가(발문 줄 안의 강조 요소)
        const emph = stemEl ? Array.from(stemEl.querySelectorAll('strong,b,em,u,mark,span')).filter((e) => /않/.test(e.textContent ?? '')).map((e) => `${e.tagName.toLowerCase()}:${e.textContent ?? ''}`) : []
        return {
          stem, stemWeight: stemEl ? getComputedStyle(stemEl).fontWeight : null,
          vocab: sups.length ? { markers: sups.length, pairs, sentences, sentenceStarts } : null,
          summary: dashed ? { text: dashed.innerText.slice(0, 220), gapPx: gap, slotStyled } : null,
          passageUnderline: passageU,
          stemEmphasis: emph,
          overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        }
      })
      writeLine({ phase: PHASE, id: 'lesson-check', key: l.key, what: l.what, opened: true, ...facts })
      console.log(`[walk] 꼭지 ${l.key} · 발문 「${facts.stem.slice(0, 40)}」 · 어휘 ${facts.vocab ? `${facts.vocab.markers}개 · 붙음 ${facts.vocab.pairs.filter((x) => x.sameLine).length}` : '-'} · 요약 상자 ${facts.summary ? `간격 ${facts.summary.gapPx}px` : '-'} · 지문 밑줄 ${facts.passageUnderline.length}`)
    }
    writeLine({ phase: PHASE, id: 'lesson-check-errors', errors })
    await ctx.close()
  })
})

// ───────────── 미검증 메우기(2026-11-19 리드 · 실제 시각 서버) ─────────────
//   WORKF_WALK_PHASE=gaps — ① 고2 기준 한 바퀴 ② 키보드만 한 바퀴(1440 · 포커스 표시) ③ 꼭지 채점 뒤 해설 화면(둘째 문항 포함 · 390 · 1440) ④ 「어떤 점이 어려웠나요?」 단추
//   ④ 의 기록은 테스트가 DB 를 읽지 않는다(서비스 키를 쓰지 않는다) — 계정 이메일로 DB 에서 따로 읽는다.

/** Tab 만 눌러 조건에 맞는 요소에 초점이 갈 때까지(testid 가 없는 꼭지 화면용). 닿은 요소의 글을 돌려준다 */
async function tabToSel(page: Page, test: (el: { tag: string; role: string | null; text: string; testid: string | null }) => boolean, max = 300): Promise<string> {
  for (let i = 0; i < max; i++) {
    const el = await page.evaluate(() => { const a = document.activeElement as HTMLElement | null; return a ? { tag: a.tagName.toLowerCase(), role: a.getAttribute('role'), text: (a.innerText || a.getAttribute('aria-label') || '').trim().slice(0, 60), testid: a.getAttribute('data-testid') } : null })
    if (el && test(el)) return el.text
    await page.keyboard.press('Tab')
  }
  throw new Error(`Tab ${max}번으로 원하는 요소에 닿지 못했다`)
}
/** 지금 초점이 있는 요소의 초점 표시(outline · box-shadow) */
const focusRing = (page: Page) => page.evaluate(() => {
  const a = document.activeElement as HTMLElement | null
  if (!a || a === document.body) return { testid: null, visible: false, how: 'body' }
  const st = getComputedStyle(a)
  const outline = st.outlineStyle !== 'none' && parseFloat(st.outlineWidth) > 0
  const shadow = st.boxShadow !== 'none' && st.boxShadow !== ''
  const r = a.getBoundingClientRect()
  return { testid: a.getAttribute('data-testid'), tag: a.tagName.toLowerCase(), text: (a.innerText || a.getAttribute('aria-label') || '').trim().slice(0, 40), visible: outline || shadow, how: outline ? `outline ${st.outlineStyle} ${st.outlineWidth} ${st.outlineColor}` : shadow ? `box-shadow ${st.boxShadow.slice(0, 80)}` : '없음', inView: r.bottom > 0 && r.top < window.innerHeight && r.width > 0 }
})

test.describe('미검증 메우기(실제 시각)', () => {
  test.skip(PHASE !== 'gaps', 'WORKF_WALK_PHASE=gaps 서버에서만 돈다(건너뜀은 통과가 아니다)')

  test('① 고2 기준 — 기준 → 응답지 → 목표 → 계획 → 첫 꼭지(390 조작 · 1440 · 390 사진)', async ({ browser }) => {
    await firstWalk(browser, 'g2')
  })

  test('② 키보드만 — 기준 → 응답지 → 목표 → 계획 저장 → 첫 꼭지 한 문항 제출(1440)', async ({ browser }) => {
    const acc = await freshAccount(browser, 'wf-walk-kbd')
    console.log(`[walk] 키보드 합성 계정 ${acc.email}`)
    const ctx = await browser.newContext({ storageState: acc.storageState, viewport: WIDE, baseURL: BASE, locale: 'ko-KR', timezoneId: 'Asia/Seoul' })
    await muteAnalytics(ctx)
    const page = await ctx.newPage()
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(`pageerror ${String(e).slice(0, 200)}`))
    page.on('response', (r) => { if (r.status() >= 400 && !r.url().includes('/api/analytics/')) errors.push(`${r.status()} ${new URL(r.url()).pathname}`) })
    await page.goto('/csat/goal', { waitUntil: 'load', timeout: 180_000 })
    await settle(page)
    const steps: Record<string, unknown>[] = []
    let n = 0
    /** 한 단계 — 키보드로 하고, 끝난 자리의 초점 표시를 남긴다. 실패하면 그 자리에서 멈춘 것으로 기록하고 걷기를 끝낸다 */
    const step = async (name: string, fn: () => Promise<void>, shoot = false) => {
      try {
        await fn()
        const ring = await focusRing(page)
        n += 1
        if (shoot) await page.screenshot({ path: path.join(SHOTS, `kbd-${String(n).padStart(2, '0')}-${name.replace(/[^a-z0-9-]/gi, '_').slice(0, 30)}.png`) })
        steps.push({ step: name, ok: true, ring })
        console.log(`[walk] 키보드 · ${name} · 초점 ${ring.visible ? '보임' : '안 보임'}(${ring.how}) ${ring.testid ?? ring.text ?? ''}`)
        return true
      } catch (e) {
        const msg = (e instanceof Error ? e.message : String(e)).split(/\r?\n/)[0].slice(0, 200)
        steps.push({ step: name, ok: false, msg, ring: await focusRing(page).catch(() => null) })
        console.log(`[walk] 키보드 · ${name} · 막힘 — ${msg}`)
        await page.screenshot({ path: path.join(SHOTS, `kbd-blocked-${name.replace(/[^a-z0-9-]/gi, '_').slice(0, 30)}.png`) }).catch(() => {})
        return false
      }
    }
    // Tab 을 몇 번 눌러 닿았는지 · 누르기 직전 그 요소의 초점 표시를 남긴다(Enter 뒤에는 화면이 다시 열려 초점이 문서 처음으로 가므로)
    const hops: Record<string, unknown>[] = []
    const tk = async (ids: string | string[], max = 200): Promise<string> => {
      const want = Array.isArray(ids) ? ids : [ids]
      for (let i = 0; i <= max; i++) {
        const at = await page.evaluate(() => (document.activeElement as HTMLElement | null)?.getAttribute('data-testid') ?? null)
        if (at && want.includes(at)) { hops.push({ to: at, tabs: i, ring: await focusRing(page) }); return at }
        await page.keyboard.press('Tab')
      }
      throw new Error(`Tab ${max}번으로 ${want.join(' / ')} 에 닿지 못했다`)
    }
    await page.locator('body').click({ position: { x: 1, y: 1 } }) // 마우스는 시작점 잡기에만(초점을 문서 맨 앞에 둔다)
    let ok = await step('basis-radio', async () => {
      await tk(['basis-g1', 'basis-g2', 'basis-kice3'])
      for (let i = 0; i < 4 && !(await page.getByTestId('basis-kice3').isChecked()); i++) await page.keyboard.press('ArrowDown')
      await expect(page.getByTestId('basis-kice3')).toBeChecked()
    }, true)
    if (ok) ok = await step('basis-save', async () => { await tk('basis-save'); await reloadAfter(page, () => page.keyboard.press('Enter')) })
    if (ok) ok = await step('open-sheet', async () => { await tk('open-sheet', 400); await page.keyboard.press('Enter'); await page.getByTestId('sheet-exam').waitFor() }, true)
    if (ok) ok = await step('sheet-exam', async () => { await tk('sheet-exam'); await arrowSelect(page, 'sheet-exam', '2024', 300) })
    if (ok) ok = await step('sheet-date', async () => { await tk('sheet-date'); expect(await typeDate(page, 'sheet-date', daysAgo(20)), '날짜를 키보드로 넣지 못함').toBe(true) })
    if (ok) ok = await step('sheet-finished', async () => { const at = await tk(['sheet-finished-yes', 'sheet-finished-no']); if (at === 'sheet-finished-no') await page.keyboard.press('ArrowUp'); await page.keyboard.press('Space'); await expect(page.getByTestId('sheet-finished-yes')).toBeChecked() })
    if (ok) ok = await step('sheet-45', async () => {
      await tk('sheet-1-1', 400)
      for (const d of sheetOf(keyOf('2024'), CFG.kice3.wrong)) { await page.keyboard.press(d, { delay: 30 }); await page.waitForTimeout(30) }
      await expect(page.getByTestId('sheet-progress')).toHaveText('45문항 중 45문항에 답을 넣었어요.')
    }, true)
    if (ok) ok = await step('sheet-save', async () => { await tk('sheet-save', 600); await reloadAfter(page, () => page.keyboard.press('Enter')) })
    if (ok) ok = await step('goal', async () => {
      await tk('goal-grade', 400); await arrowSelect(page, 'goal-grade', '2')
      await tk('goal-date'); expect(await typeDate(page, 'goal-date', inMonths(5)), '목표일을 키보드로 넣지 못함').toBe(true)
      await tk('goal-hours'); await page.keyboard.type('6')
      await tk('goal-save'); await reloadAfter(page, () => page.keyboard.press('Enter'))
    }, true)
    let bankCell: string | null = null
    if (ok) {
      const cells = await page.getByTestId('plan-line').evaluateAll((els) => els.map((e) => e.getAttribute('data-cell') ?? ''))
      for (const c of cells) if (!bankCell && (await page.getByTestId(`plan-material-${c}`).getByTestId('bank-offer').count().catch(() => 0)) > 0) bankCell = c
    }
    if (ok && bankCell) ok = await step('plan-product-add', async () => { await tk(`plan-product-add-${bankCell}`, 3000); await page.keyboard.press('Enter'); await expect(page.getByTestId(`plan-lessons-${bankCell}`)).toBeVisible() }, true)
    if (ok) ok = await step('plan-save', async () => { await tk('plan-save', 3000); await page.keyboard.press('Enter'); await expect(page.getByTestId('goal-notice')).toContainText('계획을 저장했어요', { timeout: 120_000 }) }, true)
    if (ok) { await page.reload({ waitUntil: 'load' }); await settle(page); await page.locator('body').click({ position: { x: 1, y: 1 } }) }
    if (ok) ok = await step('week-lesson-open', async () => { await tk('week-lesson-open', 3000); await Promise.all([page.waitForURL(/\/csat\/goal\/lesson\//, { timeout: 180_000 }), page.keyboard.press('Enter')]); await page.getByRole('radio').first().waitFor({ timeout: 180_000 }) }, true)
    if (ok) ok = await step('lesson-choice', async () => { await page.locator('body').click({ position: { x: 1, y: 1 } }); await tabToSel(page, (e) => e.role === 'radio'); await page.keyboard.press('Space'); await expect(page.locator('[role="radio"][aria-checked="true"]')).toHaveCount(1) }, true)
    if (ok) ok = await step('lesson-submit', async () => { await tabToSel(page, (e) => e.tag === 'button' && e.text === '제출', 60); hops.push({ to: '제출', ring: await focusRing(page) }); await page.screenshot({ path: path.join(SHOTS, 'kbd-submit-focused.png') }); await page.keyboard.press('Enter'); await page.getByRole('button', { name: /^(다음|마치기)$/ }).first().waitFor({ timeout: 60_000 }) }, true)
    // 제출 뒤 초점이 어디에 있고, 「다음」 까지 Tab 이 몇 번인가(제출 단추가 사라지면 초점이 문서 처음으로 갈 수 있다)
    if (ok) {
      const after = await focusRing(page)
      let tabs = -1
      for (let i = 0; i <= 200; i++) {
        const t = await page.evaluate(() => { const a = document.activeElement as HTMLElement | null; return a && a.tagName === 'BUTTON' ? (a.innerText || '').trim() : '' })
        if (/^(다음|마치기)/.test(t)) { tabs = i; break }
        await page.keyboard.press('Tab')
      }
      hops.push({ to: '제출 뒤 「다음」', afterSubmitFocus: after, tabs, ring: await focusRing(page) })
      await page.screenshot({ path: path.join(SHOTS, 'kbd-next-focused.png') })
    }
    writeLine({ phase: PHASE, id: 'keyboard', email: acc.email, bankCell, steps, hops, errors })
    await ctx.close()
  })

  test('③ · ④ 꼭지 채점 뒤 해설 화면(두 문항 · 390 · 1440) · 「어떤 점이 어려웠나요?」 단추', async ({ browser }) => {
    const acc = await freshAccount(browser, 'wf-walk-fb')
    console.log(`[walk] 해설 화면 합성 계정 ${acc.email}`)
    const ctx = await browser.newContext({ storageState: acc.storageState, viewport: NARROW, baseURL: BASE, locale: 'ko-KR', timezoneId: 'Asia/Seoul' })
    await muteAnalytics(ctx)
    const page = await ctx.newPage()
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(`pageerror ${String(e).slice(0, 200)}`))
    page.on('response', (r) => { if (r.status() >= 400 && !r.url().includes('/api/analytics/')) errors.push(`${r.status()} ${new URL(r.url()).pathname}`) })
    const picks = ['content-kice3-e85462b2', 'summary-g1-4f25e2c5', 'vocab-g2-0739ae46', 'implication-kice3-16e9bfcd']
    let causeTried = false
    for (const key of picks) {
      const l = LESSONS.find((x) => x.key === key)!
      await page.goto(`/csat/goal/lesson/${l.product}/${l.lesson}`, { waitUntil: 'load', timeout: 180_000 })
      await page.getByRole('radio').first().waitFor({ timeout: 180_000 })
      for (let i = 0; i < 2; i++) {
        // 첫 문항은 첫 보기 · 둘째는 둘째 보기(틀린 답에서 해설이 「왜 다른 선지가 아닌지」 를 말하는지도 보려고)
        await page.getByRole('radio').nth(i).click()
        await page.getByRole('button', { name: '제출' }).click()
        await page.getByRole('button', { name: /^(다음|마치기)$/ }).first().waitFor({ timeout: 60_000 })
        await page.waitForTimeout(500)
        const fb = page.getByTestId('dcp-item-start')
        const text = ((await fb.innerText().catch(() => '')) ?? '').replace(/\s+\n/g, '\n')
        const correct = await page.getByText(/정확해요/).first().isVisible().catch(() => false)
        const circled = [...new Set((text.match(/[①②③④⑤]/g) ?? []))]
        const out: Record<string, unknown> = { phase: PHASE, id: 'feedback', key, item: i + 1, correct, circled, mentionsOthers: /나머지|다른 선지|오답|선지는|일치하지|틀린/.test(text), text: text.slice(0, 1500) }
        for (const [name, vp] of [['wide', WIDE], ['narrow', NARROW]] as const) {
          await page.setViewportSize(vp)
          await page.waitForTimeout(300)
          await page.screenshot({ path: path.join(SHOTS, `fb-${key}-${i + 1}-${name}.png`), fullPage: true })
          out[`${name}OverflowX`] = await overflowX(page)
        }
        await page.setViewportSize(NARROW)
        try { out.axe = await axeViolations(page, 'main') } catch (e) { out.axe = [`axe 실패: ${String(e).slice(0, 80)}`] }
        // ④ 틀린 답의 해설 아래 「어떤 점이 어려웠나요?」 — 한 번 눌러 본다
        const chip = page.getByRole('button', { name: '단어를 몰랐어요' })
        if (!causeTried && !correct && (await chip.isVisible().catch(() => false))) {
          const before = await chip.getAttribute('aria-pressed').catch(() => null)
          const req = page.waitForRequest((r) => r.method() === 'POST', { timeout: 15_000 }).catch(() => null)
          await chip.click()
          const sent = await req
          await page.waitForTimeout(2_000)
          out.cause = { clicked: '단어를 몰랐어요', ariaPressedBefore: before, ariaPressedAfter: await chip.getAttribute('aria-pressed').catch(() => null), requestSent: sent ? `${sent.method()} ${new URL(sent.url()).pathname}` : null, failedShown: await page.getByTestId('dcp-cause-failed').isVisible().catch(() => false), at: realNow().toISOString() }
          causeTried = true
        }
        writeLine(out)
        console.log(`[walk] 해설 ${key} ${i + 1} · ${correct ? '정답' : '오답'} · 번호 ${circled.join('')} · 다른 선지 언급 ${out.mentionsOthers} · axe ${(out.axe as string[]).length} · 넘침 ${out.wideOverflowX}/${out.narrowOverflowX}${out.cause ? ` · 단추 ${JSON.stringify(out.cause)}` : ''}`)
        await page.getByRole('button', { name: /^(다음|마치기)$/ }).first().click()
      }
      await page.getByTestId('bank-lesson-finished').waitFor({ timeout: 60_000 }).catch(() => {})
    }
    writeLine({ phase: PHASE, id: 'feedback-account', email: acc.email, causeTried, errors })
    await ctx.close()
  })
})

// ───────────── 6단계 화면 확인(2026-11-19 · f3) ─────────────
// 서버는 시험용 중계(work-f-supa-proxy.mjs)를 거쳐 Supabase 에 닿는다 — NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:3160 로 두 단계 모두 띄운다
// (로그인 쿠키 이름이 주소에 따라 달라서 두 단계가 같은 주소여야 계정을 이어 쓸 수 있다). 스위치 파일이 없으면 중계는 그대로 전달만 한다.
//   f3p1: 서버 시계 실제−15일 — 고3·수능 계획 세운 학습자 준비(B-W1 재검수용) · 고2 키보드 한 바퀴(첫 꼭지 끝까지 · 학습지도로 돌아오기)
//   f3p2: 실제 시각 — B-W1 재검수(중계 스위치) · 고2 키보드 2주 점검 · 꼭지 상호작용(390 · 1440 키보드) · 사람 속도로 돌아온 뒤 남은 꼭지 수
//   WORKF_PROXY_FLAG(스위치 파일) · WORKF_PROXY_LOG(막은 요청 기록)는 중계와 같은 경로를 준다.
const PROXY_FLAG = process.env.WORKF_PROXY_FLAG || ''
const PROXY_LOG = process.env.WORKF_PROXY_LOG || ''
const flagOn = (mode: 'drop' | '500') => { if (PROXY_FLAG) fs.writeFileSync(PROXY_FLAG, mode) }
const flagOff = () => { if (PROXY_FLAG && fs.existsSync(PROXY_FLAG)) fs.unlinkSync(PROXY_FLAG) }
const blockedCount = () => (PROXY_LOG && fs.existsSync(PROXY_LOG) ? fs.readFileSync(PROXY_LOG, 'utf8').split('\n').filter(Boolean).length : 0)
const f3State = (name: string) => path.join(DIR, 'state', `f3-${name}.json`)

/** 키보드 걷기 도구 — Tab 수 · 누르기 전 초점 표시 · 단계별 성공/막힘을 모은다 */
function keyboardWalker(page: Page, tag: string) {
  const hops: Record<string, unknown>[] = []
  const steps: Record<string, unknown>[] = []
  let last = '(시작 전)'
  const tk = async (ids: string | string[], max = 200): Promise<string> => {
    const want = Array.isArray(ids) ? ids : [ids]
    for (let i = 0; i <= max; i++) {
      const at = await page.evaluate(() => (document.activeElement as HTMLElement | null)?.getAttribute('data-testid') ?? null)
      if (at && want.includes(at)) { hops.push({ to: at, tabs: i, ring: await focusRing(page) }); return at }
      await page.keyboard.press('Tab')
    }
    throw new Error(`Tab ${max}번으로 ${want.join(' / ')} 에 닿지 못했다`)
  }
  const tsel = async (name: string, test: (el: { tag: string; role: string | null; text: string; testid: string | null }) => boolean, max = 300) => {
    let tabs = 0
    for (; tabs <= max; tabs++) {
      const el = await page.evaluate(() => { const a = document.activeElement as HTMLElement | null; return a ? { tag: a.tagName.toLowerCase(), role: a.getAttribute('role'), text: (a.innerText || a.getAttribute('aria-label') || '').trim().slice(0, 60), testid: a.getAttribute('data-testid') } : null })
      if (el && test(el)) { hops.push({ to: name, tabs, ring: await focusRing(page) }); return }
      await page.keyboard.press('Tab')
    }
    throw new Error(`Tab ${max}번으로 「${name}」 에 닿지 못했다`)
  }
  const step = async (name: string, fn: () => Promise<void>) => {
    try {
      await fn()
      steps.push({ step: name, ok: true })
      last = name
      console.log(`[walk] ${tag} 키보드 · ${name} · 됨`)
      return true
    } catch (e) {
      const msg = (e instanceof Error ? e.message : String(e)).split(/\r?\n/)[0].slice(0, 200)
      steps.push({ step: name, ok: false, msg, ring: await focusRing(page).catch(() => null) })
      console.log(`[walk] ${tag} 키보드 · ${name} · 막힘 — ${msg}`)
      await page.screenshot({ path: path.join(SHOTS, `${tag}-kbd-blocked-${name.replace(/[^a-z0-9-]/gi, '_').slice(0, 30)}.png`) }).catch(() => {})
      return false
    }
  }
  return { tk, tsel, step, hops, steps, last: () => last }
}

/** 꼭지 한 문항을 키보드로 — 선지(Space) → 제출(Enter) → 다음/마치기(Enter) */
async function kbdLessonItem(page: Page, k: ReturnType<typeof keyboardWalker>, n: number) {
  await k.tsel(`문항 ${n} 선지`, (e) => e.role === 'radio')
  await page.keyboard.press('Space')
  await expect(page.locator('[role="radio"][aria-checked="true"]')).toHaveCount(1)
  await k.tsel(`문항 ${n} 제출`, (e) => e.tag === 'button' && e.text === '제출', 60)
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: /^(다음|마치기)/ }).first().waitFor({ timeout: 60_000 })
  await k.tsel(`문항 ${n} 다음`, (e) => e.tag === 'button' && /^(다음|마치기)/.test(e.text), 200)
  await page.keyboard.press('Enter')
}

test.describe('6단계 1 — 서버 시계 실제−15일(f3p1)', () => {
  test.skip(PHASE !== 'f3p1', 'WORKF_WALK_PHASE=f3p1 로 중계 · 시계를 옮긴 서버에서만 돈다(건너뜀은 통과가 아니다)')

  test('F3 준비 — 고3·수능 계획을 세운 학습자(B-W1 재검수용)', async ({ browser }) => {
    await firstWalk(browser, 'kice3')
  })

  test('F3 고2 키보드 — 기준 → 응답지 → 목표 → 계획 → 첫 꼭지 두 문항 → 학습지도로 돌아오기', async ({ browser }) => {
    const acc = await freshAccount(browser, 'wf-f3-g2kbd')
    console.log(`[walk] 고2 키보드 합성 계정 ${acc.email}`)
    const ctx = await browser.newContext({ storageState: acc.storageState, viewport: WIDE, baseURL: BASE, locale: 'ko-KR', timezoneId: 'Asia/Seoul' })
    await muteAnalytics(ctx)
    const page = await ctx.newPage()
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(`pageerror ${String(e).slice(0, 200)}`))
    page.on('response', (r) => { if (r.status() >= 400 && !r.url().includes('/api/analytics/')) errors.push(`${r.status()} ${new URL(r.url()).pathname}`) })
    await page.goto('/csat/goal', { waitUntil: 'load', timeout: 180_000 })
    await settle(page)
    const k = keyboardWalker(page, 'g2')
    await page.locator('body').click({ position: { x: 1, y: 1 } }) // 마우스는 시작점(문서 맨 앞) 한 번만
    let ok = await k.step('기준 고2', async () => { await k.tk(['basis-g1', 'basis-g2', 'basis-kice3']); for (let i = 0; i < 4 && !(await page.getByTestId('basis-g2').isChecked()); i++) await page.keyboard.press('ArrowDown'); await expect(page.getByTestId('basis-g2')).toBeChecked(); await k.tk('basis-save'); await reloadAfter(page, () => page.keyboard.press('Enter')) })
    if (ok) ok = await k.step('응답지', async () => {
      await k.tk('open-sheet', 400); await page.keyboard.press('Enter'); await page.getByTestId('sheet-exam').waitFor()
      await k.tk('sheet-exam'); await arrowSelect(page, 'sheet-exam', 'H2603G2', 300)
      await k.tk('sheet-date'); expect(await typeDate(page, 'sheet-date', daysAgo(20)), '날짜를 키보드로 넣지 못함').toBe(true)
      const at = await k.tk(['sheet-finished-yes', 'sheet-finished-no']); if (at === 'sheet-finished-no') await page.keyboard.press('ArrowUp'); await page.keyboard.press('Space')
      await k.tk('sheet-1-1', 400)
      for (const d of sheetOf(keyOf('H2603G2'), CFG.g2.wrong)) { await page.keyboard.press(d, { delay: 30 }); await page.waitForTimeout(30) }
      await expect(page.getByTestId('sheet-progress')).toHaveText('45문항 중 45문항에 답을 넣었어요.')
      await k.tk('sheet-save', 600); await reloadAfter(page, () => page.keyboard.press('Enter'))
    })
    if (ok) ok = await k.step('목표', async () => {
      await k.tk('goal-grade', 400); await arrowSelect(page, 'goal-grade', '2')
      await k.tk('goal-date'); expect(await typeDate(page, 'goal-date', inMonths(5)), '목표일을 키보드로 넣지 못함').toBe(true)
      await k.tk('goal-hours'); await page.keyboard.type('6')
      await k.tk('goal-save'); await reloadAfter(page, () => page.keyboard.press('Enter'))
    })
    let bankCell: string | null = null
    if (ok) for (const c of await page.getByTestId('plan-line').evaluateAll((els) => els.map((e) => e.getAttribute('data-cell') ?? ''))) if (!bankCell && (await page.getByTestId(`plan-material-${c}`).getByTestId('bank-offer').count().catch(() => 0)) > 0) bankCell = c
    if (ok && bankCell) ok = await k.step('교재 넣기 · 계획 시작', async () => {
      await k.tk(`plan-product-add-${bankCell}`, 3000); await page.keyboard.press('Enter'); await expect(page.getByTestId(`plan-lessons-${bankCell}`)).toBeVisible()
      await k.tk('plan-save', 3000); await page.keyboard.press('Enter'); await expect(page.getByTestId('goal-notice')).toContainText('계획을 저장했어요', { timeout: 120_000 })
      await page.reload({ waitUntil: 'load' }); await settle(page); await page.locator('body').click({ position: { x: 1, y: 1 } })
    })
    if (ok) ok = await k.step('풀기', async () => { await k.tk('week-lesson-open', 3000); await Promise.all([page.waitForURL(/\/csat\/goal\/lesson\//, { timeout: 180_000 }), page.keyboard.press('Enter')]); await page.getByRole('radio').first().waitFor({ timeout: 180_000 }) })
    if (ok) ok = await k.step('꼭지 1번', async () => { await page.locator('body').click({ position: { x: 1, y: 1 } }); await kbdLessonItem(page, k, 1) })
    if (ok) ok = await k.step('꼭지 2번 · 마치기', async () => { await kbdLessonItem(page, k, 2); await expect(page.getByTestId('bank-lesson-finished')).toBeVisible({ timeout: 60_000 }) })
    if (ok) ok = await k.step('학습지도로 돌아가기', async () => { await k.tsel('학습지도로 돌아가기', (e) => e.tag === 'a' && e.text.includes('학습지도로 돌아가기'), 60); await Promise.all([page.waitForURL(/\/csat\/goal(\?|#|$)/, { timeout: 180_000 }), page.keyboard.press('Enter')]); await settle(page) })
    await page.screenshot({ path: path.join(SHOTS, 'g2kbd-p1-last.png') })
    fs.mkdirSync(path.dirname(f3State('g2kbd')), { recursive: true })
    fs.writeFileSync(f3State('g2kbd'), JSON.stringify({ email: acc.email, storage: acc.storageState, bankCell }))
    writeLine({ phase: PHASE, id: 'g2-keyboard-p1', email: acc.email, bankCell, lastKeyboardPoint: k.last(), steps: k.steps, hops: k.hops, errors })
    await ctx.close()
  })
})

test.describe('6단계 2 — 실제 시각(f3p2)', () => {
  test.skip(PHASE !== 'f3p2', 'WORKF_WALK_PHASE=f3p2 로 중계를 거치는 실제 시각 서버에서만 돈다(건너뜀은 통과가 아니다)')

  test('F3-1 B-W1 재검수 — 교재 조회만 실패해도 학습지도가 남고, 다시 불러오기로 돌아오는가(1440)', async ({ browser }) => {
    expect(PROXY_FLAG, 'WORKF_PROXY_FLAG(중계 스위치 파일)를 준다').not.toBe('')
    const st = JSON.parse(fs.readFileSync(statePath('kice3'), 'utf8')) as { email: string; storage: Storage; bankCell: string | null }
    console.log(`[walk] B-W1 이어 쓰는 합성 계정 ${st.email} · 넣은 교재 칸 ${st.bankCell}`)
    const ctx = await browser.newContext({ storageState: st.storage, viewport: WIDE, baseURL: BASE, locale: 'ko-KR', timezoneId: 'Asia/Seoul' })
    await muteAnalytics(ctx)
    const page = await ctx.newPage()
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(`pageerror ${String(e).slice(0, 200)}`))
    const out: Record<string, unknown> = { phase: PHASE, id: 'bw1', email: st.email, bankCell: st.bankCell }
    const blocked0 = blockedCount()
    flagOn('drop')
    try {
      await page.goto('/csat/goal', { waitUntil: 'load', timeout: 180_000 })
      await page.getByTestId('goal-reach').or(page.getByRole('heading', { name: '기록을 불러오지 못했어요' })).first().waitFor({ timeout: 180_000 })
      out.wholePageFailed = await page.getByRole('heading', { name: '기록을 불러오지 못했어요' }).isVisible().catch(() => false)
      out.blockedOnLoad = blockedCount() - blocked0
      const seen = async (id: string) => (await page.getByTestId(id).count()) > 0 && (await page.getByTestId(id).first().isVisible().catch(() => false))
      out.remains = { cellMap: await seen('cell-map'), gap: await seen('gap'), plan: await seen('plan'), checkpoints: await seen('checkpoints'), nextStep: await page.getByTestId('next-step').getAttribute('data-key').catch(() => null) }
      out.failedBox = { box: await seen('bank-failed'), reload: await seen('bank-reload'), weekFailed: await seen('week-bank-failed'), gapFailed: await page.getByTestId('gap-bank-failed').count(), text: ((await page.getByTestId('bank-failed').textContent().catch(() => '')) ?? '').trim().slice(0, 200) }
      if (st.bankCell) out.pickedTitleKept = ((await page.getByTestId(`plan-material-${st.bankCell}`).textContent().catch(() => '')) ?? '').replace(/\s+/g, ' ').trim().slice(0, 160)
      await page.screenshot({ path: path.join(SHOTS, 'bw1-failed-top.png') })
      await page.screenshot({ path: path.join(SHOTS, 'bw1-failed-full.png'), fullPage: true })
      try { out.axe = await axeViolations(page, '[data-testid="bank-failed"]') } catch (e) { out.axe = [`axe 실패: ${String(e).slice(0, 80)}`] }
      // 키보드로 「교재 다시 불러오기」 에 닿는가 — 문서 맨 앞에서 Tab 만
      await page.locator('body').click({ position: { x: 1, y: 1 } })
      const k = keyboardWalker(page, 'bw1')
      out.keyboardReach = await k.step('교재 다시 불러오기에 닿기', async () => { await k.tk('bank-reload', 400) })
      out.reloadHop = k.hops[k.hops.length - 1] ?? null
      // 아직 실패 중에 누른다(이번에는 500) — 다시 실패한 한 줄
      flagOn('500')
      await page.keyboard.press('Enter')
      await page.getByTestId('bank-failed-again').waitFor({ timeout: 60_000 }).catch(() => {})
      out.againLine = ((await page.getByTestId('bank-failed-again').textContent().catch(() => '')) ?? '').trim()
      await page.screenshot({ path: path.join(SHOTS, 'bw1-failed-again.png') })
      // 회복시킨 뒤 다시 누른다(키보드 Enter) — 교재가 돌아오는가
      flagOff()
      await page.getByTestId('bank-reload').focus()
      await page.keyboard.press('Enter')
      await expect(page.getByTestId('bank-failed')).toHaveCount(0, { timeout: 120_000 }).catch(() => {})
      out.recovered = { failedGone: (await page.getByTestId('bank-failed').count()) === 0, offers: await page.getByTestId('bank-offer').count(), weekTasks: await seen('week-tasks'), weekPaused: await seen('week-paused'), pickedTitle: st.bankCell ? ((await page.getByTestId(`plan-material-${st.bankCell}`).textContent().catch(() => '')) ?? '').replace(/\s+/g, ' ').trim().slice(0, 120) : null, focusAfter: await focusRing(page) }
      await page.screenshot({ path: path.join(SHOTS, 'bw1-recovered-top.png') })
      out.blockedTotal = blockedCount() - blocked0
    } finally {
      flagOff()
    }
    out.errors = errors
    writeLine(out)
    console.log(`[walk] B-W1 ${JSON.stringify(out).slice(0, 900)}`)
    await ctx.close()
  })

  test('F3-2 고2 키보드 — 2주 점검 → 이번 주에 할 것 → 다음 꼭지 열기', async ({ browser }) => {
    const st = JSON.parse(fs.readFileSync(f3State('g2kbd'), 'utf8')) as { email: string; storage: Storage }
    console.log(`[walk] 고2 키보드 이어 쓰는 계정 ${st.email}`)
    const ctx = await browser.newContext({ storageState: st.storage, viewport: WIDE, baseURL: BASE, locale: 'ko-KR', timezoneId: 'Asia/Seoul' })
    await muteAnalytics(ctx)
    const page = await ctx.newPage()
    await page.goto('/csat/goal', { waitUntil: 'load', timeout: 180_000 })
    await settle(page)
    const k = keyboardWalker(page, 'g2p2')
    const before = { next: await page.getByTestId('next-step').getAttribute('data-key').catch(() => null), checkpoints: await page.getByTestId('checkpoint').count() }
    await page.locator('body').click({ position: { x: 1, y: 1 } })
    let ok = await k.step('다음에 할 것 링크', async () => { await k.tk('next-step-link', 60); await page.keyboard.press('Enter'); await page.waitForTimeout(500) })
    // 링크로 옮긴 뒤 초점이 점검 구역에 가는가(아니면 다시 문서 처음부터 Tab)
    const afterLink = await focusRing(page)
    if (ok) ok = await k.step('모으는 중인 칸 모두 이어 가기', async () => {
      const id = await k.tk(['keep-all-collecting', ...(await page.locator('[data-testid^="ack-"]').evaluateAll((els) => els.map((e) => e.getAttribute('data-testid') ?? '')))], 3000)
      await page.keyboard.press('Enter')
      await expect(page.getByTestId('goal-notice')).toBeVisible({ timeout: 240_000 })
      void id
    })
    if (ok) { await page.reload({ waitUntil: 'load' }); await settle(page); await page.locator('body').click({ position: { x: 1, y: 1 } }) }
    const mid = { next: await page.getByTestId('next-step').getAttribute('data-key').catch(() => null), checkpoints: await page.getByTestId('checkpoint').count(), weekTasks: await page.getByTestId('week-tasks').isVisible().catch(() => false) }
    // 아직 남은 점검이 있으면 하나씩(제안 첫 단추) 키보드로
    for (let i = 0; ok && i < 15 && (await page.getByTestId('checkpoint').count()) > 0; i++) {
      ok = await k.step(`점검 하나 고르기 ${i + 1}`, async () => {
        await k.tsel('점검 제안 단추', (e) => e.tag === 'button' && !!e.testid && /^(propose-|ack-)/.test(e.testid), 3000)
        await page.keyboard.press('Enter')
        await expect(page.getByTestId('goal-notice')).toBeVisible({ timeout: 60_000 })
        await page.reload({ waitUntil: 'load' }); await settle(page); await page.locator('body').click({ position: { x: 1, y: 1 } })
      })
    }
    if (ok) ok = await k.step('다음 꼭지 풀기', async () => { await k.tk('week-lesson-open', 3000); await Promise.all([page.waitForURL(/\/csat\/goal\/lesson\//, { timeout: 180_000 }), page.keyboard.press('Enter')]); await page.getByRole('radio').first().waitFor({ timeout: 180_000 }) })
    await page.screenshot({ path: path.join(SHOTS, 'g2kbd-p2-last.png') })
    writeLine({ phase: PHASE, id: 'g2-keyboard-p2', email: st.email, before, afterLink, mid, lastKeyboardPoint: k.last(), steps: k.steps, hops: k.hops })
    await ctx.close()
  })

  test('F3-3 꼭지 상호작용 — 본문 문장 짚기 · 다른 선지 하나와 견주어 보기(390 마우스 · 1440 키보드)', async ({ browser }) => {
    const acc = await freshAccount(browser, 'wf-f3-inter')
    console.log(`[walk] 꼭지 상호작용 합성 계정 ${acc.email}`)
    const l = LESSONS.find((x) => x.key === 'summary-g1-4f25e2c5')!
    const ctx = await browser.newContext({ storageState: acc.storageState, viewport: NARROW, baseURL: BASE, locale: 'ko-KR', timezoneId: 'Asia/Seoul' })
    await muteAnalytics(ctx)
    const page = await ctx.newPage()
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(`pageerror ${String(e).slice(0, 200)}`))
    await page.goto(`/csat/goal/lesson/${l.product}/${l.lesson}`, { waitUntil: 'load', timeout: 180_000 })
    await page.getByRole('radio').first().waitFor({ timeout: 180_000 })
    const shot = async (name: string) => { await page.screenshot({ path: path.join(SHOTS, `inter-${name}.png`), fullPage: true }) }
    const state = async () => ({
      evidence: await page.getByTestId('meaning-evidence').isVisible().catch(() => false),
      pickedCompare: await page.getByTestId('meaning-evidence-compare').isVisible().catch(() => false),
      compareToggle: await page.getByTestId('meaning-compare-toggle').isVisible().catch(() => false),
      compareTask: await page.getByTestId('meaning-compare-task').isVisible().catch(() => false),
      compareResult: await page.getByTestId('meaning-compare-result').isVisible().catch(() => false),
      after: ((await page.getByTestId('meaning-compare').innerText().catch(() => '')) ?? '').replace(/\s+/g, ' ').slice(-400),
      overflowX: await overflowX(page),
    })
    // 390 · 마우스 — 1번 문항: 오답(첫 보기) → 본문 문장 짚기 → 견주기
    await page.getByRole('radio').first().click(); await page.getByRole('button', { name: '제출' }).click()
    await page.getByTestId('meaning-evidence').waitFor({ timeout: 60_000 }).catch(() => {})
    const m: Record<string, unknown> = { s0: await state() }
    await shot('390-1-feedback')
    await page.getByTestId('meaning-evidence-list').locator('button').nth(1).click()
    m.s1 = await state(); await shot('390-2-evidence-picked')
    await page.getByTestId('meaning-compare-toggle').click()
    m.s2 = await state(); await shot('390-3-compare-open')
    await page.locator('[aria-label="견줄 선택지"] button').first().click()
    m.s3 = await state()
    await page.getByTestId('meaning-compare-list').locator('button').nth(2).click()
    m.s4 = await state(); await shot('390-4-compare-result')
    try { m.axe = await axeViolations(page, '[data-testid="meaning-evidence"], [data-testid="meaning-compare"]') } catch (e) { m.axe = [`axe 실패: ${String(e).slice(0, 80)}`] }
    // 1440 · 키보드 — 2번 문항
    await page.getByRole('button', { name: /^(다음|마치기)/ }).first().click()
    await page.setViewportSize(WIDE)
    await page.getByRole('radio').first().waitFor({ timeout: 60_000 })
    const k = keyboardWalker(page, 'inter')
    await page.locator('body').click({ position: { x: 1, y: 1 } })
    let ok = await k.step('2번 선지 · 제출', async () => {
      await k.tsel('선지', (e) => e.role === 'radio'); await page.keyboard.press('Space')
      await k.tsel('제출', (e) => e.tag === 'button' && e.text === '제출', 60); await page.keyboard.press('Enter')
      await page.getByTestId('meaning-evidence').waitFor({ timeout: 60_000 })
    })
    const kb: Record<string, unknown> = {}
    if (ok) ok = await k.step('본문 문장 짚기(Enter)', async () => {
      let tabs = 0
      for (; tabs < 200; tabs++) { if (await page.evaluate(() => !!document.activeElement?.closest('[data-testid="meaning-evidence-list"]'))) break; await page.keyboard.press('Tab') }
      k.hops.push({ to: '근거 문장 후보(첫 문장)', tabs, ring: await focusRing(page) })
      await page.keyboard.press('Enter'); await expect(page.getByTestId('meaning-evidence-compare')).toBeVisible()
    })
    kb.afterPick = await state()
    if (ok) ok = await k.step('견주어 보기 열기', async () => { await k.tk('meaning-compare-toggle', 200); await page.keyboard.press('Enter'); await expect(page.locator('[aria-label="견줄 선택지"]')).toBeVisible() })
    if (ok) ok = await k.step('견줄 선택지 고르기', async () => { await page.keyboard.press('Tab'); await page.keyboard.press('Enter'); await expect(page.getByTestId('meaning-compare-task')).toBeVisible() })
    if (ok) ok = await k.step('견주기 근거 문장 고르기', async () => {
      // 견주기 목록의 첫 문장까지 Tab
      for (let i = 0; i < 40; i++) { if (await page.evaluate(() => !!document.activeElement?.closest('[data-testid="meaning-compare-list"]'))) break; await page.keyboard.press('Tab') }
      await page.keyboard.press('Enter'); await expect(page.getByTestId('meaning-compare-result')).toBeVisible()
    })
    kb.afterCompare = await state()
    await page.screenshot({ path: path.join(SHOTS, 'inter-1440-kbd-compare-result.png'), fullPage: true })
    writeLine({ phase: PHASE, id: 'interaction', email: acc.email, mouse390: m, keyboard1440: { steps: k.steps, hops: k.hops, ...kb, last: k.last() }, errors })
    await ctx.close()
  })

  test('F3-4 사람 속도로 꼭지를 풀고 돌아왔을 때 남은 꼭지 수(B-W20)', async ({ browser }) => {
    test.setTimeout(1_200_000)
    const acc = await freshAccount(browser, 'wf-f3-speed')
    console.log(`[walk] 사람 속도 합성 계정 ${acc.email}`)
    const w = await openWalk(browser, 'kice3', acc.storageState)
    const { page } = w
    await page.setViewportSize(WIDE)
    // 준비(마우스) — 고3·수능 · 응답지 · 목표 · 교재 넣기 · 계획 시작
    await page.getByTestId('basis-kice3').check(); await reloadAfter(page, () => page.getByTestId('basis-save').click())
    await page.getByTestId('open-sheet').click(); await page.getByTestId('sheet-exam').selectOption('2024'); await page.getByTestId('sheet-date').fill(daysAgo(20)); await page.getByTestId('sheet-finished-yes').check()
    await page.getByTestId('sheet-bulk').fill(sheetOf(keyOf('2024'), CFG.kice3.wrong)); await page.getByTestId('sheet-bulk-fill').click()
    await reloadAfter(page, () => page.getByTestId('sheet-save').click())
    await page.getByTestId('goal-grade').selectOption('2'); await page.getByTestId('goal-date').fill(inMonths(5)); await page.getByTestId('goal-hours').fill('6')
    await reloadAfter(page, () => page.getByTestId('goal-save').click())
    let bankCell: string | null = null
    for (const c of await page.getByTestId('plan-line').evaluateAll((els) => els.map((e) => e.getAttribute('data-cell') ?? ''))) if (!bankCell && (await page.getByTestId(`plan-material-${c}`).getByTestId('bank-offer').count().catch(() => 0)) > 0) bankCell = c
    await page.getByTestId(`plan-product-add-${bankCell}`).first().click()
    await page.getByTestId('plan-save').click(); await expect(page.getByTestId('goal-notice')).toContainText('계획을 저장했어요', { timeout: 120_000 })
    await page.reload({ waitUntil: 'load' }); await settle(page)
    const read = async () => ({ next: ((await page.getByTestId('next-step').textContent().catch(() => '')) ?? '').replace(/\s+/g, ' ').trim().slice(0, 120), week: ((await page.getByTestId('week-tasks').locator('[data-kind="bank"]').first().textContent().catch(() => '')) ?? '').replace(/\s+/g, ' ').trim().slice(0, 140) })
    const rows: Record<string, unknown>[] = [{ when: '시작', ...(await read()) }]
    /** 꼭지 하나 — 각 동작 사이에 pause 밀리초를 쉰다. 학습지도 → 꼭지(Link) → 학습지도(Link) 의 걸린 시간을 남긴다 */
    const lesson = async (label: string, pause: number) => {
      const t0 = realNow().getTime()
      await Promise.all([page.waitForURL(/\/csat\/goal\/lesson\//, { timeout: 180_000 }), page.getByTestId('week-lesson-open').first().click()])
      await page.getByRole('radio').first().waitFor({ timeout: 180_000 })
      for (let i = 0; i < 2; i++) {
        await page.waitForTimeout(pause); await page.getByRole('radio').first().click()
        await page.waitForTimeout(pause); await page.getByRole('button', { name: '제출' }).click()
        await page.getByRole('button', { name: /^(다음|마치기)/ }).first().waitFor({ timeout: 60_000 })
        await page.waitForTimeout(pause); await page.getByRole('button', { name: /^(다음|마치기)/ }).first().click()
      }
      await page.getByTestId('bank-lesson-finished').waitFor({ timeout: 60_000 })
      await page.waitForTimeout(pause)
      await Promise.all([page.waitForURL(/\/csat\/goal(\?|#|$)/, { timeout: 180_000 }), page.getByTestId('dcp-back').click()])
      await page.getByTestId('goal-reach').waitFor({ timeout: 180_000 })
      const seconds = Math.round((realNow().getTime() - t0) / 1000)
      rows.push({ when: `${label} — 돌아온 직후(Link · 꼭지 ${seconds}초)`, ...(await read()) })
      await page.screenshot({ path: path.join(SHOTS, `speed-${label}-back.png`) })
      await page.reload({ waitUntil: 'load' }); await settle(page)
      rows.push({ when: `${label} — 새로 고친 뒤`, ...(await read()) })
    }
    // A: 동작마다 2초(꼭지 전체 30초 안쪽 — Next 라우터 캐시의 동적 화면 유지 30초 안) · B: 동작마다 15초(1분 넘게 — 사람이 읽고 푸는 쪽)
    await lesson('A-동작마다2초', 2_000)
    await lesson('B-동작마다15초', 15_000)
    writeLine({ phase: PHASE, id: 'speed', email: acc.email, bankCell, rows })
    console.log(`[walk] 사람 속도 ${JSON.stringify(rows)}`)
    await w.close()
  })
})

test.describe('6단계 2 덧 — 열린 교재 줄의 이름(f3p2)', () => {
  test.skip(PHASE !== 'f3p2', 'WORKF_WALK_PHASE=f3p2 로 중계를 거치는 실제 시각 서버에서만 돈다(건너뜀은 통과가 아니다)')
  // F3-1 의 계정은 2주가 지나 교재 줄이 닫혀(점검 대기) 계획 표에 그 줄이 없다 — 계획을 막 세운(교재 줄이 열린) 학습자로 「넣은 교재 이름」 만 따로 본다
  test('F3-1b B-W1 — 교재 조회가 실패해도 이미 넣은 교재 이름이 계획 줄에 남는가(1440)', async ({ browser }) => {
    expect(PROXY_FLAG, 'WORKF_PROXY_FLAG(중계 스위치 파일)를 준다').not.toBe('')
    const acc = await freshAccount(browser, 'wf-f3-bw1b')
    console.log(`[walk] B-W1(열린 줄) 합성 계정 ${acc.email}`)
    const w = await openWalk(browser, 'kice3', acc.storageState)
    const { page } = w
    await page.setViewportSize(WIDE)
    await page.getByTestId('basis-kice3').check(); await reloadAfter(page, () => page.getByTestId('basis-save').click())
    await page.getByTestId('open-sheet').click(); await page.getByTestId('sheet-exam').selectOption('2024'); await page.getByTestId('sheet-date').fill(daysAgo(20)); await page.getByTestId('sheet-finished-yes').check()
    await page.getByTestId('sheet-bulk').fill(sheetOf(keyOf('2024'), CFG.kice3.wrong)); await page.getByTestId('sheet-bulk-fill').click()
    await reloadAfter(page, () => page.getByTestId('sheet-save').click())
    await page.getByTestId('goal-grade').selectOption('2'); await page.getByTestId('goal-date').fill(inMonths(5)); await page.getByTestId('goal-hours').fill('6')
    await reloadAfter(page, () => page.getByTestId('goal-save').click())
    let bankCell: string | null = null
    for (const c of await page.getByTestId('plan-line').evaluateAll((els) => els.map((e) => e.getAttribute('data-cell') ?? ''))) if (!bankCell && (await page.getByTestId(`plan-material-${c}`).getByTestId('bank-offer').count().catch(() => 0)) > 0) bankCell = c
    const title = ((await page.getByTestId(`plan-material-${bankCell}`).getByTestId('bank-offer').first().textContent()) ?? '').split(' — ')[0].trim()
    await page.getByTestId(`plan-product-add-${bankCell}`).first().click()
    await page.getByTestId('plan-save').click(); await expect(page.getByTestId('goal-notice')).toContainText('계획을 저장했어요', { timeout: 120_000 })
    const out: Record<string, unknown> = { phase: PHASE, id: 'bw1-open-line', email: acc.email, bankCell, title }
    flagOn('drop')
    try {
      await page.reload({ waitUntil: 'load' }); await settle(page)
      const line = page.locator(`[data-testid="plan-line"][data-cell="${bankCell}"]`)
      out.failedBox = await page.getByTestId('bank-failed').isVisible().catch(() => false)
      out.lineText = ((await line.textContent().catch(() => '')) ?? '').replace(/\s+/g, ' ').trim().slice(0, 300)
      out.titleKept = title ? (out.lineText as string).includes(title.slice(0, 12)) : null
      out.weekFailed = await page.getByTestId('week-bank-failed').isVisible().catch(() => false)
      await line.screenshot({ path: path.join(SHOTS, 'bw1b-failed-plan-line.png') }).catch(() => {})
      await page.getByTestId('plan').screenshot({ path: path.join(SHOTS, 'bw1b-failed-plan.png') }).catch(() => {})
    } finally {
      flagOff()
    }
    writeLine(out)
    console.log(`[walk] B-W1(열린 줄) ${JSON.stringify(out).slice(0, 700)}`)
    await w.close()
  })
})

// ───────────── 7단계 화면 재검(2026-11-20 · f4) ─────────────
// B 의 S54(main 1e4ecfe64 · B-W21 교재 실패 안내가 첫 화면에 · B-W22 다시 불러온 뒤 초점)와 S55(main 804eb6008 · B-W18 꼭지 주 단추 초점)를
// 6단계와 같은 중계 · 같은 합성 계정으로 다시 본다. 실제 시각 서버(f4) · 중계 주소 그대로.
// 상태 파일은 6단계 것(walk-kice3.json · f3-g2kbd.json)을 WORKF_WALK_DIR/state 에 복사해 둔다.
/** 지금 초점 요소의 초점 테두리 색과 둘레 색의 대비(WCAG 1.4.11 · 3:1 이상이어야 보인다) */
const focusContrast = (page: Page) => page.evaluate(() => {
  const a = document.activeElement as HTMLElement | null
  if (!a || a === document.body) return { at: 'body' }
  // 계산된 색은 rgb() · color(display-p3 …) · oklab() 로 나온다 — 상대 휘도(0~1)와 불투명도로 바꾼다(display-p3 는 sRGB 감마로 근사)
  type C = { y: number; a: number }
  const parse = (c: string): C | null => {
    const nums = (s: string) => s.split(/[\s,/]+/).filter(Boolean).map((t) => (t.endsWith('%') ? parseFloat(t) / 100 : Number(t)))
    const lin = (s: number) => (s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4))
    const yOf = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b
    let m = c.match(/^rgba?\(([^)]+)\)/)
    if (m) { const v = nums(m[1]); return { y: yOf(lin(v[0] / 255), lin(v[1] / 255), lin(v[2] / 255)), a: v.length > 3 ? v[3] : 1 } }
    m = c.match(/^color\((?:display-p3|srgb) ([^)]+)\)/)
    if (m) { const v = nums(m[1]); return { y: yOf(lin(v[0]), lin(v[1]), lin(v[2])), a: v.length > 3 ? v[3] : 1 } }
    m = c.match(/^oklab\(([^)]+)\)/)
    if (m) {
      const [L, A, B, al] = nums(m[1])
      const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3
      const mm = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3
      const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3
      const cl = (x: number) => Math.min(1, Math.max(0, x))
      return { y: yOf(cl(4.0767416621 * l - 3.3077115913 * mm + 0.2309699292 * s), cl(-1.2684380046 * l + 2.6097574011 * mm - 0.3413193965 * s), cl(-0.0041960863 * l - 0.7034186147 * mm + 1.707614701 * s)), a: al ?? 1 }
    }
    return null
  }
  const ratio = (x: C, z: C) => Math.round(((Math.max(x.y, z.y) + 0.05) / (Math.min(x.y, z.y) + 0.05)) * 100) / 100
  const bgOf = (el: HTMLElement | null): { c: C; raw: string } => {
    for (let e = el; e; e = e.parentElement) { const raw = getComputedStyle(e).backgroundColor; const c = parse(raw); if (c && c.a > 0) return { c, raw } }
    return { c: { y: 1, a: 1 }, raw: '(바탕 없음 · 흰색으로 봄)' }
  }
  const st = getComputedStyle(a)
  const hasOutline = st.outlineStyle !== 'none' && parseFloat(st.outlineWidth) > 0
  const ring = hasOutline ? parse(st.outlineColor) : null
  const own = parse(st.backgroundColor)
  const around = bgOf(a.parentElement)
  return {
    at: a.getAttribute('data-testid') || a.id || a.tagName.toLowerCase(),
    text: (a.innerText || '').trim().slice(0, 30),
    focusVisible: a.matches(':focus-visible'),
    outline: hasOutline ? `${st.outlineStyle} ${st.outlineWidth} offset ${st.outlineOffset} ${st.outlineColor}` : 'none',
    boxShadow: st.boxShadow.slice(0, 120),
    ownBg: st.backgroundColor,
    aroundBg: around.raw,
    ringVsOwn: ring && own && own.a > 0 ? ratio(ring, own) : null,
    ringVsAround: ring ? ratio(ring, around.c) : null,
  }
})
/** 초점 요소 둘레를 16px 넉넉히 잘라 찍는다(띄운 테두리까지 보이게) */
async function shotFocus(page: Page, name: string): Promise<string | null> {
  const r = await page.evaluate(() => {
    const a = document.activeElement as HTMLElement | null
    if (!a || a === document.body) return null
    a.scrollIntoView({ block: 'center' })
    const b = a.getBoundingClientRect()
    return { x: b.x, y: b.y, w: b.width, h: b.height }
  })
  if (!r) return null
  const pad = 16
  const file = path.join(SHOTS, `${name}.png`)
  await page.screenshot({ path: file, clip: { x: Math.max(0, r.x - pad), y: Math.max(0, r.y - pad), width: r.w + pad * 2, height: r.h + pad * 2 } })
  return path.basename(file)
}
const activeId = (page: Page) => page.evaluate(() => { const a = document.activeElement as HTMLElement | null; return !a || a === document.body ? 'body' : a.getAttribute('data-testid') || a.id || a.tagName.toLowerCase() })
/** 요소가 맨 위(스크롤 0)에서 1440×900 첫 화면 안에 다 들어오는가 */
const inFirstScreen = (page: Page, id: string) => page.getByTestId(id).first().evaluate((el) => {
  const r = el.getBoundingClientRect()
  const top = Math.round(r.top + window.scrollY)
  const bottom = Math.round(r.bottom + window.scrollY)
  return { top, bottom, viewport: window.innerHeight, inFirstScreen: top >= 0 && bottom <= window.innerHeight }
}).catch(() => null)

test.describe('7단계 — S54 · S55 재검(f4)', () => {
  test.skip(PHASE !== 'f4', 'WORKF_WALK_PHASE=f4 로 중계를 거치는 실제 시각 서버에서만 돈다(건너뜀은 통과가 아니다)')

  test('F4-1 S54 — 교재 조회 실패 안내가 1440 첫 화면에 보이고, 다시 불러온 뒤 키보드 초점이 남는가', async ({ browser }) => {
    expect(PROXY_FLAG, 'WORKF_PROXY_FLAG(중계 스위치 파일)를 준다').not.toBe('')
    const st = JSON.parse(fs.readFileSync(statePath('kice3'), 'utf8')) as { email: string; storage: Storage; bankCell: string | null }
    console.log(`[walk] S54 이어 쓰는 합성 계정 ${st.email} · 넣은 교재 칸 ${st.bankCell}`)
    const ctx = await browser.newContext({ storageState: st.storage, viewport: WIDE, baseURL: BASE, locale: 'ko-KR', timezoneId: 'Asia/Seoul' })
    await muteAnalytics(ctx)
    const page = await ctx.newPage()
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(`pageerror ${String(e).slice(0, 200)}`))
    const out: Record<string, unknown> = { phase: PHASE, id: 's54', email: st.email, bankCell: st.bankCell }
    const textOf = async (id: string) => ((await page.getByTestId(id).first().textContent().catch(() => '')) ?? '').replace(/\s+/g, ' ').trim().slice(0, 300)
    const blocked0 = blockedCount()
    flagOn('drop')
    try {
      // ① 실패 중 첫 화면(1440×900 · 스크롤 0)
      await page.goto('/csat/goal', { waitUntil: 'load', timeout: 180_000 })
      await page.getByTestId('goal-reach').or(page.getByRole('heading', { name: '기록을 불러오지 못했어요' })).first().waitFor({ timeout: 180_000 })
      out.wholePageFailed = await page.getByRole('heading', { name: '기록을 불러오지 못했어요' }).isVisible().catch(() => false)
      out.blockedOnLoad = blockedCount() - blocked0
      await page.evaluate(() => window.scrollTo(0, 0))
      out.firstScreen = {
        nextStepKey: await page.getByTestId('next-step').getAttribute('data-key').catch(() => null),
        nextStepText: await textOf('next-step'),
        failedInsideNextStep: await page.getByTestId('next-step').getByTestId('next-step-bank-failed').count(),
        nextStep: await inFirstScreen(page, 'next-step'),
        topReload: await inFirstScreen(page, 'next-step-bank-reload'),
        boxBelow: await inFirstScreen(page, 'bank-failed'),
        gapNoOffer: await page.getByTestId('gap-no-offer').count(),
      }
      await page.screenshot({ path: path.join(SHOTS, 's54-failed-first-screen.png') })
      try { out.axe = await axeViolations(page, '[data-testid="next-step"]') } catch (e) { out.axe = [`axe 실패: ${String(e).slice(0, 80)}`] }
      // ② 키보드 — 문서 맨 앞에서 Tab 만으로 맨 위 「교재 다시 불러오기」
      await page.locator('body').click({ position: { x: 1, y: 1 } })
      const k = keyboardWalker(page, 's54')
      out.reachTop = await k.step('맨 위 교재 다시 불러오기에 닿기', async () => { await k.tk('next-step-bank-reload', 100) })
      out.reachTopHop = k.hops[k.hops.length - 1] ?? null
      // ③ 아직 실패 중에 누른다(500) — 다시 실패 말 · 초점이 어디 남는가
      flagOn('500')
      await page.keyboard.press('Enter')
      await page.getByTestId('next-step-bank-again').waitFor({ timeout: 60_000 }).catch(() => {})
      await page.waitForTimeout(400)
      out.again = { line: await textOf('next-step-bank-again'), focusAt: await activeId(page), ring: await focusRing(page) }
      await page.screenshot({ path: path.join(SHOTS, 's54-again-top.png') })
      // ④ 회복시킨 뒤 키보드로 다시 누른다 — 초점이 단추를 떠났으면 지금 자리에서 Tab 으로 다시 찾아간 수를 남긴다
      flagOff()
      if ((await activeId(page)) !== 'next-step-bank-reload') {
        // 거꾸로 한 번(Shift+Tab)이면 돌아오는가 — 학습자가 할 수 있는 가장 짧은 길
        await page.keyboard.press('Shift+Tab')
        out.againShiftTab = await focusRing(page)
        const before = k.hops.length
        out.againRefocus = await k.step('다시 실패 뒤 맨 위 단추로 돌아가기', async () => { await k.tk('next-step-bank-reload', 100) })
        out.againRefocusHop = k.hops.length > before ? k.hops[k.hops.length - 1] : null
      }
      await page.keyboard.press('Enter')
      await expect(page.getByTestId('bank-failed')).toHaveCount(0, { timeout: 120_000 }).catch(() => {})
      await page.waitForTimeout(600)
      out.recoveredTop = {
        failedGone: (await page.getByTestId('bank-failed').count()) === 0,
        topFailedGone: (await page.getByTestId('next-step-bank-failed').count()) === 0,
        notice: await textOf('goal-notice'),
        noticeRole: await page.getByTestId('goal-notice').getAttribute('role').catch(() => null),
        nextStepKey: await page.getByTestId('next-step').getAttribute('data-key').catch(() => null),
        nextStepText: await textOf('next-step'),
        focusAt: await activeId(page),
        ring: await focusRing(page),
        contrast: await focusContrast(page),
        offers: await page.getByTestId('bank-offer').count(),
      }
      await page.screenshot({ path: path.join(SHOTS, 's54-recovered-top.png') })
      out.recoveredTopShot = await shotFocus(page, 's54-recovered-top-focus')
      // ⑤ 실패 상자 쪽 — 다시 실패시킨 채 새로 연다 → 지도 아래 「교재 다시 불러오기」(bank-reload) → 회복 → 「채울 칸」 제목으로 가는가
      flagOn('drop')
      await page.goto('/csat/goal', { waitUntil: 'load', timeout: 180_000 })
      await page.getByTestId('bank-failed').waitFor({ timeout: 180_000 })
      await page.locator('body').click({ position: { x: 1, y: 1 } })
      const k2 = keyboardWalker(page, 's54box')
      out.reachBox = await k2.step('실패 상자 교재 다시 불러오기에 닿기', async () => { await k2.tk('bank-reload', 400) })
      out.reachBoxHop = k2.hops[k2.hops.length - 1] ?? null
      flagOff()
      await page.keyboard.press('Enter')
      await expect(page.getByTestId('bank-failed')).toHaveCount(0, { timeout: 120_000 }).catch(() => {})
      await page.waitForTimeout(600)
      out.recoveredBox = {
        failedGone: (await page.getByTestId('bank-failed').count()) === 0,
        notice: await textOf('goal-notice'),
        focusAt: await activeId(page),
        ring: await focusRing(page),
        gapHeadingTabindex: await page.locator('#gap-h').getAttribute('tabindex').catch(() => null),
        gapHeadingText: ((await page.locator('#gap-h').textContent().catch(() => '')) ?? '').trim().slice(0, 60),
      }
      await page.screenshot({ path: path.join(SHOTS, 's54-recovered-box.png') })
      // 제목에서 Tab 한 번 — 다음 초점이 돌아온 교재 쪽인가
      await page.keyboard.press('Tab')
      out.afterBoxTab = await focusRing(page)
      out.blockedTotal = blockedCount() - blocked0
    } finally {
      flagOff()
    }
    out.errors = errors
    writeLine(out)
    console.log(`[walk] S54 ${JSON.stringify(out).slice(0, 1500)}`)
    await ctx.close()
  })

  test('F4-2 S55 — 꼭지 「제출」 · 「다음」 · 「마치기」 · 「학습지도로 돌아가기」 키보드 초점이 보이는가(1440)', async ({ browser }) => {
    const out: Record<string, unknown> = { phase: PHASE, id: 's55', tried: [] as unknown[] }
    for (const file of [f3State('g2kbd'), statePath('kice3')].filter((p) => fs.existsSync(p))) {
      const st = JSON.parse(fs.readFileSync(file, 'utf8')) as { email: string; storage: Storage }
      const ctx = await browser.newContext({ storageState: st.storage, viewport: WIDE, baseURL: BASE, locale: 'ko-KR', timezoneId: 'Asia/Seoul' })
      await muteAnalytics(ctx)
      const page = await ctx.newPage()
      const errors: string[] = []
      page.on('pageerror', (e) => errors.push(`pageerror ${String(e).slice(0, 200)}`))
      await page.goto('/csat/goal', { waitUntil: 'load', timeout: 180_000 })
      await settle(page)
      const open = page.getByTestId('week-lesson-open').first()
      if ((await open.count()) === 0) { (out.tried as unknown[]).push({ email: st.email, noLesson: true }); await ctx.close(); continue }
      // 꼭지 열기는 마우스로(경로는 6단계에서 키보드로 확인함) — 이번에 보는 것은 꼭지 안 단추의 초점
      await Promise.all([page.waitForURL(/\/csat\/goal\/lesson\//, { timeout: 180_000 }), open.click()])
      await page.getByRole('radio').first().waitFor({ timeout: 180_000 })
      await page.locator('body').click({ position: { x: 1, y: 1 } })
      const k = keyboardWalker(page, 's55')
      const rings: Record<string, unknown>[] = []
      // 단추에 transition-all 이 있어 초점 테두리 색이 바뀌는 중에 재면 틀린다 — 바로 잰 값과 0.8초 뒤 값을 둘 다 남긴다
      const see = async (name: string) => {
        const now = await focusContrast(page)
        await page.waitForTimeout(800)
        rings.push({ name, ring: await focusRing(page), contrastAtOnce: now, contrast: await focusContrast(page), shot: await shotFocus(page, `s55-${name}`) })
      }
      for (let n = 1; n <= 6; n++) {
        const ok = await k.step(`문항 ${n}`, async () => {
          await k.tsel(`문항 ${n} 선지`, (e) => e.role === 'radio')
          await page.keyboard.press('Space')
          await expect(page.locator('[role="radio"][aria-checked="true"]')).toHaveCount(1)
          await k.tsel(`문항 ${n} 제출`, (e) => e.tag === 'button' && e.text === '제출', 60)
          await see(`submit-${n}`)
          await page.keyboard.press('Enter')
          await page.getByRole('button', { name: /^(다음|마치기|요약으로)/ }).first().waitFor({ timeout: 60_000 })
          await k.tsel(`문항 ${n} 다음`, (e) => e.tag === 'button' && /^(다음|마치기|요약으로)/.test(e.text), 200)
          const label = await page.evaluate(() => (document.activeElement as HTMLElement | null)?.innerText.trim() ?? '')
          await see(`${label.startsWith('마치기') ? 'finish' : label.startsWith('요약으로') ? 'summary' : 'next'}-${n}`)
          await page.keyboard.press('Enter')
          await expect.poll(async () => (await page.getByTestId('bank-lesson-finished').count()) > 0 || (await page.locator('[role="radio"][aria-checked="true"]').count()) === 0, { timeout: 60_000 }).toBe(true)
        })
        if (!ok || (await page.getByTestId('bank-lesson-finished').count()) > 0) break
      }
      await k.step('학습지도로 돌아가기', async () => {
        await expect(page.getByTestId('bank-lesson-finished')).toBeVisible({ timeout: 60_000 })
        await k.tsel('학습지도로 돌아가기', (e) => e.tag === 'a' && e.text.includes('학습지도로 돌아가기'), 60)
        await see('back')
      })
      out.done = { email: st.email, steps: k.steps, rings, errors }
      await ctx.close()
      break
    }
    writeLine(out)
    console.log(`[walk] S55 ${JSON.stringify(out).slice(0, 1500)}`)
  })
})

// ───────────── 8단계 화면 재검(2026-11-20 · f5) ─────────────
// B 의 S57(main 629ce7059 · B-W25 다시 불러오기가 또 실패할 때 초점)과 S56(main c5d37a4d3 · B-W20 꼭지 뒤 학습지도 진행 수치)을
// 최신 로컬 main 으로 띄운 개발 서버 한 번의 실행에서 7단계와 같은 중계 · 같은 합성 계정으로 본다.
// 상태 파일은 7단계 것을 WORKF_WALK_DIR/state 에 복사해 두고, 각 시험이 끝나면 새로 받은 쿠키로 덮어쓴다.
/** 학습지도 글에서 꼭지 수를 읽는다 — 「N꼭지가 남았어요」 · 「이번 주 W꼭지 중 D꼭지 마침」 · 「전체 T꼭지 중 A꼭지」 */
function lessonCounts(next: string, week: string) {
  const one = (re: RegExp, s: string) => { const m = s.match(re); return m ? Number(m[1]) : null }
  const wk = week.match(/이번 주 (\d+)꼭지 중 (\d+)꼭지 마침/)
  const all = week.match(/전체 (\d+)꼭지 중 (\d+)꼭지/)
  return { left: one(/(\d+)꼭지가 남았어요/, next), weekTotal: wk ? Number(wk[1]) : null, weekDone: wk ? Number(wk[2]) : null, allTotal: all ? Number(all[1]) : null, allDone: all ? Number(all[2]) : null }
}
type F5State = { email: string; storage: Storage; bankCell?: string | null }
const readState = (file: string) => JSON.parse(fs.readFileSync(file, 'utf8')) as F5State
async function keepState(ctx: Awaited<ReturnType<Browser['newContext']>>, file: string, st: F5State) {
  fs.writeFileSync(file, JSON.stringify({ ...st, storage: await ctx.storageState() }))
}

test.describe('8단계 — S57 · S56 재검(f5)', () => {
  test.skip(PHASE !== 'f5', 'WORKF_WALK_PHASE=f5 로 중계를 거치는 실제 시각 서버에서만 돈다(건너뜀은 통과가 아니다)')

  test('F5-1 S57 — 교재 조회가 계속 실패할 때 맨 위 · 아래 상자 「교재 다시 불러오기」 를 Enter 로 눌러 또 실패해도 초점이 그 단추에 남는가', async ({ browser }) => {
    test.setTimeout(900_000)
    expect(PROXY_FLAG, 'WORKF_PROXY_FLAG(중계 스위치 파일)를 준다').not.toBe('')
    const file = statePath('kice3')
    const st = readState(file)
    console.log(`[walk] S57 이어 쓰는 합성 계정 ${st.email} · 넣은 교재 칸 ${st.bankCell}`)
    const ctx = await browser.newContext({ storageState: st.storage, viewport: WIDE, baseURL: BASE, locale: 'ko-KR', timezoneId: 'Asia/Seoul' })
    await muteAnalytics(ctx)
    const page = await ctx.newPage()
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(`pageerror ${String(e).slice(0, 200)}`))
    const out: Record<string, unknown> = { phase: PHASE, id: 's57', email: st.email, bankCell: st.bankCell }
    const textOf = async (id: string) => ((await page.getByTestId(id).first().textContent().catch(() => '')) ?? '').replace(/\s+/g, ' ').trim().slice(0, 300)
    const btnState = (id: string) => page.getByTestId(id).first().evaluate((el) => ({ ariaDisabled: el.getAttribute('aria-disabled'), disabled: (el as HTMLButtonElement).disabled, text: (el.textContent ?? '').trim() })).catch(() => null)
    /** 한쪽 단추 — 계속 실패 중 키보드로 닿아 Enter 를 두 번(둘째는 진행 중에 Enter 를 한 번 더 — 요청이 하나만 나가야 한다) 누르고 매번 초점을 잰다.
     *  그다음 실패를 풀고 같은 자리에서 Enter — S54 의 성공 초점(맨 위 → 2주 점검 링크 · 상자 → 「채울 칸」 제목)이 그대로인가 */
    const side = async (from: 'top' | 'box') => {
      const btn = from === 'top' ? 'next-step-bank-reload' : 'bank-reload'
      const againId = from === 'top' ? 'next-step-bank-again' : 'bank-failed-again'
      const r: Record<string, unknown> = { btn }
      flagOn('drop')
      await page.goto('/csat/goal', { waitUntil: 'load', timeout: 180_000 })
      await page.getByTestId('bank-failed').waitFor({ timeout: 180_000 })
      r.loadFailed = { box: await page.getByTestId('bank-failed').isVisible(), top: await page.getByTestId('next-step-bank-failed').isVisible().catch(() => false), againBefore: await page.getByTestId(againId).count() }
      await page.locator('body').click({ position: { x: 1, y: 1 } })
      const k = keyboardWalker(page, `s57-${from}`)
      r.reach = await k.step(`${from} 교재 다시 불러오기에 닿기`, async () => { await k.tk(btn, 400) })
      r.reachHop = k.hops[k.hops.length - 1] ?? null
      const presses: Record<string, unknown>[] = []
      for (let n = 1; n <= 2; n++) {
        const b0 = blockedCount()
        const t0 = realNow().getTime()
        await page.keyboard.press('Enter')
        const during = await btnState(btn)
        let secondEnter: unknown = null
        if (n === 2) { await page.keyboard.press('Enter'); secondEnter = { whileLoading: during?.ariaDisabled === 'true' } }
        await page.getByTestId(againId).waitFor({ timeout: 60_000 }).catch(() => {})
        await expect.poll(async () => (await btnState(btn))?.ariaDisabled ?? null, { timeout: 60_000 }).toBe(null).catch(() => {})
        await page.waitForTimeout(400)
        const focusAt = await activeId(page)
        const atOnce = await focusContrast(page)
        await page.waitForTimeout(800)
        presses.push({ n, ms: realNow().getTime() - t0, during, secondEnter, after: await btnState(btn), again: await textOf(againId), focusAt, focusOnPressed: focusAt === btn, ring: await focusRing(page), contrastAtOnce: atOnce, contrast: await focusContrast(page), blockedRequests: blockedCount() - b0, shot: await shotFocus(page, `s57-${from}-again-${n}`) })
      }
      r.presses = presses
      await page.screenshot({ path: path.join(SHOTS, `s57-${from}-again.png`) })
      // 초점이 남은 단추에서 Tab 한 번 · Shift+Tab 한 번 — 앞뒤로 오가도 그 자리 근처인가(문서 처음으로 가지 않는가)
      await page.keyboard.press('Tab')
      r.afterTab = await activeId(page)
      await page.keyboard.press('Shift+Tab')
      r.backShiftTab = await activeId(page)
      // 실패를 풀고 같은 자리에서 Enter — S54 성공 초점이 그대로인가
      flagOff()
      r.focusBeforeRecover = await activeId(page)
      await page.keyboard.press('Enter')
      await expect(page.getByTestId('bank-failed')).toHaveCount(0, { timeout: 120_000 }).catch(() => {})
      await page.waitForTimeout(600)
      r.recovered = {
        failedGone: (await page.getByTestId('bank-failed').count()) === 0,
        notice: await textOf('goal-notice'),
        focusAt: await activeId(page),
        ring: await focusRing(page),
        contrast: await focusContrast(page),
        offers: await page.getByTestId('bank-offer').count(),
      }
      r.recoveredShot = await shotFocus(page, `s57-${from}-recovered-focus`)
      return r
    }
    const blocked0 = blockedCount()
    try {
      out.top = await side('top')
      out.box = await side('box')
    } finally {
      flagOff()
    }
    out.blockedTotal = blockedCount() - blocked0
    out.errors = errors
    await keepState(ctx, file, st)
    writeLine(out)
    console.log(`[walk] S57 ${JSON.stringify(out).slice(0, 1500)}`)
    await ctx.close()
  })

  test('F5-2 S56 — 키보드로 꼭지를 마치고 30초 안에 「학습지도로 돌아가기」 를 누르면 새로 고치지 않아도 남은 · 마친 꼭지 수가 맞는가(1440)', async ({ browser }) => {
    test.setTimeout(900_000)
    await runS56(browser, [statePath('kice3'), f3State('g2kbd')], 's56')
  })
})

/** S56 확인 한 번 — 상태 파일의 계정으로 학습지도를 열고 키보드로 꼭지를 마친 뒤 30초 안에 돌아와 새로 고치기 전후 꼭지 수를 견준다(8단계 F5-2 · 9단계 F9-3 이 같이 쓴다) */
async function runS56(browser: Browser, files: string[], id: string) {
    const out: Record<string, unknown> = { phase: PHASE, id, tried: [] as unknown[] }
    for (const file of files.filter((p) => fs.existsSync(p))) {
      const st = readState(file)
      const ctx = await browser.newContext({ storageState: st.storage, viewport: WIDE, baseURL: BASE, locale: 'ko-KR', timezoneId: 'Asia/Seoul' })
      await muteAnalytics(ctx)
      const page = await ctx.newPage()
      const errors: string[] = []
      page.on('pageerror', (e) => errors.push(`pageerror ${String(e).slice(0, 200)}`))
      const read = async () => {
        const next = ((await page.getByTestId('next-step').textContent().catch(() => '')) ?? '').replace(/\s+/g, ' ').trim()
        const week = ((await page.getByTestId('week-tasks').locator('[data-kind="bank"]').first().textContent().catch(() => '')) ?? '').replace(/\s+/g, ' ').trim()
        return { next: next.slice(0, 160), week: week.slice(0, 200), ...lessonCounts(next, week) }
      }
      await page.goto('/csat/goal', { waitUntil: 'load', timeout: 180_000 })
      await settle(page)
      const open = page.getByTestId('week-lesson-open').first()
      if ((await open.count()) === 0) { (out.tried as unknown[]).push({ email: st.email, noLesson: true, now: await read() }); await keepState(ctx, file, st); await ctx.close(); continue }
      // 꼭지 화면을 미리 한 번 그려 둔다(개발 서버의 첫 컴파일 시간이 30초 안을 잡아먹지 않게) — 브라우저로 열지 않고 요청만
      const href = await open.getAttribute('href')
      if (href) await ctx.request.get(href, { timeout: 180_000 }).catch(() => null)
      // 학습지도를 새로 연다 — 여기부터 돌아올 때까지가 Next 라우터 캐시(동적 화면 30초)가 살아 있는 구간
      await page.goto('/csat/goal', { waitUntil: 'load', timeout: 180_000 })
      await settle(page)
      const tGoal = realNow().getTime()
      const before = await read()
      // 학습지도 문서에 표시를 남긴다 — 돌아온 화면에 표시가 없으면 문서 전체 이동(S56 의 고침), 남아 있으면 화면 안 이동
      await page.evaluate(() => { (window as unknown as { __wfMark?: string }).__wfMark = 'goal-before-lesson' })
      await page.locator('body').click({ position: { x: 1, y: 1 } })
      const k = keyboardWalker(page, 's56')
      const marks: Record<string, number> = {}
      const openOk = await k.step('꼭지 열기', async () => {
        await k.tk('week-lesson-open', 300)
        await Promise.all([page.waitForURL(/\/csat\/goal\/lesson\//, { timeout: 180_000 }), page.keyboard.press('Enter')])
        await page.getByRole('radio').first().waitFor({ timeout: 180_000 })
      })
      marks.lessonOpen = realNow().getTime() - tGoal
      if (!openOk) { (out.tried as unknown[]).push({ email: st.email, openFailed: true, steps: k.steps }); await ctx.close(); continue }
      await page.locator('body').click({ position: { x: 1, y: 1 } })
      for (let n = 1; n <= 6; n++) {
        const ok = await k.step(`문항 ${n}`, async () => {
          await k.tsel(`문항 ${n} 선지`, (e) => e.role === 'radio')
          await page.keyboard.press('Space')
          await expect(page.locator('[role="radio"][aria-checked="true"]')).toHaveCount(1)
          await k.tsel(`문항 ${n} 제출`, (e) => e.tag === 'button' && e.text === '제출', 60)
          await page.keyboard.press('Enter')
          await page.getByRole('button', { name: /^(다음|마치기|요약으로)/ }).first().waitFor({ timeout: 60_000 })
          await k.tsel(`문항 ${n} 다음`, (e) => e.tag === 'button' && /^(다음|마치기|요약으로)/.test(e.text), 200)
          await page.keyboard.press('Enter')
          await expect.poll(async () => (await page.getByTestId('bank-lesson-finished').count()) > 0 || (await page.locator('[role="radio"][aria-checked="true"]').count()) === 0, { timeout: 60_000 }).toBe(true)
        })
        if (!ok || (await page.getByTestId('bank-lesson-finished').count()) > 0) break
      }
      const finishedOk = await page.getByTestId('bank-lesson-finished').waitFor({ timeout: 60_000 }).then(() => true).catch(() => false)
      const tFinished = realNow().getTime()
      marks.finished = tFinished - tGoal
      let backRing: Record<string, unknown> | null = null
      let backLink: unknown = null
      const backOk = finishedOk && await k.step('학습지도로 돌아가기에 닿기', async () => {
        await k.tsel('학습지도로 돌아가기', (e) => e.tag === 'a' && e.text.includes('학습지도로 돌아가기'), 60)
        // S55 의 보이는 초점 — 바로 잰 값과 0.8초 뒤(색 전환 200ms 가 끝난 뒤) 값
        const atOnce = await focusContrast(page)
        await page.waitForTimeout(800)
        backRing = { ring: await focusRing(page), contrastAtOnce: atOnce, contrast: await focusContrast(page), shot: await shotFocus(page, 's56-back-focus') }
        backLink = await page.evaluate(() => { const a = document.activeElement as HTMLAnchorElement | null; return a ? { testid: a.getAttribute('data-testid'), fresh: a.getAttribute('data-fresh'), href: a.getAttribute('href') } : null })
      })
      const r: Record<string, unknown> = { email: st.email, file: path.basename(file), before, steps: k.steps, finishedOk, backRing, backLink, errors }
      if (backOk) {
        marks.backPress = realNow().getTime() - tGoal
        r.finishToBackSec = Math.round((marks.backPress - marks.finished) / 100) / 10
        await Promise.all([page.waitForURL(/\/csat\/goal(\?|#|$)/, { timeout: 180_000 }), page.keyboard.press('Enter')])
        await page.getByTestId('goal-reach').waitFor({ timeout: 180_000 })
        await settle(page)
        marks.arrived = realNow().getTime() - tGoal
        r.goalToArriveSec = Math.round(marks.arrived / 100) / 10
        r.within30 = marks.arrived < 30_000
        r.navigation = await page.evaluate(() => ({
          markKept: (window as unknown as { __wfMark?: string }).__wfMark ?? null,
          navType: (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type ?? null,
          focusAt: document.activeElement === document.body ? 'body' : (document.activeElement as HTMLElement | null)?.getAttribute('data-testid') ?? (document.activeElement as HTMLElement | null)?.tagName.toLowerCase() ?? null,
        }))
        r.afterNoReload = await read()
        await page.screenshot({ path: path.join(SHOTS, 's56-back-no-reload.png') })
        await page.reload({ waitUntil: 'load' })
        await settle(page)
        r.afterReload = await read()
        await page.screenshot({ path: path.join(SHOTS, 's56-back-reloaded.png') })
        const a = r.afterNoReload as ReturnType<typeof lessonCounts>
        const b = r.afterReload as ReturnType<typeof lessonCounts>
        r.check = {
          sameAsReload: a.left === b.left && a.weekDone === b.weekDone && a.allDone === b.allDone,
          doneUpByOne: before.allDone != null && a.allDone === before.allDone + 1,
          leftDownByOne: before.left != null && a.left != null ? a.left === before.left - 1 : null,
        }
      }
      r.marksMs = marks
      out.done = r
      await keepState(ctx, file, st)
      await ctx.close()
      break
    }
    writeLine(out)
    console.log(`[walk] ${id} ${JSON.stringify(out).slice(0, 1800)}`)
    return out
}

// ───────────── 9단계 화면 재검(2026-11-20 · f9) ─────────────
// B 의 B-W19 · B-W23(main e8e5340a7) · B-W24(main b136116d8)를 실제 시각 개발 서버(중계 주소 그대로)에서 본다.
//   F9-1 새 합성 계정(고2) · 1440 · 키보드만: 기준 → 응답지 → 목표 → 계획 → 목표 바꿔 「고치기」 → 꼭지 한 문항 제출 — 저장마다 초점 자리 · 넣은 교재 곁 말(B-W23)
//   F9-2 새 합성 계정 · 요약 꼭지 직행: 견주기 전 · 끝낸 뒤의 해설 · 문장 목록 개수(390 · 1440)
//   F9-3 F9-1 계정으로 주 중간 꼭지(남은 2개 이상)를 마치고 30초 안에 돌아오기(S56 · runS56 재사용)
/** 초점 자리 — 다시 열린 화면이 다 그려지고 restoreFocus 가 돈 뒤에 잰다 */
async function focusAfter(page: Page, want: string) {
  await page.waitForTimeout(800)
  const at = await activeId(page)
  return { want, at, ok: at === want, ring: await focusRing(page), contrast: await focusContrast(page) }
}
/** 넣은 교재 곁 말(B-W23) — 「…교재예요」 · 옛 「…교재이에요」 문장 */
const fitCopy = (page: Page) => page.evaluate(() => {
  const text = (document.querySelector('main') as HTMLElement | null)?.innerText ?? ''
  const hits = (re: RegExp) => (text.match(re) ?? []).map((s) => s.trim())
  const pickFit = Array.from(document.querySelectorAll('[data-testid="bank-pick-fit"]')).map((e) => (e as HTMLElement).innerText.trim())
  return { good: hits(/[^\n.]{0,40}교재예요\. AI 검수만 거쳤어요\./g), bad: hits(/[^\n.]{0,40}(교재이에요|이에요\. AI 검수만)/g), pickFit }
})
const f9State = path.join(DIR, 'state', 'f9-g2.json')

test.describe('9단계 — B-W19 · B-W23 · B-W24 · S56 주 중간(f9)', () => {
  test.skip(PHASE !== 'f9', 'WORKF_WALK_PHASE=f9 실제 시각 서버에서만 돈다(건너뜀은 통과가 아니다)')

  test('F9-1 B-W19 · B-W23 — 저장마다 초점이 그 구역 제목으로 가는가 · 넣은 교재 곁 말(1440 · 키보드)', async ({ browser }) => {
    test.setTimeout(1_200_000)
    const acc = await freshAccount(browser, 'wf-f9-g2')
    console.log(`[walk] F9-1 합성 계정 ${acc.email}`)
    const ctx = await browser.newContext({ storageState: acc.storageState, viewport: WIDE, baseURL: BASE, locale: 'ko-KR', timezoneId: 'Asia/Seoul' })
    await muteAnalytics(ctx)
    const page = await ctx.newPage()
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(`pageerror ${String(e).slice(0, 200)}`))
    page.on('response', (r) => { if (r.status() >= 400 && !r.url().includes('/api/analytics/')) errors.push(`${r.status()} ${new URL(r.url()).pathname}`) })
    await page.goto('/csat/goal', { waitUntil: 'load', timeout: 180_000 })
    await settle(page)
    const k = keyboardWalker(page, 'f9')
    const focus: Record<string, unknown> = {}
    const out: Record<string, unknown> = { phase: PHASE, id: 'f9-bw19-23', email: acc.email }
    await page.locator('body').click({ position: { x: 1, y: 1 } })
    let ok = await k.step('기준 저장', async () => {
      await k.tk(['basis-g1', 'basis-g2', 'basis-kice3'])
      for (let i = 0; i < 4 && !(await page.getByTestId('basis-g2').isChecked()); i++) await page.keyboard.press('ArrowDown')
      await expect(page.getByTestId('basis-g2')).toBeChecked()
      await k.tk('basis-save'); await reloadAfter(page, () => page.keyboard.press('Enter'))
      focus.basis = await focusAfter(page, 'basis-h'); await shotFocus(page, 'f9-focus-basis')
    })
    if (ok) ok = await k.step('응답지 저장', async () => {
      await k.tk('open-sheet', 400); await page.keyboard.press('Enter'); await page.getByTestId('sheet-exam').waitFor()
      await k.tk('sheet-exam'); await arrowSelect(page, 'sheet-exam', 'H2603G2', 300)
      await k.tk('sheet-date'); expect(await typeDate(page, 'sheet-date', daysAgo(20)), '날짜를 키보드로 넣지 못함').toBe(true)
      const at = await k.tk(['sheet-finished-yes', 'sheet-finished-no']); if (at === 'sheet-finished-no') await page.keyboard.press('ArrowUp'); await page.keyboard.press('Space')
      await k.tk('sheet-1-1', 400)
      for (const d of sheetOf(keyOf('H2603G2'), CFG.g2.wrong)) { await page.keyboard.press(d, { delay: 30 }); await page.waitForTimeout(30) }
      await expect(page.getByTestId('sheet-progress')).toHaveText('45문항 중 45문항에 답을 넣었어요.')
      await k.tk('sheet-save', 600); await reloadAfter(page, () => page.keyboard.press('Enter'))
      focus.sheet = await focusAfter(page, 'rec-h'); await shotFocus(page, 'f9-focus-sheet')
    })
    if (ok) ok = await k.step('목표 저장', async () => {
      await k.tk('goal-grade', 400); await arrowSelect(page, 'goal-grade', '2')
      await k.tk('goal-date'); expect(await typeDate(page, 'goal-date', inMonths(5)), '목표일을 키보드로 넣지 못함').toBe(true)
      await k.tk('goal-hours'); await page.keyboard.type('6')
      await k.tk('goal-save'); await reloadAfter(page, () => page.keyboard.press('Enter'))
      focus.goal = await focusAfter(page, 'goal-h'); await shotFocus(page, 'f9-focus-goal')
    })
    // 교재 — 맞춤이 이웃(exact 아님)인 제안이 있는 칸을 먼저 고른다(B-W23 곁 말이 나오는 경우)
    let bankCell: string | null = null
    let fit: string | null = null
    if (ok) {
      const offers = await page.getByTestId('bank-offer').evaluateAll((els) => els.map((e) => ({ cell: (e.closest('[data-testid^="plan-material-"]')?.getAttribute('data-testid') ?? '').replace('plan-material-', ''), fit: e.getAttribute('data-fit') })))
      const pick = offers.find((o) => o.cell && o.fit && o.fit !== 'exact') ?? offers.find((o) => o.cell)
      bankCell = pick?.cell ?? null; fit = pick?.fit ?? null
      out.offers = offers
    }
    if (ok && bankCell) ok = await k.step('교재 넣기', async () => {
      await k.tk(`plan-product-add-${bankCell}`, 3000); await page.keyboard.press('Enter'); await expect(page.getByTestId(`plan-lessons-${bankCell}`)).toBeVisible()
      out.copyBeforeSave = await fitCopy(page)
    })
    if (ok) ok = await k.step('계획 저장', async () => {
      await k.tk('plan-save', 3000); await page.keyboard.press('Enter')
      await expect(page.getByTestId('goal-notice')).toContainText('계획을 저장했어요', { timeout: 120_000 })
      focus.plan = await focusAfter(page, 'plan-h'); await shotFocus(page, 'f9-focus-plan')
    })
    if (ok) {
      await page.reload({ waitUntil: 'load' }); await settle(page)
      out.copyAfterSave = await fitCopy(page)
      await page.screenshot({ path: path.join(SHOTS, 'f9-bw23-after-save.png'), fullPage: true })
    }
    // 다시 세우기 — 목표 등급을 바꿔 「고치기」 단추가 나오게 한 뒤 Enter
    if (ok) ok = await k.step('목표 바꿔 계획 고치기', async () => {
      await page.locator('body').click({ position: { x: 1, y: 1 } })
      await k.tk('goal-grade', 600); await arrowSelect(page, 'goal-grade', '3')
      await k.tk('goal-save', 50); await reloadAfter(page, () => page.keyboard.press('Enter'))
      focus.goalEdit = await focusAfter(page, 'goal-h')
      const has = (await page.getByTestId('plan-rebuild').count()) > 0
      out.rebuildShown = has
      if (!has) return
      await k.tk('plan-rebuild', 3000); await page.keyboard.press('Enter')
      await expect(page.getByTestId('goal-notice')).toContainText('계획을 고쳤어요', { timeout: 120_000 })
      focus.rebuild = await focusAfter(page, 'plan-h'); await shotFocus(page, 'f9-focus-rebuild')
      out.copyAfterRebuild = await fitCopy(page)
    })
    if (ok) ok = await k.step('꼭지 한 문항 제출', async () => {
      await page.reload({ waitUntil: 'load' }); await settle(page)
      await page.locator('body').click({ position: { x: 1, y: 1 } })
      await k.tk('week-lesson-open', 3000)
      await Promise.all([page.waitForURL(/\/csat\/goal\/lesson\//, { timeout: 180_000 }), page.keyboard.press('Enter')])
      await page.getByRole('radio').first().waitFor({ timeout: 180_000 })
      await page.locator('body').click({ position: { x: 1, y: 1 } })
      await k.tsel('선지', (e) => e.role === 'radio'); await page.keyboard.press('Space')
      await k.tsel('제출', (e) => e.tag === 'button' && e.text === '제출', 60); await page.keyboard.press('Enter')
      await page.getByRole('button', { name: /^(다음|마치기|요약으로)/ }).first().waitFor({ timeout: 60_000 })
      focus.submit = await focusAfter(page, 'dcp-feedback-title'); await shotFocus(page, 'f9-focus-submit')
    })
    out.focus = focus; out.steps = k.steps; out.bankCell = bankCell; out.fit = fit; out.errors = errors
    fs.mkdirSync(path.dirname(f9State), { recursive: true })
    fs.writeFileSync(f9State, JSON.stringify({ email: acc.email, storage: await ctx.storageState(), bankCell }))
    writeLine(out)
    console.log(`[walk] F9-1 ${JSON.stringify({ focus: Object.fromEntries(Object.entries(focus).map(([a, v]) => [a, (v as { at: string }).at])), steps: k.steps.map((s) => `${String(s.step)}:${String(s.ok)}`), fit, bankCell, copy: out.copyAfterSave, rebuildShown: out.rebuildShown, errors })}`)
    await ctx.close()
  })

  test('F9-2 B-W24 — 견주기를 끝낸 화면에 해설 · 문장 목록이 한 번씩만 있는가 · 견주기 결과에 해설 가리킴(S58 · 390 · 1440)', async ({ browser }) => {
    const acc = await freshAccount(browser, 'wf-f9-cmp')
    console.log(`[walk] F9-2 합성 계정 ${acc.email}`)
    const l = LESSONS.find((x) => x.key === 'summary-g1-4f25e2c5')!
    const ctx = await browser.newContext({ storageState: acc.storageState, viewport: NARROW, baseURL: BASE, locale: 'ko-KR', timezoneId: 'Asia/Seoul' })
    await muteAnalytics(ctx)
    const page = await ctx.newPage()
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(`pageerror ${String(e).slice(0, 200)}`))
    await page.goto(`/csat/goal/lesson/${l.product}/${l.lesson}`, { waitUntil: 'load', timeout: 180_000 })
    await page.getByRole('radio').first().waitFor({ timeout: 180_000 })
    /** 해설 문장이 화면에 몇 번 · 문장 목록(근거 · 견주기)이 몇 개 · 「해설」 머리가 몇 개 */
    const count = (expl: string | null) => page.evaluate((ex) => {
      const root = document.querySelector('main') as HTMLElement
      const text = root.innerText
      const heads = Array.from(root.querySelectorAll('p')).filter((p) => p.innerText.trim() === '해설').length
      return {
        evidenceList: document.querySelectorAll('[data-testid="meaning-evidence-list"]').length,
        compareList: document.querySelectorAll('[data-testid="meaning-compare-list"]').length,
        result: document.querySelectorAll('[data-testid="meaning-compare-result"]').length,
        explanationHeads: heads,
        explanationTimes: ex ? text.split(ex).length - 1 : null,
        overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        // S58(10단계) — 견주기 결과 쪽 해설 자리의 가리킴 말
        ref: (document.querySelector('[data-testid="meaning-compare-explanation-ref"]') as HTMLElement | null)?.innerText.trim() ?? null,
      }
    }, expl)
    const runOne = async (w: 'w390' | 'w1440') => {
      await page.getByRole('radio').first().click(); await page.getByRole('button', { name: '제출' }).click()
      await page.getByTestId('meaning-evidence').waitFor({ timeout: 60_000 })
      const r: Record<string, unknown> = { before: await count(null) }
      await page.getByTestId('meaning-evidence-list').locator('button').nth(1).click()
      const expl = await page.getByTestId('meaning-evidence-compare').locator('p.font-body').first().textContent().catch(() => null)
      const key = expl ? expl.trim().slice(0, 60) : null
      r.explanation = key
      r.picked = await count(key)
      await page.screenshot({ path: path.join(SHOTS, `f9-bw24-${w}-picked.png`), fullPage: true })
      await page.getByTestId('meaning-compare-toggle').click()
      await page.locator('[aria-label="견줄 선택지"] button').first().click()
      r.compareOpen = await count(key)
      await page.getByTestId('meaning-compare-list').locator('button').nth(2).click()
      await page.getByTestId('meaning-compare-result').waitFor({ timeout: 30_000 })
      r.done = await count(key)
      await page.screenshot({ path: path.join(SHOTS, `f9-bw24-${w}-done.png`), fullPage: true })
      const d = r.done as Awaited<ReturnType<typeof count>>
      r.once = d.evidenceList + d.compareList === 1 && (key ? d.explanationTimes === 1 : d.explanationHeads <= 1)
      return r
    }
    const out: Record<string, unknown> = { phase: PHASE, id: 'f9-bw24', email: acc.email }
    out.w390 = await runOne('w390')
    await page.getByRole('button', { name: /^(다음|마치기)/ }).first().click()
    await page.setViewportSize(WIDE)
    await page.getByRole('radio').first().waitFor({ timeout: 60_000 })
    out.w1440 = await runOne('w1440')
    out.errors = errors
    writeLine(out)
    console.log(`[walk] F9-2 ${JSON.stringify(out).slice(0, 2500)}`)
    await ctx.close()
  })

  test('F9-3 S56 주 중간 — 꼭지가 둘 이상 남은 주에 하나를 마치고 돌아오면 새로 고치지 않아도 수가 맞는가(1440)', async ({ browser }) => {
    test.setTimeout(900_000)
    expect(fs.existsSync(f9State), 'F9-1 계정 상태 파일').toBe(true)
    await runS56(browser, [f9State], 'f9-s56-mid')
  })

  test('F9-4 B-W19 남은 둘 — 목표를 바꿔 「고치기」 뒤 · 꼭지 「제출」 뒤 초점(F9-1 계정 · 1440 · 키보드)', async ({ browser }) => {
    test.setTimeout(900_000)
    const st = readState(f9State)
    const ctx = await browser.newContext({ storageState: st.storage, viewport: WIDE, baseURL: BASE, locale: 'ko-KR', timezoneId: 'Asia/Seoul' })
    await muteAnalytics(ctx)
    const page = await ctx.newPage()
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(`pageerror ${String(e).slice(0, 200)}`))
    await page.goto('/csat/goal', { waitUntil: 'load', timeout: 180_000 })
    await settle(page)
    const k = keyboardWalker(page, 'f9b')
    const focus: Record<string, unknown> = {}
    const out: Record<string, unknown> = { phase: PHASE, id: 'f9-bw19-rest', email: st.email }
    await page.locator('body').click({ position: { x: 1, y: 1 } })
    const ok = await k.step('목표 바꿔 계획 고치기', async () => {
      await k.tk('goal-grade', 600); await arrowSelect(page, 'goal-grade', '3')
      await k.tk('goal-save', 50); await reloadAfter(page, () => page.keyboard.press('Enter'))
      focus.goalEdit = await focusAfter(page, 'goal-h')
      out.rebuildShown = (await page.getByTestId('plan-rebuild').count()) > 0
      if (!out.rebuildShown) return
      await k.tk('plan-rebuild', 3000); await page.keyboard.press('Enter')
      await expect(page.getByTestId('goal-notice')).toContainText('계획을 고쳤어요', { timeout: 120_000 })
      focus.rebuild = await focusAfter(page, 'plan-h'); await shotFocus(page, 'f9-focus-rebuild')
    })
    if (ok) await k.step('꼭지 한 문항 제출', async () => {
      await page.reload({ waitUntil: 'load' }); await settle(page)
      await page.locator('body').click({ position: { x: 1, y: 1 } })
      await k.tk('week-lesson-open', 3000)
      await Promise.all([page.waitForURL(/\/csat\/goal\/lesson\//, { timeout: 180_000 }), page.keyboard.press('Enter')])
      await page.getByRole('radio').first().waitFor({ timeout: 180_000 })
      await page.locator('body').click({ position: { x: 1, y: 1 } })
      await k.tsel('선지', (e) => e.role === 'radio'); await page.keyboard.press('Space')
      await k.tsel('제출', (e) => e.tag === 'button' && e.text === '제출', 60); await page.keyboard.press('Enter')
      await page.getByRole('button', { name: /^(다음|마치기|요약으로)/ }).first().waitFor({ timeout: 60_000 })
      focus.submit = await focusAfter(page, 'dcp-feedback-title'); await shotFocus(page, 'f9-focus-submit')
    })
    out.focus = focus; out.steps = k.steps; out.errors = errors
    writeLine(out)
    console.log(`[walk] F9-4 ${JSON.stringify(out).slice(0, 2500)}`)
    await ctx.close()
  })
})

/** 개발 DB 읽기 전용 클라이언트(12 · 13단계) — apps/web/.env.local 의 값(따옴표 벗김)으로 만든다. 값은 출력하지 않는다 */
function workfDb() {
  const env: Record<string, string> = {}
  try {
    for (const line of fs.readFileSync(path.resolve(process.cwd(), '.env.local'), 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
      if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '')
    }
  } catch { return null }
  const url = env.NEXT_PUBLIC_SUPABASE_URL
  const key = env.SUPABASE_SERVICE_ROLE_KEY
  return url && key ? createClient(url, key, { auth: { persistSession: false } }) : null
}

// ───────────── 12단계 화면 재검(2026-11-20 · f12) ─────────────
// B 의 S66 교재 보조 한 줄 — 13단계 권고 스위치 서버(f13p2 · CSAT_MAP_BANK_AUX=1)에서 함께 돈다
//   F12-2 고3 · 수능 새 합성 계정: 응답지 한 장(틀린 칸 있음) · 목표 · 계획에 「정확히 맞춘」 교재 → 그 교재 4꼭지를 정답으로 풀기 → 채울 칸 아래 교재 보조 한 줄
// 정답은 개발 DB(서비스 키 · 읽기만)의 문항 정답으로 고른다 — 이 시험은 화면 말을 보는 것이지 문항을 푸는 것이 아니다.
type F12Look = { id: string; reached: string | null; reachedRule: string | null; unjudgeable: string | null; aux: { cell: string; says: string }[]; overflow390: number; shots: string[] }
async function f12Look(page: Page, tag: string): Promise<F12Look> {
  const shots: string[] = []
  let overflow390 = 0
  for (const [name, vp] of [['1440', WIDE], ['390', NARROW]] as const) {
    await page.setViewportSize(vp)
    await page.waitForTimeout(500)
    if (name === '390') overflow390 = await overflowX(page)
    const file = `f12-${tag}-${name}.png`
    await page.screenshot({ path: path.join(SHOTS, file), fullPage: true })
    shots.push(file)
  }
  await page.setViewportSize(WIDE)
  const txt = async (sel: string) => ((await page.locator(sel).first().textContent().catch(() => null)) ?? null)?.replace(/\s+/g, ' ').trim() ?? null
  const aux = await page.locator('[data-testid^="bank-aux-"]').evaluateAll((els) => els.map((e) => ({ cell: (e.getAttribute('data-testid') ?? '').replace('bank-aux-', ''), says: (e as HTMLElement).innerText.trim() })))
  return { id: tag, reached: await txt('[data-testid="reached"]'), reachedRule: await page.locator('[data-testid="reached"]').first().getAttribute('data-score-met').catch(() => null), unjudgeable: await txt('[data-testid="unjudgeable-cells"]'), aux, overflow390, shots }
}
async function f12Sheet(page: Page, exam: string, wrong: number[], ago: number) {
  await page.getByTestId('open-sheet').click({ timeout: 15_000 })
  await page.getByTestId('sheet-exam').selectOption(exam, { timeout: 15_000 })
  await page.getByTestId('sheet-date').fill(daysAgo(ago))
  await page.getByTestId('sheet-finished-yes').check({ timeout: 15_000 })
  await page.getByTestId('sheet-bulk').fill(sheetOf(keyOf(exam), wrong), { timeout: 15_000 })
  await page.getByTestId('sheet-bulk-fill').click({ timeout: 15_000 })
  await expect(page.getByTestId('sheet-progress')).toHaveText('45문항 중 45문항에 답을 넣었어요.')
  if (await page.getByTestId('sheet-go-save').isVisible().catch(() => false)) await page.getByTestId('sheet-go-save').click()
  await reloadAfter(page, () => page.getByTestId('sheet-save').click({ timeout: 15_000 }))
  for (const id of ['sheet-blank-save', 'sheet-shift-save', 'sheet-same-save']) if (await page.getByTestId(id).isVisible().catch(() => false)) await reloadAfter(page, () => page.getByTestId(id).click())
}
async function f12Basis(page: Page, basis: Basis) {
  await page.getByTestId(`basis-${basis}`).check()
  await reloadAfter(page, () => page.getByTestId('basis-save').click())
}
async function f12Goal(page: Page, grade: number) {
  await page.getByTestId('goal-grade').selectOption(String(grade), { timeout: 15_000 })
  await page.getByTestId('goal-date').fill(inMonths(5))
  await page.getByTestId('goal-hours').fill('6')
  await reloadAfter(page, () => page.getByTestId('goal-save').click({ timeout: 15_000 }))
}
async function f12Open(browser: Browser, name: string) {
  const acc = await freshAccount(browser, name)
  console.log(`[walk] ${name} 합성 계정 ${acc.email}`)
  const ctx = await browser.newContext({ storageState: acc.storageState, viewport: WIDE, baseURL: BASE, locale: 'ko-KR', timezoneId: 'Asia/Seoul' })
  await muteAnalytics(ctx)
  const page = await ctx.newPage()
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(`pageerror ${String(e).slice(0, 200)}`))
  page.on('response', (r) => { if (r.status() >= 500) errors.push(`${r.status()} ${new URL(r.url()).pathname}`) })
  await page.goto('/csat/goal', { waitUntil: 'load', timeout: 180_000 })
  await settle(page)
  return { acc, ctx, page, errors }
}

test.describe('12단계 — S66 도달 말 · 확인할 수 없는 칸 · 교재 보조 한 줄(f12)', () => {
  test.skip(PHASE !== 'f13p2', 'WORKF_WALK_PHASE=f13p2(권고 스위치 · CSAT_MAP_BANK_AUX=1) 서버에서만 돈다(건너뜀은 통과가 아니다)')

  test('F12-2 정확히 맞춘 교재 4꼭지를 맞힌 뒤 채울 칸 아래 교재 보조 한 줄(390 · 1440)', async ({ browser }) => {
    test.setTimeout(1_200_000)
    const db = workfDb()
    expect(db, '개발 DB 서비스 키(읽기용)').not.toBeNull()
    const { acc, ctx, page, errors } = await f12Open(browser, 'wf-f12-aux')
    if (await page.getByTestId('basis-kice3').count()) await f12Basis(page, 'kice3')
    await f12Sheet(page, '2024', CFG.kice3.wrong, 20)
    await f12Goal(page, 2)
    const offers = await page.getByTestId('bank-offer').evaluateAll((els) => els.map((e) => ({ cell: (e.closest('[data-testid^="plan-material-"]')?.getAttribute('data-testid') ?? '').replace('plan-material-', ''), fit: e.getAttribute('data-fit'), product: e.getAttribute('data-product') })))
    const pick = offers.find((o) => o.cell && o.fit === 'exact' && o.product)
    const out: Record<string, unknown> = { phase: PHASE, id: 'f12-aux', email: acc.email, offers, pick }
    if (!pick) { out.noExact = true; writeLine(out); await ctx.close(); return }
    await page.getByTestId(`plan-material-${pick.cell}`).locator(`[data-product="${pick.product}"]`).getByTestId(`plan-product-add-${pick.cell}`).click({ timeout: 15_000 })
    await page.getByTestId('plan-save').click({ timeout: 15_000 })
    await expect(page.getByTestId('goal-notice')).toContainText('계획을 저장했어요', { timeout: 120_000 })
    await page.reload({ waitUntil: 'load' }); await settle(page)
    out.before = await f12Look(page, 'aux-before')
    // 그 교재의 단원 1 · 2 꼭지 1 · 2(4꼭지 · 8문항) — 정답을 DB 에서 읽어 고른다
    const units = (await db!.from('bank_unit').select('id, no').eq('product_id', pick.product!).order('no').limit(10)).data ?? []
    const lessons = (await db!.from('bank_lesson').select('id, unit_id, no').in('unit_id', units.map((u) => u.id)).lte('no', 2).limit(20)).data ?? []
    const unitNo = new Map(units.map((u) => [u.id, u.no as number]))
    lessons.sort((a, b) => (unitNo.get(a.unit_id) ?? 0) - (unitNo.get(b.unit_id) ?? 0) || (a.no as number) - (b.no as number))
    const solved: Record<string, unknown>[] = []
    for (const l of lessons.slice(0, 4)) {
      const links = (await db!.from('bank_lesson_item').select('pos, item_id').eq('lesson_id', l.id).order('pos').limit(10)).data ?? []
      const keys = (await db!.from('csat_dcp_items').select('id, answer_key').in('id', links.map((x) => x.item_id)).limit(10)).data ?? []
      const ans = new Map(keys.map((k) => [k.id as string, Number((k.answer_key as { answer?: number } | null)?.answer)]))
      await page.goto(`/csat/goal/lesson/${pick.product}/${l.id}`, { waitUntil: 'load', timeout: 180_000 })
      await page.getByRole('radio').first().waitFor({ timeout: 180_000 })
      await expect(page.getByTestId('bank-lesson-starting')).toHaveCount(0, { timeout: 60_000 })
      let right = 0
      for (const x of links) {
        const a = ans.get(x.item_id as string) ?? 1
        await page.getByRole('radio').nth(a - 1).click({ timeout: 15_000 })
        await page.getByRole('button', { name: '제출' }).click({ timeout: 15_000 })
        await page.getByRole('button', { name: /^(다음|마치기|요약으로)/ }).first().waitFor({ timeout: 60_000 })
        if (await page.getByTestId('dcp-feedback-title').filter({ hasText: /정확|맞/ }).count()) right += 1
        await page.getByRole('button', { name: /^(다음|마치기)/ }).first().click({ timeout: 15_000 })
      }
      await page.getByTestId('bank-lesson-finished').waitFor({ timeout: 60_000 }).catch(() => {})
      solved.push({ lesson: String(l.id).slice(0, 8), items: links.length, right, finished: await page.getByTestId('bank-lesson-finished').count() > 0 })
    }
    out.solved = solved
    await page.goto('/csat/goal', { waitUntil: 'load', timeout: 180_000 })
    await settle(page)
    out.after = await f12Look(page, 'aux-after')
    out.errors = errors
    writeLine(out)
    console.log(`[walk] F12-2 ${JSON.stringify(out).slice(0, 3000)}`)
    await ctx.close()
  })
})

// ───────────── 15단계 새 유형 첫 권 16문항(2026-11-20 · 지시판 NOW_F 22:49) ─────────────
// 무관한 문장(R6-D2) 첫 권 — 꼭지마다 홀수 꼭지는 정답 · 짝수 꼭지는 오답을 내고 채점 말 · 해설 공개 · 선지 수 · 「Unknown type」 을 본다.
// 정답은 개발 DB(서비스 키 · 읽기만)에서 읽는다. 꼭지마다 첫 문항 채점 화면을 390 · 1440 으로 찍는다.
const F15_PRODUCT = process.env.F15_PRODUCT ?? 'bf15cd76'
test.describe('15단계 — 새 유형 첫 권 16문항(f13p2)', () => {
  test.skip(PHASE !== 'f13p2', 'WORKF_WALK_PHASE=f13p2 서버에서만 돈다(건너뜀은 통과가 아니다)')
  test('F15-1 새 유형 권 16문항 정답/오답 제출 · 해설 공개(390 · 1440)', async ({ browser }) => {
    test.setTimeout(1_500_000)
    const db = workfDb()
    expect(db, '개발 DB 서비스 키(읽기용)').not.toBeNull()
    const prods = (await db!.from('bank_product').select('id, title, state').limit(500)).data ?? []
    const prod = prods.find((p) => String(p.id).startsWith(F15_PRODUCT))
    expect(prod, `교재 ${F15_PRODUCT}`).toBeTruthy()
    const { acc, ctx, page, errors } = await f12Open(browser, 'wf-f15-new')
    if (await page.getByTestId('basis-kice3').count()) await f12Basis(page, 'kice3')
    await f12Sheet(page, '2024', CFG.kice3.wrong, 20)
    await f12Goal(page, 2)
    const units = (await db!.from('bank_unit').select('id, no').eq('product_id', prod!.id).order('no').limit(10)).data ?? []
    const lessons = (await db!.from('bank_lesson').select('id, unit_id, no').in('unit_id', units.map((u) => u.id)).limit(20)).data ?? []
    const unitNo = new Map(units.map((u) => [u.id, u.no as number]))
    lessons.sort((a, b) => (unitNo.get(a.unit_id) ?? 0) - (unitNo.get(b.unit_id) ?? 0) || (a.no as number) - (b.no as number))
    const items: Record<string, unknown>[] = []
    let li = 0
    for (const l of lessons) {
      li += 1
      const wantRight = li % 2 === 1
      const links = (await db!.from('bank_lesson_item').select('pos, item_id').eq('lesson_id', l.id).order('pos').limit(10)).data ?? []
      const keys = (await db!.from('csat_dcp_items').select('id, type, answer_key').in('id', links.map((x) => x.item_id)).limit(10)).data ?? []
      const meta = new Map(keys.map((k) => [k.id as string, { type: k.type as string, ans: Number((k.answer_key as { answer?: number; position?: number } | null)?.answer ?? (k.answer_key as { position?: number } | null)?.position) }]))
      await page.goto(`/csat/goal/lesson/${prod!.id}/${l.id}`, { waitUntil: 'load', timeout: 180_000 })
      await page.getByRole('radio').first().waitFor({ timeout: 180_000 }).catch(() => {})
      await expect(page.getByTestId('bank-lesson-starting')).toHaveCount(0, { timeout: 60_000 }).catch(() => {})
      let n = 0
      for (const x of links) {
        n += 1
        const m = meta.get(x.item_id as string)
        const radios = await page.getByRole('radio').count()
        const unknown = await page.getByText(/Unknown type/i).count()
        const row: Record<string, unknown> = { lesson: li, n, item: String(x.item_id).slice(0, 8), type: m?.type, key: m?.ans, radios, unknown }
        if (!radios || !m || !Number.isFinite(m.ans)) { row.stuck = true; items.push(row); break }
        const pick = wantRight ? m.ans : (m.ans % radios) + 1
        row.pick = pick
        await page.getByRole('radio').nth(pick - 1).click({ timeout: 15_000 })
        await page.getByRole('button', { name: '제출' }).click({ timeout: 15_000 })
        await page.getByRole('button', { name: /^(다음|마치기|요약으로)/ }).first().waitFor({ timeout: 60_000 })
        const title = ((await page.getByTestId('dcp-feedback-title').first().textContent().catch(() => '')) ?? '').trim()
        const saidRight = /정확|맞/.test(title) && !/틀|아니/.test(title)
        row.title = title.slice(0, 80)
        row.graded = saidRight === wantRight ? 'ok' : 'MISGRADE'
        const fb = page.locator('[data-testid^="dcp-feedback"]')
        row.feedback = ((await fb.evaluateAll((els) => els.map((e) => (e as HTMLElement).innerText).join(' | ')).catch(() => '')) ?? '').replace(/\s+/g, ' ').slice(0, 500)
        row.unknownAfter = await page.getByText(/Unknown type/i).count()
        if (n === 1) {
          for (const [name, vp] of [['1440', WIDE], ['390', NARROW]] as const) {
            await page.setViewportSize(vp); await page.waitForTimeout(400)
            if (name === '390') row.overflow390 = await overflowX(page)
            await page.screenshot({ path: path.join(SHOTS, `f15-l${li}-${wantRight ? 'right' : 'wrong'}-${name}.png`), fullPage: true })
          }
          await page.setViewportSize(WIDE)
        }
        items.push(row)
        await page.getByRole('button', { name: /^(다음|마치기)/ }).first().click({ timeout: 15_000 })
      }
      await page.getByTestId('bank-lesson-finished').waitFor({ timeout: 60_000 }).catch(() => {})
      items.push({ lesson: li, finished: await page.getByTestId('bank-lesson-finished').count() > 0 })
    }
    const out = { phase: PHASE, id: 'f15-new', email: acc.email, product: prod, lessons: lessons.length, items, errors, pageFails: PAGE_FAILS }
    writeLine(out)
    console.log(`[walk] F15-1 ${JSON.stringify(out).slice(0, 4000)}`)
    await ctx.close()
  })
})

// ───────────── 13단계 켠 상태 전체 걷기(2026-11-20 · f13 · 지시판 NOW_F 20:00 1번) ─────────────
// B 공개 직전 권고 스위치(_f/B_LAUNCH_FINAL.md §1): CSAT_MAP_ENGINE=v5 · CSAT_GOAL_KICE3_ONLY=1 · CSAT_MAP_REACH_RULE=judgeable3 · CSAT_MAP_BANK_AUX=1 · CSAT_MAP_CELL_MIX=1 · CSAT_MAP_BAND_FIT=1(로컬 서버만).
//   f13p1(서버 시계 실제−15일): 처음 온 고3 · 수능 학습자 — 응답지 → 목표 → 계획(교재) → 첫 꼭지(firstWalk · 390 조작 · 390/1440 사진)
//   f13p2(실제 시각): 2주 점검(키보드 1440) → 다음 꼭지(키보드) → 응답지 세 장(모두 맞힘 · 날짜 12 · 7 · 2일 전) → 도달 표시 · 확인할 수 없는 칸 · 교재 보조 한 줄
// 17단계(2026-11-21): F13_BASIS=g1|g2 로 같은 틀을 고1 · 고2 학습자(학평 기준)로 돈다 — 학평 회차가 적어 같은 회차를 날짜만 달리 넣는다
const F13B = (process.env.F13_BASIS ?? 'kice3') as Basis
const F13_SHEETS_BY: Record<Basis, [string, number][]> = { kice3: [['2025', 12], ['M2706', 7], ['2024', 2]], g1: [['H2609G1', 12], ['H2606G1', 7], ['H2603G1', 2]], g2: [['H2603G2', 12], ['H2606G2', 7], ['H2609G2', 2]] }
// 응답지 세 장에서 틀릴 문항(F13_SHEET_WRONG="21,26,…") — 비우면 모두 맞힘. 이웃 카드 경로(B 17단계 답): 내용 일치 · 빈칸 · 함축을 계속 틀린 학습자
const F13_SHEET_WRONG = (process.env.F13_SHEET_WRONG ?? '').split(',').map(Number).filter((n) => n > 0)
// 넷째 응답지(F13_FOURTH="회차:며칠전") — 도달 「한 번 더 확인」 뒤 다음 응답지에서 「확정」 으로 바뀌는지 본다(지시판 20:45)
const F13_SHEETS: [string, number][] = process.env.F13_FOURTH ? [...F13_SHEETS_BY[F13B], [process.env.F13_FOURTH.split(':')[0], Number(process.env.F13_FOURTH.split(':')[1] ?? 1)]] : F13_SHEETS_BY[F13B]
test.describe('13단계 1 — 켠 상태 · 서버 시계 실제−15일(f13p1)', () => {
  test.skip(PHASE !== 'f13p1', 'WORKF_WALK_PHASE=f13p1 서버에서만 돈다(건너뜀은 통과가 아니다)')
  test('F13-1 처음 온 고3 · 수능 학습자 — 응답지 → 목표 → 계획 → 첫 꼭지', async ({ browser }) => {
    await firstWalk(browser, F13B)
  })
})
test.describe('13단계 2 — 켠 상태 · 실제 시각(f13p2)', () => {
  test.skip(PHASE !== 'f13p2', 'WORKF_WALK_PHASE=f13p2 서버에서만 돈다(건너뜀은 통과가 아니다)')
  test('F13-2 2주 점검 → 다음 꼭지 → 응답지 세 장 → 도달 표시(키보드 1440 · 390/1440 사진)', async ({ browser }) => {
    test.setTimeout(1_800_000)
    const st = JSON.parse(fs.readFileSync(statePath(F13B), 'utf8')) as { email: string; storage: Storage; bankCell: string | null; lessonDone: boolean }
    console.log(`[walk] F13-2 이어 쓰는 합성 계정 ${st.email}`)
    const w = await openWalk(browser, F13B, st.storage)
    const { page } = w
    await page.setViewportSize(WIDE)
    await look(w, 'p2-open', '2주 뒤 처음 연 학습지도')
    const k = keyboardWalker(page, 'f13')
    await page.setViewportSize(WIDE)
    await page.locator('body').click({ position: { x: 1, y: 1 } })
    let ok = await k.step('다음에 할 것 링크', async () => { await k.tk('next-step-link', 60); await page.keyboard.press('Enter'); await page.waitForTimeout(500) })
    const afterLink = await focusRing(page)
    // 점검 — 남은 점검마다 제안 첫 단추(모두 이어 가기가 있으면 그것)
    for (let i = 0; ok && i < 15 && (await page.getByTestId('checkpoint').count()) > 0; i++) {
      ok = await k.step(`점검 ${i + 1}`, async () => {
        await k.tsel('점검 단추', (e) => e.tag === 'button' && !!e.testid && /^(keep-all-collecting|propose-|ack-)/.test(e.testid), 3000)
        await page.keyboard.press('Enter')
        await expect(page.getByTestId('goal-notice')).toBeVisible({ timeout: 240_000 })
        await page.reload({ waitUntil: 'load' }); await settle(page); await page.setViewportSize(WIDE); await page.locator('body').click({ position: { x: 1, y: 1 } })
      })
    }
    await look(w, 'p2-checked', '2주 점검을 마친 뒤')
    await page.setViewportSize(WIDE)
    // 다음 꼭지 — 키보드로 끝까지
    let lesson2 = false
    if (ok && (await page.getByTestId('week-lesson-open').count()) > 0) {
      await page.locator('body').click({ position: { x: 1, y: 1 } })
      ok = await k.step('다음 꼭지 열기', async () => { await k.tk('week-lesson-open', 3000); await Promise.all([page.waitForURL(/\/csat\/goal\/lesson\//, { timeout: 180_000 }), page.keyboard.press('Enter')]); await page.getByRole('radio').first().waitFor({ timeout: 180_000 }) })
      await page.locator('body').click({ position: { x: 1, y: 1 } })
      for (let n = 1; ok && n <= 6 && (await page.getByTestId('bank-lesson-finished').count()) === 0; n++) ok = await k.step(`꼭지 문항 ${n}`, async () => { await kbdLessonItem(page, k, n); await page.waitForTimeout(400) })
      lesson2 = await page.getByTestId('bank-lesson-finished').waitFor({ timeout: 60_000 }).then(() => true).catch(() => false)
      if (lesson2) ok = await k.step('학습지도로 돌아가기', async () => {
        await k.tsel('학습지도로 돌아가기', (e) => e.tag === 'a' && e.text.includes('학습지도로 돌아가기'), 60)
        await Promise.all([page.waitForURL(/\/csat\/goal(\?|#|$)/, { timeout: 180_000 }), page.keyboard.press('Enter')])
        await settle(page)
      })
    }
    // 응답지 세 장(모두 맞힘) — 넣을 때마다 화면을 본다
    const sheets: Record<string, unknown>[] = []
    for (const [exam, ago] of F13_SHEETS) {
      try {
        await page.setViewportSize(WIDE)
        await f12Sheet(page, exam, F13_SHEET_WRONG, ago)
        const l = await f12Look(page, `sheet-${exam}`)
        sheets.push({ exam, ago, ok: true, reached: l.reached, reachedScoreMet: l.reachedRule, unjudgeable: l.unjudgeable, aux: l.aux, overflow390: l.overflow390 })
      } catch (e) {
        sheets.push({ exam, ago, ok: false, msg: (e instanceof Error ? e.message : String(e)).split(/\r?\n/)[0].slice(0, 200) })
        await page.goto('/csat/goal', { waitUntil: 'load', timeout: 180_000 }); await settle(page)
      }
    }
    await look(w, 'p2-reach', '응답지 세 장을 넣은 뒤 — 도달 표시')
    const final = await f12Look(page, 'final')
    // 화면 맨 위 상태 · 다음에 할 것 · 전망 글(뜻이 통하는지 보려고 글을 남긴다)
    const textOf = async (id: string) => ((await page.getByTestId(id).first().textContent().catch(() => null)) ?? '').replace(/\s+/g, ' ').trim().slice(0, 600)
    const read = { next: await textOf('next-step'), reached: await textOf('reached'), unjudgeable: await textOf('unjudgeable-cells'), outlook: await textOf('outlook'), gap: await textOf('gap'),
      // B-W26(14단계) — 도달 판단에서 뺀 칸 · 도달 뒤 남은 칸 · 채울 칸마다의 표시 · 낯선 말 풀이
      reachSkipped: await textOf('reach-skipped-cells'), reachedLeft: await textOf('reached-cells-left'),
      reachMarks: await page.getByTestId('gap-reach-mark').evaluateAll((els) => els.map((e) => `${e.getAttribute('data-cell') ?? ''}: ${(e as HTMLElement).innerText.trim()}`)),
      gapTerms: await textOf('gap-terms') }
    // 17단계: s65 칸 결정 말(「교재 없는 칸」 · 「이웃 품목만」) — 화면 글에서 그 말이 든 줄을 모은다
    const bankLines = await page.evaluate(() => Array.from(new Set(document.body.innerText.split(/\n+/).map((s) => s.trim()).filter((s) => /교재 없는|이웃|한 단계 쉬운|한 단계 어려운|맞는 교재가 아직/.test(s))))).catch(() => [] as string[])
    ;(read as Record<string, unknown>).bankLines = bankLines.slice(0, 20)
    writeLine({ phase: PHASE, id: 'f13-p2', basis: F13B, email: st.email, afterLink, steps: k.steps, lesson2, sheets, final, read, pageFails: PAGE_FAILS })
    console.log(`[walk] F13-2 ${JSON.stringify({ steps: k.steps.map((s) => `${String(s.step)}:${String(s.ok)}`), lesson2, sheets, final, read }).slice(0, 4000)}`)
    await w.close()
  })
})

// ───────────── 고3 새 판 연기 확인(2026-11-21 · 지시판 13:35) ─────────────
// 8유형 권마다 첫 꼭지를 정답 · 오답 번갈아 제출 → 오채점 0 · 해설 · 꼭지 마침. 정답은 개발 DB 읽기로 미리 뽑은 f19/smoke-lessons.json.
//   WORKF_WALK_PHASE=k3smoke · 결과 walk-k3smoke.jsonl · shots/k3smoke-*.png
test.describe('고3 새 판 연기 확인', () => {
  test.skip(PHASE !== 'k3smoke', 'WORKF_WALK_PHASE=k3smoke 서버에서만 돈다(건너뜀은 통과가 아니다)')
  test('8유형 첫 꼭지 — 정답 · 오답 번갈아 제출', async ({ browser }) => {
    test.setTimeout(1_200_000)
    const plan = JSON.parse(fs.readFileSync(process.env.SMOKE_PLAN ?? 'D:/workspace/projects/_workspace-materials/work-f-data/f19/smoke-lessons.json', 'utf8')) as { what: string; product: string; lesson: string; items: { id: string; type: string; answer: number }[] }[]
    const acc = await freshAccount(browser, 'wf-k3smoke')
    const ctx = await browser.newContext({ storageState: acc.storageState, viewport: { width: 1440, height: 900 }, baseURL: BASE, locale: 'ko-KR', timezoneId: 'Asia/Seoul' })
    await muteAnalytics(ctx)
    const page = await ctx.newPage()
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(`pageerror ${String(e).slice(0, 200)}`))
    page.on('response', (r) => { if (r.status() >= 500) errors.push(`${r.status()} ${new URL(r.url()).pathname}`) })
    fs.mkdirSync(SHOTS, { recursive: true })
    let n = 0
    for (const l of plan) {
      await page.goto(`/csat/goal/lesson/${l.product}/${l.lesson}`, { waitUntil: 'load', timeout: 180_000 })
      const ok = await page.getByTestId('bank-lesson').waitFor({ timeout: 180_000 }).then(() => true).catch(() => false)
      if (!ok) { writeLine({ phase: PHASE, id: 'k3smoke', what: l.what, opened: false, says: ((await page.locator('main').textContent().catch(() => '')) ?? '').slice(0, 200) }); continue }
      await expect(page.getByTestId('bank-lesson-starting')).toHaveCount(0, { timeout: 60_000 })
      for (let i = 0; i < l.items.length; i++) {
        const it = l.items[i]
        const wantRight = n++ % 2 === 0
        await page.getByRole('radio').first().waitFor({ timeout: 60_000 })
        const radios = await page.getByRole('radio').count()
        const pick = wantRight ? it.answer : (it.answer % radios) + 1
        await page.getByRole('radio').nth(pick - 1).click({ timeout: 15_000 })
        await page.getByRole('button', { name: '제출' }).click({ timeout: 15_000 })
        const title = page.getByTestId('dcp-feedback-title')
        await title.waitFor({ timeout: 60_000 })
        const said = (await title.innerText()).trim()
        const saidRight = /정확해요/.test(said)
        const fb = ((await page.locator('main').innerText().catch(() => '')) ?? '')
        const after = fb.slice(fb.indexOf(said))
        const explain = after.replace(said, '').trim().length
        const showsAnswer = /정답/.test(after)
        await page.screenshot({ path: path.join(SHOTS, `k3smoke-${l.what}-${i + 1}.png`), fullPage: true })
        writeLine({ phase: PHASE, id: 'k3smoke', what: l.what, item: it.id.slice(0, 8), radios, answer: it.answer, pick, wantRight, saidRight, misgraded: wantRight !== saidRight, explainChars: explain, showsAnswer })
        await page.getByRole('button', { name: /^(다음|마치기)$/ }).first().click({ timeout: 15_000 })
      }
      const done = await page.getByTestId('bank-lesson-finished').waitFor({ timeout: 60_000 }).then(() => true).catch(() => false)
      writeLine({ phase: PHASE, id: 'k3smoke-done', what: l.what, finished: done })
    }
    writeLine({ phase: PHASE, id: 'k3smoke-errors', errors: [...new Set(errors)].slice(0, 20) })
  })
})
