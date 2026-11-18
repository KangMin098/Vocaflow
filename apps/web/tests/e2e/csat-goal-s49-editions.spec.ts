// apps/web/tests/e2e/csat-goal-s49-editions.spec.ts
//
// **학습지도 v5 — 교재 판 교체 뒤 평가 고리 한 바퀴(S49 §1-2).** S45 합성 학습자 셋(같은 계정 · S45 상태 파일)이
//   작업 A 의 판 교체(옛 판 닫힘 · 새 판 열림) 뒤에도 고리를 도는지 본다:
//   e1(실제 시각): 화면이 하던 판(닫힘)을 어떻게 말하나 → 점검 고르기 · 다시 계획 → 하던 판을 그대로 둔 채 계획 저장(닫힌 판 줄 저장) →
//                  다음 교재로 **새 판** 고르기 → 새 판 8꼭지 풀기(화면과 같은 API) → 교재 진행 · 이번 주에 할 것
//   e2(서버 시계 = 실제 + 15일): 그 칸의 2주 점검(실행) → 응답지 5 → 다시 계산
// 정답 파일 없이 푼다(맞힘 · 틀림은 문항 순번으로 정한 답 — 이 시험은 진행 · 점검이 도는지를 본다 · 채점은 서버 그대로). 문항 id 는 꼭지 화면에서 읽는다.
// 서버 시계를 앞으로 옮기는 단계라 마친 시각(DB 의 실제 시각)은 되돌리지 않는다 — 실행 점검은 「2주 가운데 1주」 로 나오는 것이 맞다(S49 §0: 직접 쓰기는 계획 줄뿐).
// ⚠️ 개발 DB 에 쓴다(S45 합성 계정 셋과 그 기록만). 분석 이벤트는 가로챈다.
// 실행: S49_PHASE=e1|e2 S49_STATE=<S45 상태 파일> S49_OUT=<파일> CSAT_GOAL_E2E=v5 PLAYWRIGHT_BASE_URL=http://localhost:3106 — 없으면 건너뛴다(건너뜀은 통과가 아니다).
import crypto from 'node:crypto'
import fs from 'node:fs'

import { expect, test, type APIRequestContext, type Page } from '@playwright/test'

const PHASE = process.env.S49_PHASE
const BASE = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3000'
const STATE = process.env.S49_STATE || 'test-results/s45-eval.json'
const OUT = process.env.S49_OUT || 'test-results/s49-editions.jsonl'
const STEP = process.env.S49_STEP || 'test-results/s49-step.json'

/** 다섯째 응답지(개발 DB 정답에서 읽기만 한 것) · 틀리는 문항 */
const SHEET5: Record<string, { exam: string; key: string; wrong: number[] }> = {
  g1: { exam: 'H2606G1', key: '451323145441551234525131524443212132533133224', wrong: [22, 24, 33] },
  g2: { exam: 'H2606G2', key: '531344535451122134131234434323122532552415455', wrong: [19, 23, 27, 31, 35, 39, 43, 6] },
  kice3: { exam: 'M2606', key: '255443144153313241123132425235514244345215335', wrong: [18, 20, 22, 24, 26, 28, 30, 32, 34, 36, 38, 40, 42, 44, 3] },
}
type Json = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any
interface S45 { email: string; storage: unknown }
const s45 = (): Record<string, S45> => JSON.parse(fs.readFileSync(STATE, 'utf8'))
const step = (): Record<string, Json> => (fs.existsSync(STEP) ? JSON.parse(fs.readFileSync(STEP, 'utf8')) : {})
const saveStep = (s: Record<string, Json>) => fs.writeFileSync(STEP, JSON.stringify(s, null, 1))
const emit = (who: string, check: string, ok: boolean | null, data: unknown) => fs.appendFileSync(OUT, JSON.stringify({ phase: PHASE, who, check, ok, data }) + '\n')
const ymd = (d: Date) => new Date(d.getTime() + 9 * 3_600_000).toISOString().slice(0, 10)
const sheetOf = (key: string, wrong: number[]) => [...key].map((d, i) => (wrong.includes(i + 1) ? String((Number(d) % 5) + 1) : d)).join('')
const short = (id: unknown) => String(id).slice(0, 8)

async function getView(req: APIRequestContext): Promise<Json> {
  const r = await req.get('/api/csat/goal-reach', { timeout: 180_000 }); expect(r.status(), 'GET goal-reach').toBe(200); return (await r.json()) as Json
}
async function post(req: APIRequestContext, body: Json): Promise<{ status: number; json: Json }> {
  const r = await req.post('/api/csat/goal-reach', { data: body, timeout: 180_000 })
  return { status: r.status(), json: (await r.json()) as Json }
}
async function mustPost(req: APIRequestContext, body: Json): Promise<Json> {
  const r = await post(req, body); expect(r.status, `${body.action}: ${JSON.stringify(r.json).slice(0, 200)}`).toBe(200); return r.json
}
async function afterReload(page: Page, click: () => Promise<void>) {
  await Promise.all([page.waitForEvent('load', { timeout: 180_000 }), click()])
  await page.getByTestId('goal-reach').waitFor({ timeout: 180_000 })
}
/** 꼭지 화면에서 문항 id 를 읽는다(화면이 받는 값 그대로) */
async function lessonItems(req: APIRequestContext, productId: string, lessonId: string): Promise<string[]> {
  const r = await req.get(`/csat/goal/lesson/${productId}/${lessonId}`, { timeout: 180_000 })
  expect(r.status(), '꼭지 화면').toBe(200)
  const html = (await r.text()).replace(/\\"/g, '"')
  return [...new Set([...html.matchAll(/"id":"([0-9a-f-]{36})","type":"/g)].map((m) => m[1]))]
}
const weekOf = (g: Json, cell: string) => ((g.bank?.week ?? []) as Json[]).find((t) => t.cell === cell) ?? null
const offersSaid = (g: Json) => Object.fromEntries(Object.entries((g.bank?.offers ?? {}) as Record<string, Json[]>).map(([c, os]) => [c, os.map((o) => `${short(o.id)}:${o.fit}${o.finished ? ':done' : ''}`)]))
const openLines = (g: Json) => ((g.view.lines ?? []) as Json[]).filter((l) => !l.closed)

test.describe.configure({ mode: 'serial' })
test.setTimeout(1_500_000)

for (const tag of ['g1', 'g2', 'kice3']) {
  test(`판 교체 뒤 평가 고리 — ${tag} · ${PHASE ?? '단계 없음'}`, async ({ browser }) => {
    test.skip(!PHASE || process.env.CSAT_GOAL_E2E !== 'v5', 'S49_PHASE · CSAT_GOAL_E2E=v5 · 3106 서버에서만(건너뜀은 통과가 아니다)')
    const acc = s45()[tag]
    const ctx = await browser.newContext({ storageState: acc.storage as never, viewport: { width: 1440, height: 900 }, baseURL: BASE, locale: 'ko-KR', timezoneId: 'Asia/Seoul' })
    await ctx.route('**/api/analytics/event', (route) => route.fulfill({ json: { ok: true } }))
    const page = await ctx.newPage()
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(`pageerror ${String(e).slice(0, 200)}`))
    page.on('response', (r) => { if (r.status() >= 500) errors.push(`${r.status()} ${new URL(r.url()).pathname}`) })
    const req = ctx.request
    await page.goto('/csat/goal', { waitUntil: 'load', timeout: 180_000 })
    await page.getByTestId('goal-reach').waitFor({ timeout: 180_000 })
    const st = step()

    if (PHASE === 'e1') {
      const g0 = await getView(req)
      // ⓐ 판 교체 직후 — 계획의 교재가 닫힌 판인가 · 서버가 무엇을 알리나
      emit(tag, 'e1-before', null, { editions: g0.view.editions ?? null, lines: openLines(g0).map((l) => `${l.cell}${l.product ? `[${short(l.product.id)}]` : ''}`), closedLines: ((g0.view.lines ?? []) as Json[]).filter((l) => l.closed && l.product).map((l) => `${l.cell}[${short(l.product.id)}]`), week: ((g0.bank?.week ?? []) as Json[]).filter((t) => t.kind === 'bank').map((t) => ({ cell: t.cell, p: short(t.productId), done: `${t.finished}/${t.total}`, edition: t.edition ?? null })), checkpoints: (g0.view.checkpoints ?? []).length })
      // 점검 고르기(첫 제안) · 채울 칸이 바뀌었으면 다시 계획
      for (const c of (g0.view.checkpoints ?? []) as Json[]) {
        const first = (c.result?.proposals ?? [])[0]
        await mustPost(req, { action: 'after_check', clientKey: crypto.randomUUID(), cell: c.cell, dueOn: c.dueOn, ...(first ? { kind: first.kind, method: first.method ?? null } : {}) })
      }
      let g1 = await getView(req)
      if (g1.view.planChange) { await mustPost(req, { action: 'plan', clientKey: crypto.randomUUID(), rebuild: true }); g1 = await getView(req) }
      const kept = openLines(g1).filter((l) => l.product)
      // ⓑ 하던(닫힌) 판을 그대로 둔 채 계획을 저장할 수 있는가 — 은행 목록에는 열린 판만 있어 전에는 「고를 수 없는 교재」 로 막혔다
      const same = openLines(g1).map((l) => ({ cell: l.cell, method: l.method, included: true, ...(l.product ? { product: { id: l.product.id, lessonsPerWeek: l.product.lessonsPerWeek } } : {}) }))
      const saveKept = kept.length ? await post(req, { action: 'plan', clientKey: crypto.randomUUID(), choices: same, dailyBasics: false }) : null
      emit(tag, 'ⓑ-save-with-closed-edition', saveKept ? saveKept.status === 200 : null, { kept: kept.map((l) => `${l.cell}[${short(l.product.id)}]`), status: saveKept?.status ?? null, error: saveKept && saveKept.status !== 200 ? saveKept.json : null, editions: g1.view.editions ?? null })
      // ⓒ 다음 교재 = 새 판 — 다 푼 교재가 있던 칸의 열린 교재(안 푼 것) 먼저 · 없으면 정확한 교재가 있는 첫 칸
      const g2 = await getView(req)
      const offers = (g2.bank?.offers ?? {}) as Record<string, Json[]>
      const lines = openLines(g2)
      const pick = (cells: string[]) => cells.map((c) => ({ c, o: (offers[c] ?? []).filter((o) => !o.finished).sort((a, b) => (a.fit === 'exact' ? -1 : 1) - (b.fit === 'exact' ? -1 : 1))[0] })).find((x) => x.o)
      const chosen = pick(lines.filter((l) => l.product).map((l) => l.cell)) ?? pick(lines.map((l) => l.cell)) ?? pick(Object.keys(offers))
      emit(tag, 'ⓒ-offers', !!chosen, { offers: offersSaid(g2), chosen: chosen ? { cell: chosen.c, id: short(chosen.o.id), fit: chosen.o.fit, band: chosen.o.band ?? null } : null })
      expect(chosen, '새 판 교재가 이 학습자의 칸 어딘가에 보여야 한다').toBeTruthy()
      const choices = lines.map((l) => ({ cell: l.cell, method: l.method, included: true, ...(l.cell === chosen!.c ? { product: { id: chosen!.o.id, lessonsPerWeek: 4 } } : l.product ? { product: { id: l.product.id, lessonsPerWeek: l.product.lessonsPerWeek } } : {}) }))
      if (!lines.some((l) => l.cell === chosen!.c)) choices.push({ cell: chosen!.c, method: 'basic', included: true, product: { id: chosen!.o.id, lessonsPerWeek: 4 } })
      await mustPost(req, { action: 'plan', clientKey: crypto.randomUUID(), choices, dailyBasics: false })
      // ⓓ 새 판 8꼭지를 화면과 같은 API 로 푼다
      const g3 = await getView(req)
      const rows = (g3.bank?.lessons?.[chosen!.o.id] ?? []) as Json[]
      let items = 0, correct = 0
      for (const r of rows) {
        await mustPost(req, { action: 'lesson_start', lessonId: r.lessonId })
        for (const itemId of await lessonItems(req, chosen!.o.id, r.lessonId)) {
          const g = await mustPost(req, { action: 'lesson_grade', lessonId: r.lessonId, itemId, answer: { choice: (items % 5) + 1 } })
          items++; if (g.correct === true) correct++
        }
        await mustPost(req, { action: 'lesson_finish', lessonId: r.lessonId })
      }
      const g4 = await getView(req)
      const w = weekOf(g4, chosen!.c)
      const done = ((g4.bank?.lessons?.[chosen!.o.id] ?? []) as Json[]).filter((r) => r.done).length
      emit(tag, 'ⓓ-solved-new-edition', rows.length > 0 && done === rows.length && items === rows.length * 2, { product: short(chosen!.o.id), lessons: rows.length, done, items, correct, week: w ? { done: `${w.finished}/${w.total}`, thisWeek: w.doneThisWeek, edition: w.edition ?? null } : null, progress: (g4.view.progress?.cells ?? []).find((c: Json) => c.cell === chosen!.c) ?? null })
      st[tag] = { cell: chosen!.c, product: chosen!.o.id }
      saveStep(st)
    }

    if (PHASE === 'e2') {
      const p = st[tag]
      const g0 = await getView(req)
      // ⓔ 2주 뒤 — 새 판으로 푼 칸의 실행 점검(마친 시각을 되돌리지 않아 「2주 가운데 1주」 가 맞다)
      const cp = ((g0.view.checkpoints ?? []) as Json[]).find((c) => c.cell === p.cell)
      emit(tag, 'ⓔ-execution', !!cp && (cp.execution?.done ?? 0) >= 1, { cell: p.cell, checkpoint: cp ? { outcome: cp.result?.outcome, execution: cp.execution, message: cp.result?.message } : null, checkpoints: (g0.view.checkpoints ?? []).length })
      const cellOf = (g: Json) => (g.view.map?.cells?.[p.cell] ? `${g.view.map.cells[p.cell].state} ${g.view.map.cells[p.cell].correct}/${g.view.map.cells[p.cell].n}` : null)
      const before = { toFill: g0.view.gap?.order?.length ?? null, current: g0.view.gap?.currentGrade ?? null, cell: cellOf(g0) }
      // ⓕ 응답지 5 → 다시 계산
      const s = SHEET5[tag]
      await page.getByTestId('open-sheet').click()
      await page.getByTestId('sheet-exam').selectOption(s.exam)
      // 응답지 날짜는 실제 오늘 — 화면의 날짜 확인(sheet_precheck)은 실제 시각을 쓴다
      await page.getByTestId('sheet-date').fill(ymd(new Date()))
      await page.getByTestId('sheet-finished-yes').check()
      await page.getByTestId('sheet-bulk').fill(sheetOf(s.key, s.wrong))
      await page.getByTestId('sheet-bulk-fill').click()
      await afterReload(page, () => page.getByTestId('sheet-save').click())
      const g1 = await getView(req)
      const after = { toFill: g1.view.gap?.order?.length ?? null, current: g1.view.gap?.currentGrade ?? null, cell: cellOf(g1) }
      emit(tag, 'ⓕ-recompute', JSON.stringify(before) !== JSON.stringify(after), { before, after, checkpoints: ((g1.view.checkpoints ?? []) as Json[]).map((c) => `${c.cell}:${c.result?.outcome}`), outlook: g1.view.outlook?.level ?? null })
    }
    if (errors.length) emit(tag, 'errors', false, errors)
    expect(errors).toEqual([])
    await ctx.close()
  })
}
