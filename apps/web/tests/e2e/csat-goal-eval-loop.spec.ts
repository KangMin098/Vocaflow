// apps/web/tests/e2e/csat-goal-eval-loop.spec.ts
//
// **학습지도 v5 — 평가 고리를 두 바퀴(S45 §1).** 새 합성 학습자 셋(고1 잘함 · 고2 보통 · 고3 · 수능 약함)으로
//   진단(응답지 2장) → 목표 → 계획(열린 교재 1권 · 주 4꼭지) → 교재를 다 풂 → 2주 점검(실행 · 응답지) → 새 응답지 → 다시 계획(다음 교재)
//   → 다음 교재를 풂 → 새 응답지 → 「목표 도달 / 아직」 까지. 서버 시계를 세 번 옮긴다(실제 − 30일 · −15일 · 실제).
//   p1(T0 = 실제 − 30일): 계정 · 기준 · 목표 · 응답지 1 · 2 · 계획(교재 1)
//   p2a · p2b(T0 + 15일): 교재 8꼭지를 모두 풂(p2a — 마친 시각은 1 · 2주차로 되돌려 적을 목록) · 세션이 되돌려 적은 뒤 p2b → ① 실행 점검 → 응답지 3 → ③ 다시 계산 → 점검 고르기 · 다시 계획 → ② 다음 교재 · ④ 줄 교재가 없을 때의 말
//   p3a · p3b(실제): 다음 교재를 풂(p3a · 3 · 4주차로 되돌림) → 응답지 4(p3b) → ⑤ 도달 / 아직 · 남은 칸 · 전망
// 꼭지 풀이는 화면과 같은 API(lesson_start · lesson_grade · lesson_finish)로 낸다. 정답은 세션이 개발 DB 에서 읽기만 한 파일(S45_KEYS)로 고른다.
// 서버 시계를 옮긴 단계에서는 DB 가 적는 「마친 시각」 이 실제 시각이라, 되돌릴 목록(S45_BACKDATE)을 남기고 세션이 **이 합성 계정의 bank_lesson_progress 행만** 그 단계 시각으로 고친다.
// 결과는 EVAL_OUT(JSON 줄)에 남긴다 — 문서 _f/B_EVAL_LOOP.md 의 근거. ⚠️ 개발 DB 에 쓴다(새 합성 계정과 그 기록만). 분석 이벤트는 가로챈다.
// 실행: S45_PHASE=p1|p2|p3 S45_T0=<ISO> S45_STATE=<파일> EVAL_OUT=<파일> CSAT_GOAL_E2E=v5 PLAYWRIGHT_BASE_URL=http://localhost:3106 — 없으면 건너뛴다(건너뜀은 통과가 아니다).
import crypto from 'node:crypto'
import fs from 'node:fs'

import { expect, test, type APIRequestContext, type Page } from '@playwright/test'

import { freshAccount } from './utils/fresh-account'

const PHASE = process.env.S45_PHASE
const BASE = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3000'
const STATE = process.env.S45_STATE || 'test-results/s45-eval.json'
const OUT = process.env.EVAL_OUT || 'test-results/s45-eval.jsonl'
/** 열린 교재의 꼭지 · 문항 · 정답(개발 DB 에서 읽기만 한 것 — 세션이 MCP 조회로 만든 파일) */
const KEYS = process.env.S45_KEYS ? (JSON.parse(fs.readFileSync(process.env.S45_KEYS, 'utf8')) as { lessons: Record<string, string[]>; items: Record<string, string[]>; keys: Record<string, number> }) : null
/** 마친 시각을 되돌려 적을 목록 — 서버 시계를 옮긴 단계라 DB 의 실제 시각을 그 단계 시각으로(세션이 이 합성 계정 행만 고친다) */
const BACKDATE = process.env.S45_BACKDATE || 'test-results/s45-backdate.jsonl'
const T0 = new Date(process.env.S45_T0 || Date.now())
const DAY = 86_400_000
const at = (d: number) => new Date(T0.getTime() + d * DAY)
const ymd = (d: Date) => new Date(d.getTime() + 9 * 3_600_000).toISOString().slice(0, 10)
const sheetOf = (key: string, wrong: number[]) => [...key].map((d, i) => (wrong.includes(i + 1) ? String((Number(d) % 5) + 1) : d)).join('')
const range = (a: number, b: number, step = 1) => Array.from({ length: Math.floor((b - a) / step) + 1 }, (_, i) => a + i * step)

/** 학습자 셋 — 응답지 넷(p1 둘 · p2 하나 · p3 하나) · 틀리는 문항 · 교재 맞힘 비율 */
interface Learner { tag: string; basis: 'g1' | 'g2' | 'kice3'; grade: string; ability: string; lessonRate: number; exams: [string, string][]; wrong: number[][] }
const LEARNERS: Learner[] = [
  { tag: 'g1', basis: 'g1', grade: '1', ability: '잘함', lessonRate: 0.9,
    exams: [['H2503G1', '452353243224144533321151442245134125535112432'], ['H2506G1', '311524234415232531152151443434212532543125454'], ['H2509G1', '415524244215111243321322533525131242355333544'], ['H2603G1', '444513544221122432125535434523112143543135253']],
    wrong: [[20, 23, 24, 31, 33], [21, 24, 32, 34], [22, 24, 33], [23, 34]] },
  { tag: 'g2', basis: 'g2', grade: '2', ability: '보통', lessonRate: 0.6,
    exams: [['H2503G2', '511322345212543225134155233444152132433124544'], ['H2506G2', '125453143241321152525315435423313142532224544'], ['H2509G2', '153523244312135241212131332423255145334254445'], ['H2603G2', '132522145223114145152422433443155445243135233']],
    wrong: [range(18, 45, 3).concat([4, 9, 13]), range(19, 45, 3).concat([5, 11]), range(18, 45, 4).concat([6]), range(20, 45, 4)] },
  { tag: 'kice3', basis: 'kice3', grade: '2', ability: '약함', lessonRate: 0.35,
    exams: [['2024', '514323434251511231154125423324225434434125533'], ['2025', '215314345231152241353125443324122545344125234'], ['M2706', '213531145341522543132122334424122145433515554'], ['H2607G3', '222514455411211341315334433553324445224215355']],
    wrong: [range(18, 45, 2).concat([3, 7, 12, 15]), range(19, 45, 2).concat([2, 8, 14]), range(18, 45, 2), range(20, 45, 2).concat([30, 34])] },
]
interface LearnerState { email: string; storage: unknown; product1?: { id: string; cell: string; title: string }; product2?: { id: string; cell: string; title: string } | null; log: Record<string, unknown> }
type State = Record<string, LearnerState>
const load = (): State => (fs.existsSync(STATE) ? (JSON.parse(fs.readFileSync(STATE, 'utf8')) as State) : {})
const save = (s: State) => fs.writeFileSync(STATE, JSON.stringify(s, null, 1))
const emit = (who: string, check: string, ok: boolean | null, data: unknown) => fs.appendFileSync(OUT, JSON.stringify({ phase: PHASE, who, check, ok, data }) + '\n')

async function afterReload(page: Page, click: () => Promise<void>) {
  await Promise.all([page.waitForEvent('load', { timeout: 180_000 }), click()])
  await page.getByTestId('goal-reach').waitFor({ timeout: 180_000 })
}
async function putSheet(page: Page, exam: string, day: string, answers: string) {
  await page.getByTestId('open-sheet').click()
  await page.getByTestId('sheet-exam').selectOption(exam)
  await page.getByTestId('sheet-date').fill(day)
  await page.getByTestId('sheet-finished-yes').check()
  await page.getByTestId('sheet-bulk').fill(answers)
  await page.getByTestId('sheet-bulk-fill').click()
  await afterReload(page, () => page.getByTestId('sheet-save').click())
}
type Json = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any
async function getView(req: APIRequestContext): Promise<Json> {
  const r = await req.get('/api/csat/goal-reach', { timeout: 180_000 }); expect(r.status(), 'GET goal-reach').toBe(200); return (await r.json()) as Json
}
async function post(req: APIRequestContext, body: Json): Promise<Json> {
  const r = await req.post('/api/csat/goal-reach', { data: body, timeout: 180_000 }); const j = (await r.json()) as Json
  expect(r.status(), `${body.action}: ${JSON.stringify(j).slice(0, 200)}`).toBe(200); return j
}
const kindsByStep = (view: Json) => (view.gap?.steps ?? []).map((s: Json) => ({ grade: s.grade, kinds: s.toFill.map((g: Json) => `${g.cell}:${g.kind}:${g.status.state}`) }))
const weakFirst = (view: Json) => (view.gap?.steps ?? []).every((s: Json) => { const k = s.toFill.map((g: Json) => g.kind); const i = k.indexOf('confirm'); return i < 0 || k.slice(i).every((x: string) => x === 'confirm') })
const summary = (view: Json) => ({
  stage: view.stage, target: view.gap?.targetGrade ?? null, current: view.gap?.currentGrade ?? null, toFill: view.gap?.order?.length ?? null, minimumMet: view.gap?.minimumMet ?? null,
  outlook: view.outlook?.level ?? null, weeksLeft: view.alloc?.weeks?.length ?? null, lines: (view.lines ?? []).filter((l: Json) => !l.closed).map((l: Json) => `${l.cell}${l.product ? `[${String(l.product.id).slice(0, 8)}]` : ''}`),
})

/** 그 교재의 꼭지를 모두 푼다 — 맞힘 비율대로(결정적) · 마친 시각은 days 의 단계 시각으로 되돌려 적을 목록에 남긴다 */
async function solveProduct(req: APIRequestContext, email: string, productId: string, rate: number, days: number[]): Promise<{ lessons: number; items: number; correct: number }> {
  if (!KEYS) throw new Error('정답 파일(S45_KEYS)이 없다')
  const lessons = KEYS.lessons[productId] ?? []
  if (!lessons.length) throw new Error(`교재 ${productId} 의 꼭지를 정답 파일에서 찾지 못함`)
  let items = 0, correct = 0
  for (const [li, lessonId] of lessons.entries()) {
    await post(req, { action: 'lesson_start', lessonId })
    for (const itemId of KEYS.items[lessonId] ?? []) {
      const key = KEYS.keys[itemId]
      const right = ((items * 37) % 100) / 100 < rate // 결정적 — 문항 순번으로 맞힘 / 틀림
      const g = await post(req, { action: 'lesson_grade', lessonId, itemId, answer: { choice: right ? key : (key % 5) + 1 } })
      items++; if (g.correct === true) correct++
    }
    await post(req, { action: 'lesson_finish', lessonId })
    const when = at(days[Math.min(days.length - 1, Math.floor(li / Math.ceil(lessons.length / days.length)))]).toISOString()
    fs.appendFileSync(BACKDATE, JSON.stringify({ email, lessonId, when }) + '\n')
  }
  return { lessons: lessons.length, items, correct }
}

test.describe.configure({ mode: 'serial' })
test.setTimeout(1_500_000)

for (const L of LEARNERS) {
  test(`평가 고리 — ${L.tag}(${L.ability}) · ${PHASE ?? '단계 없음'}`, async ({ browser }) => {
    test.skip(!PHASE || process.env.CSAT_GOAL_E2E !== 'v5', 'S45_PHASE · CSAT_GOAL_E2E=v5 · 시계를 옮긴 서버에서만(건너뜀은 통과가 아니다)')
    const st = load()
    const acc = PHASE === 'p1' ? await freshAccount(browser, `goal-eval-${L.tag}`) : { email: st[L.tag].email, storageState: st[L.tag].storage }
    const ctx = await browser.newContext({ storageState: acc.storageState as never, viewport: { width: 1440, height: 900 }, baseURL: BASE, locale: 'ko-KR', timezoneId: 'Asia/Seoul' })
    await ctx.route('**/api/analytics/event', (route) => route.fulfill({ json: { ok: true } }))
    const page = await ctx.newPage()
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(`pageerror ${String(e).slice(0, 200)}`))
    page.on('response', (r) => { if (r.status() >= 500) errors.push(`${r.status()} ${new URL(r.url()).pathname}`) })
    const req = ctx.request
    await page.goto('/csat/goal', { waitUntil: 'load', timeout: 180_000 })
    await page.getByTestId('goal-reach').waitFor({ timeout: 180_000 })
    console.log(`[s45] ${PHASE} ${L.tag} ${acc.email}`)

    if (PHASE === 'p1') {
      await page.getByTestId(`basis-${L.basis}`).check()
      await afterReload(page, () => page.getByTestId('basis-save').click())
      await page.getByTestId('goal-grade').selectOption(L.grade)
      await page.getByTestId('goal-date').fill(ymd(at(150)))
      await page.getByTestId('goal-hours').fill('6')
      await afterReload(page, () => page.getByTestId('goal-save').click())
      await putSheet(page, L.exams[0][0], ymd(at(-20)), sheetOf(L.exams[0][1], L.wrong[0]))
      await putSheet(page, L.exams[1][0], ymd(at(-6)), sheetOf(L.exams[1][1], L.wrong[1]))
      const g = await getView(req)
      // 계획 — 지금 채울 칸 줄 그대로 · 교재가 정확히 닿는 첫 칸에 교재 1권(주 4꼭지 → 8꼭지가 2주에 끝난다)
      const offers = (g.bank?.offers ?? {}) as Record<string, Json[]>
      const lines = (g.view.lines ?? []) as Json[]
      const cell = lines.map((l) => l.cell).find((c: string) => (offers[c] ?? []).some((o) => o.fit === 'exact')) ?? lines.map((l) => l.cell).find((c: string) => (offers[c] ?? []).length > 0)
      const offer = cell ? (offers[cell].find((o) => o.fit === 'exact') ?? offers[cell][0]) : null
      emit(L.tag, 'p1-start', null, { ...summary(g.view), kinds: kindsByStep(g.view), offerCells: Object.fromEntries(Object.entries(offers).map(([c, os]) => [c, os.map((o) => `${String(o.id).slice(0, 8)}:${o.fit}`)])) })
      expect(offer, '이 학습자의 채울 칸에 닿는 열린 교재가 있어야 고리를 돈다').not.toBeNull()
      const choices = lines.map((l) => ({ cell: l.cell, method: l.method, included: true, ...(l.cell === cell ? { product: { id: offer!.id, lessonsPerWeek: 4 } } : {}) }))
      await post(req, { action: 'plan', clientKey: crypto.randomUUID(), choices, dailyBasics: false })
      st[L.tag] = { email: acc.email, storage: await ctx.storageState(), product1: { id: offer!.id, cell: cell!, title: offer!.title }, log: {} }
      save(st)
      emit(L.tag, 'p1-plan', true, { cell, product: String(offer!.id).slice(0, 8), fit: offer!.fit, ...summary((await getView(req)).view) })
    }

    if (PHASE === 'p2a' && !st[L.tag].log.solved1) {
      const p1 = st[L.tag].product1!
      st[L.tag].log.solved1 = await solveProduct(req, acc.email, p1.id, L.lessonRate, [2, 9])
      save(st)
      emit(L.tag, 'p2a-solved', true, st[L.tag].log.solved1)
    }

    if (PHASE === 'p2b') {
      const p1 = st[L.tag].product1!
      const solved = st[L.tag].log.solved1
      const g0 = await getView(req)
      // ① 실행 점검 — 교재를 다 마친 뒤 그 칸의 점검이 「계획한 2주 가운데 2주」 · 교재 진행 8/8
      const cp = (g0.view.checkpoints ?? []).find((c: Json) => c.cell === p1.cell)
      const bankRows = (g0.bank?.lessons?.[p1.id] ?? []) as Json[]
      const ok1 = !!cp && cp.execution?.weeks >= 1 && cp.execution?.done === cp.execution?.weeks && bankRows.length > 0 && bankRows.every((r) => r.done)
      emit(L.tag, '①-execution', ok1, { solved, checkpoint: cp ? { outcome: cp.result?.outcome, execution: cp.execution, message: cp.result?.message } : null, lessonsDone: `${bankRows.filter((r) => r.done).length}/${bankRows.length}`, checkpoints: (g0.view.checkpoints ?? []).length })
      // 칸 값은 교재로 바뀌지 않는다(정본 규칙 7) — 응답지를 넣기 전 그 칸 상태를 적어 둔다
      const before = { ...summary(g0.view), cellState: g0.view.map?.cells?.[p1.cell] ? `${g0.view.map.cells[p1.cell].state} ${g0.view.map.cells[p1.cell].correct}/${g0.view.map.cells[p1.cell].n}` : null, kinds: kindsByStep(g0.view) }
      await putSheet(page, L.exams[2][0], ymd(at(13)), sheetOf(L.exams[2][1], L.wrong[2]))
      const g1 = await getView(req)
      const after = { ...summary(g1.view), cellState: g1.view.map?.cells?.[p1.cell] ? `${g1.view.map.cells[p1.cell].state} ${g1.view.map.cells[p1.cell].correct}/${g1.view.map.cells[p1.cell].n}` : null, kinds: kindsByStep(g1.view) }
      // ③ 새 응답지 뒤 다시 계산 — 칸 · 채울 칸 · 전망 가운데 무엇이든 응답지에 따라 다시 나온다(같아도 계산은 돈다 — 값을 적는다)
      emit(L.tag, '③-recompute', JSON.stringify(before) !== JSON.stringify(after), { before, after, planChange: g1.view.planChange ?? null })
      // 응답지 점검 — 이번 주기 새 응답지로
      const cps = (g1.view.checkpoints ?? []) as Json[]
      emit(L.tag, 'p2-checkpoints', null, cps.map((c) => ({ cell: c.cell, outcome: c.result?.outcome, window: c.result?.window, execution: c.execution, proposals: (c.result?.proposals ?? []).map((p: Json) => p.kind) })))
      for (const c of cps) {
        const first = (c.result?.proposals ?? [])[0]
        await post(req, { action: 'after_check', clientKey: crypto.randomUUID(), cell: c.cell, dueOn: c.dueOn, ...(first ? { kind: first.kind, method: first.method ?? null } : {}) })
      }
      let g2 = await getView(req)
      if (g2.view.planChange) { await post(req, { action: 'plan', clientKey: crypto.randomUUID(), rebuild: true }); g2 = await getView(req) }
      // ② 바뀐 값으로 다시 계획 — 단계마다 약한 칸 앞(S-6) · 다 푼 교재 칸에 다음 교재(이웃 next) 또는 줄 교재 없음
      const offers = (g2.bank?.offers ?? {}) as Record<string, Json[]>
      const finishedCell = offers[p1.cell] ?? []
      const nextOffer = Object.entries(offers).flatMap(([c, os]) => os.filter((o) => !o.finished && o.id !== p1.id).map((o): Json => ({ cell: c, ...o })))
        .sort((a, b) => Number(b.next) - Number(a.next) || (a.fit === 'exact' ? -1 : 1))[0] ?? null
      emit(L.tag, '②-replan', weakFirst(g2.view), { ...summary(g2.view), kinds: kindsByStep(g2.view), p1Cell: { cell: p1.cell, offers: finishedCell.map((o) => `${String(o.id).slice(0, 8)}:${o.fit}:finished=${o.finished}:next=${o.next}`) }, next: nextOffer ? { cell: nextOffer.cell, id: String(nextOffer.id).slice(0, 8), fit: nextOffer.fit, next: nextOffer.next } : null })
      // ④ 줄 교재가 없을 때 — 다 푼 칸의 화면 말
      await page.reload(); await page.getByTestId('goal-reach').waitFor({ timeout: 180_000 })
      const mat = page.getByTestId(`plan-material-${p1.cell}`)
      const said = (await mat.count()) ? ((await mat.first().textContent()) ?? '').replace(/\s+/g, ' ').trim() : '(이 칸 줄이 계획에 없음)'
      const week = page.getByTestId('week-tasks')
      const weekSaid = (await week.count()) ? ((await week.first().textContent()) ?? '').replace(/\s+/g, ' ').trim().slice(0, 400) : '(이번 주에 할 것 없음)'
      emit(L.tag, '④-no-next', null, { material: said.slice(0, 500), week: weekSaid, hasNextAnywhere: !!nextOffer })
      // 다음 교재로 계획(있으면) — 그 칸 줄에 넣고 나머지는 그대로
      if (nextOffer) {
        const lines = ((g2.view.lines ?? []) as Json[]).filter((l) => !l.closed)
        const choices = lines.map((l) => ({ cell: l.cell, method: l.method, included: true, ...(l.cell === nextOffer.cell ? { product: { id: nextOffer.id, lessonsPerWeek: 4 } } : l.product ? { product: { id: l.product.id, lessonsPerWeek: l.product.lessonsPerWeek } } : {}) }))
        if (!lines.some((l) => l.cell === nextOffer.cell)) choices.push({ cell: nextOffer.cell, method: 'basic', included: true, product: { id: nextOffer.id, lessonsPerWeek: 4 } })
        await post(req, { action: 'plan', clientKey: crypto.randomUUID(), choices, dailyBasics: false })
        st[L.tag].product2 = { id: nextOffer.id, cell: nextOffer.cell, title: nextOffer.title }
      } else st[L.tag].product2 = null
      save(st)
      emit(L.tag, 'p2-end', null, summary((await getView(req)).view))
    }

    if (PHASE === 'p3a' && st[L.tag].log.solved2 === undefined) {
      const p2 = st[L.tag].product2
      st[L.tag].log.solved2 = p2 ? await solveProduct(req, acc.email, p2.id, Math.min(0.95, L.lessonRate + 0.1), [17, 24]) : null
      save(st)
      emit(L.tag, 'p3a-solved', true, st[L.tag].log.solved2)
    }

    if (PHASE === 'p3b') {
      const solved = st[L.tag].log.solved2
      const g0 = await getView(req)
      // ① 두 번째 주기 — 다음 교재를 다 마친 뒤 그 칸의 실행 점검(마친 시각 · 풀이 시각을 3 · 4주차로 되돌려 적은 뒤)
      const p2 = st[L.tag].product2
      if (p2) {
        const cp = (g0.view.checkpoints ?? []).find((c: Json) => c.cell === p2.cell)
        const rows = (g0.bank?.lessons?.[p2.id] ?? []) as Json[]
        emit(L.tag, '①-execution-round2', !!cp && cp.execution?.weeks >= 1 && cp.execution?.done === cp.execution?.weeks, { cell: p2.cell, checkpoint: cp ? { outcome: cp.result?.outcome, execution: cp.execution, message: cp.result?.message } : null, lessonsDone: `${rows.filter((r) => r.done).length}/${rows.length}` })
      }
      await putSheet(page, L.exams[3][0], ymd(at(28)), sheetOf(L.exams[3][1], L.wrong[3]))
      const g1 = await getView(req)
      // ⑤ 두 바퀴 뒤 — 도달 / 아직: 칸(최소선 · 남은 채울 칸)과 실제 점수(지금 등급) · 전망
      const reach = page.getByTestId('outlook')
      const outlookSaid = (await reach.count()) ? ((await reach.first().textContent()) ?? '').replace(/\s+/g, ' ').trim().slice(0, 500) : null
      const gapSaid = ((await page.getByTestId('gap').first().textContent()) ?? '').replace(/\s+/g, ' ').trim().slice(0, 300)
      emit(L.tag, '⑤-verdict', null, { solved, before: summary(g0.view), after: summary(g1.view), kinds: kindsByStep(g1.view), outlookSaid, gapSaid, scores: (g1.view.scores ?? g1.view.gap?.currentGrade ?? null) })
    }
    if (errors.length) emit(L.tag, 'errors', false, errors)
    expect(errors).toEqual([])
    await ctx.close()
  })
}
