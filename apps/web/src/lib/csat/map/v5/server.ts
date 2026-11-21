// apps/web/src/lib/csat/map/v5/server.ts
//
// 목표 도달 관리(v5) — 화면 한 벌 읽기와 쓰기(기록 부가 정보 · 점수만 기록 · 계획 · 한 것 표시 · 점검에서 고른 것). 서버 전용.
// userId 는 언제나 로그인 세션에서 온다(learnerContext). 쓰기는 새 표(csat_goal_*)에만 하고 기존 표는 건드리지 않는다.
// 계획 · 선택 · 점검 · 한 것 표시는 추가만 한다. 서버가 다시 계산한 값을 저장한다 — 화면이 보낸 계산 결과는 믿지 않는다.
// **학습지도는 문항을 내지 않는다(설계서 §0-보)** — 점검 문항 배치(placeCheck)는 닫았다.

import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { examLabelOf } from '@/lib/csat/exam-id'

import { composeGoalReach, keepAllOf, type ComposeInput, type GoalReachView } from './compose'
import { kice3Only, outlookStallOn, reachConfirmOn, reachRuleOf } from './engine'
import type { Track } from './cells'
import { loadShortChecksView, recordCheckMethod } from './check-server'
import type { ShortChecksView } from './check-view'
import { sameSheets, tooEarlySays, tooLateSays, type SameSheet } from './sheet-input'
import { CANON_REV, isBasis, parseCell, scoreTarget, type Basis, type CellId, type Grade } from './definition'
import { loadGoalReach, type GoalReachData } from './load'
import { LESSONS_PER_WEEK, levelBelow, methodsForCell, METHODS, type MethodId, type PlanChoice, type PlanLine } from './plan'
import { bankClient, loadLessonsDone, verifyPick } from './bank-server'
import { followPlanEditions } from './edition-server'
import type { EditionNote } from './edition'

export class GoalReachInputError extends Error {}
/** 닫은 경로를 부르면 내는 오류 — 라우트가 410 으로 답한다 */
export class GoalReachClosedError extends Error {}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const DATE = /^\d{4}-\d{2}-\d{2}$/
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/
type Obj = Record<string, unknown>
const obj = (v: unknown): Obj => { if (!v || typeof v !== 'object' || Array.isArray(v)) throw new GoalReachInputError('입력 형식이 맞지 않아요'); return v as Obj }
const intIn = (v: unknown, lo: number, hi: number): number | null => (v === null || v === undefined || v === '' ? null : Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi ? (v as number) : (() => { throw new GoalReachInputError('숫자 범위가 맞지 않아요') })())
const isMethod = (v: unknown): v is MethodId => METHODS.some((m) => m.id === v)

export { goalNow } from './server-clock'

/** 계획을 고치는 중의 계산 — 저장 직전에만 쓴다. mode: edit = 굳은 줄의 방법 · 분량만 · rebuild = 지금의 채울 칸으로 */
export interface PlanDraft { choices: PlanChoice[]; dailyBasics: boolean; mode: 'edit' | 'rebuild'; again?: CellId[] }
function inputOf(data: GoalReachData, asOf: string, override?: PlanDraft, lessonsDone: ComposeInput['lessonsDone'] = []): ComposeInput {
  const basis: Basis = data.basis.current ?? 'kice3'
  return {
    asOf, basis, pastBases: data.basis.past,
    goal: data.goal ? { targetGrade: data.goal.targetGrade, targetDate: data.goal.targetDate, weeklyMinutes: data.goal.weeklyMinutes, versionId: data.goal.versionId } : null,
    records: data.records,
    scores: [
      // 「지금 몇 등급」 은 이 기준의 시험 점수로만 말한다 — 다른 기준의 응답지와 독해만 넣은 기록은 쓰지 않는다(기준 사이의 환산 없음).
      // 점수만 넣은 기록은 어느 기준의 시험인지 알 수 없어 고3 · 수능 기준에서만 쓴다(지금까지와 같다)
      ...data.sessions.filter((s) => s.track === basis && s.scope === 'full').map((s) => ({ takenAt: s.takenAt, total: s.rawScore, grade: s.grade, source: 'sheet' as const, examId: s.examId })),
      ...(basis !== 'kice3' ? [] : data.scoreRecords).map((s) => ({ takenAt: s.takenAt, total: s.total ?? (s.listening !== null && s.reading !== null ? s.listening + s.reading : null), grade: s.grade, source: 'score_only' as const })),
    ],
    choices: override?.choices ?? data.plan?.choices ?? [],
    dailyBasics: override?.dailyBasics ?? data.plan?.dailyBasics ?? false,
    planAsOf: data.plan?.asOf ?? null,
    frozen: data.plan?.frozen ?? null,
    ...(override && data.plan ? { draft: { mode: override.mode, again: override.again } } : {}),
    kept: data.kept,
    explanations: data.explanations,
    noLevel: data.sessions.reduce<Partial<Record<Track, number>>>((m, s) => ({ ...m, [s.track]: (m[s.track] ?? 0) + s.noLevel }), {}),
    methodHistory: data.plan?.methodHistory ?? {},
    exams: data.exams,
    takenExamIds: data.sessions.map((s) => s.examId),
    done: data.done,
    decided: data.checks.filter((c) => c.kind === 'biweekly' && c.resolvedAt !== null).map((c) => ({ cell: c.cell, dueOn: c.dueOn, outcome: typeof c.result?.outcome === 'string' ? c.result.outcome : null, at: c.resolvedAt })),
    lessonsDone,
    // 도달 최소선(LONG_B 3단계 · 스위치 CSAT_MAP_REACH_RULE · 꺼지면 정본 그대로)
    ...(reachRuleOf() !== 'now' ? { reachRule: reachRuleOf() } : {}),
    // 전망 중간 신호(S52 · 스위치 CSAT_MAP_OUTLOOK_STALL · 꺼지면 키도 없다)
    ...(outlookStallOn() ? { outlookStall: true } : {}),
    // 도달 표시 두 단계(거짓 표시 줄이기 2 · 스위치 CSAT_MAP_REACH_CONFIRM · 꺼지면 키도 없다)
    ...(reachConfirmOn() ? { reachConfirm: true } : {}),
  }
}

/** 화면 한 벌 — 응답지 · 점수 기록 · 계획 · 한 것 표시만 읽는다(문항 풀은 읽지 않는다) */
export async function loadGoalReachView(db: SupabaseClient, userId: string, now: Date, override?: PlanDraft, labels?: Map<string, string>, bank?: SupabaseClient | null): Promise<{ view: GoalReachView; data: GoalReachData }> {
  const data = await withEditions(db, userId, await loadGoalReach(db, userId, labels))
  // 품목을 놓은 줄이 있을 때만 은행의 꼭지 완료를 읽는다(학습자 세션으로) — 진행률에만 들어간다
  const bankLines: PlanLine[] = (data.plan?.frozen.lines ?? []).filter((l) => l.material === 'bank_product' && l.product)
  const lessonsDone = bankLines.length ? await loadLessonsDone(bank === undefined ? await bankClient() : bank, bankLines) : []
  const view = composeGoalReach(inputOf(data, now.toISOString(), override, lessonsDone))
  return { view: data.editions?.length ? { ...view, editions: data.editions } : view, data }
}

/**
 * 계획의 교재 줄이 닫힌 판이면 새 판으로 잇는다(S49 · edition.ts) — 아직 시작하지 않은 교재만. 하던 판은 그대로 두고 알린다.
 * 읽을 때만 바꾼다(저장된 계획 행은 그대로 · 학습자가 다음에 저장하면 새 판 id 가 저장된다).
 */
async function withEditions(db: SupabaseClient, userId: string, data: GoalReachData): Promise<GoalReachData & { editions?: EditionNote[] }> {
  if (!data.plan) return data
  const f = await followPlanEditions(db, userId, { lines: data.plan.frozen.lines, choices: data.plan.choices })
  if (!f.notes.length) return data
  return { ...data, plan: { ...data.plan, choices: f.choices, frozen: { ...data.plan.frozen, lines: f.lines } }, editions: f.notes }
}

async function ownSession(db: SupabaseClient, userId: string, sessionId: unknown): Promise<string> {
  if (typeof sessionId !== 'string' || !UUID.test(sessionId)) throw new GoalReachInputError('기록 번호 형식이 맞지 않아요')
  const { data, error } = await db.from('csat_dx_session').select('id').eq('id', sessionId).eq('user_id', userId).maybeSingle()
  if (error) throw new Error(`기록 확인 실패: ${error.message}`)
  if (!data) throw new GoalReachInputError('내 기록이 아니에요')
  return sessionId
}

/** 시험 기록 한 회의 부가 정보 + 「전에 풀어 본 문항」 표시 + 범위(전체 · 독해만). 같은 기록에 다시 보내면 그 값으로 바뀐다(이 표들은 이 기능이 새로 만든 것) */
export async function saveRecordMeta(db: SupabaseClient, userId: string, raw: unknown): Promise<{ ok: true }> {
  const b = obj(raw)
  const sessionId = await ownSession(db, userId, b.sessionId)
  if (b.takenTime !== undefined && b.takenTime !== null && !(typeof b.takenTime === 'string' && TIME.test(b.takenTime))) throw new GoalReachInputError('시각 형식이 맞지 않아요')
  if (b.scope !== undefined && b.scope !== 'full' && b.scope !== 'reading') throw new GoalReachInputError('응답지 범위가 맞지 않아요')
  const seen = Array.isArray(b.seenBefore) ? [...new Set(b.seenBefore.filter((n): n is number => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= 45))] : []
  const { error } = await db.from('csat_goal_session_meta').upsert({
    session_id: sessionId, user_id: userId, taken_time: (b.takenTime as string | null | undefined) ?? null,
    report_raw_score: intIn(b.reportRawScore, 0, 100), report_grade: intIn(b.reportGrade, 1, 9), solved_through: intIn(b.solvedThrough, 0, 45), marks_asked: b.marksAsked === true, scope: b.scope === 'reading' ? 'reading' : 'full',
  }, { onConflict: 'session_id' })
  if (error) throw new Error(`기록 부가 정보 저장 실패: ${error.message}`)
  if (seen.length) {
    const { error: me } = await db.from('csat_goal_response_mark').upsert(seen.map((item_no) => ({ session_id: sessionId, item_no, user_id: userId, seen_before: true })), { onConflict: 'session_id,item_no' })
    if (me) throw new Error(`풀어 본 문항 표시 저장 실패: ${me.message}`)
  }
  return { ok: true }
}

/** 점수만 넣은 기록 — 답 45개가 없다(정보가 없는 회차 · 사설 모의고사 포함). 지도는 비고 풀 회차를 추천한다 */
export async function saveScoreRecord(db: SupabaseClient, userId: string, raw: unknown, today: string): Promise<{ id: string }> {
  const b = obj(raw)
  if (typeof b.clientKey !== 'string' || !UUID.test(b.clientKey)) throw new GoalReachInputError('요청을 처리하지 못했어요. 화면을 새로 고친 뒤 다시 해 주세요')
  if (typeof b.examLabel !== 'string' || b.examLabel.trim().length < 1 || b.examLabel.length > 60) throw new GoalReachInputError('어느 시험인지 적어 주세요')
  if (typeof b.takenAt !== 'string' || !DATE.test(b.takenAt) || b.takenAt > today || b.takenAt < '2010-01-01') throw new GoalReachInputError('시험 본 날짜를 확인해 주세요')
  const listening = intIn(b.listening, 0, 37), reading = intIn(b.reading, 0, 63)
  let total = intIn(b.total, 0, 100)
  const grade = intIn(b.grade, 1, 9)
  if (listening !== null && reading !== null) {
    if (total !== null && total !== listening + reading) throw new GoalReachInputError('듣기와 독해 점수의 합이 총점과 달라요')
    total = listening + reading
  }
  if (total === null && grade === null) throw new GoalReachInputError('점수나 등급 가운데 하나는 넣어 주세요')
  const { data: prior } = await db.from('csat_goal_score_record').select('id').eq('user_id', userId).eq('client_key', b.clientKey).maybeSingle()
  if (prior) return { id: prior.id as string }
  const { data, error } = await db.from('csat_goal_score_record').insert({ user_id: userId, exam_label: b.examLabel.trim(), taken_at: b.takenAt, taken_time: typeof b.takenTime === 'string' && TIME.test(b.takenTime) ? b.takenTime : null, total_score: total, listening_score: listening, reading_score: reading, grade, client_key: b.clientKey }).select('id').single()
  if (error) throw new Error(`점수 기록 저장 실패: ${error.message}`)
  return { id: data.id as string }
}

function parseChoices(raw: unknown): PlanChoice[] {
  if (!Array.isArray(raw)) throw new GoalReachInputError('계획 선택 형식이 맞지 않아요')
  return raw.slice(0, 60).map((x) => {
    const c = obj(x)
    if (typeof c.cell !== 'string' || !parseCell(c.cell)) throw new GoalReachInputError('칸 이름이 맞지 않아요')
    const cell = c.cell as CellId
    const out: PlanChoice = { cell }
    if (c.method !== undefined) { if (!isMethod(c.method) || !methodsForCell(cell).some((m) => m.id === c.method)) throw new GoalReachInputError('이 칸에서 고를 수 없는 방법이에요'); out.method = c.method }
    if (c.itemsPerWeek !== undefined) out.itemsPerWeek = intIn(c.itemsPerWeek, 1, 40) ?? undefined
    if (c.included !== undefined) out.included = c.included === true
    if (c.priority !== undefined) out.priority = intIn(c.priority, 0, 999) ?? undefined
    // 은행 품목 — id 와 주당 꼭지 수만 받는다(제목은 서버가 은행에서 다시 읽는다 · verifyProducts)
    if (c.product !== undefined && c.product !== null) {
      const p = obj(c.product)
      if (typeof p.id !== 'string' || !UUID.test(p.id)) throw new GoalReachInputError('교재 번호 형식이 맞지 않아요')
      const n = intIn(p.lessonsPerWeek ?? LESSONS_PER_WEEK.base, LESSONS_PER_WEEK.min, LESSONS_PER_WEEK.max)!
      out.product = { id: p.id.toLowerCase(), title: '', lessonsPerWeek: n }
    }
    return out
  })
}

type Reason = 'initial' | 'learner_edit' | 'check_adjust' | 'new_record' | 'goal_change'
type Log = { cell: CellId | null; field: string; offered?: unknown; from?: unknown; to?: unknown }[]
async function insertPlan(db: SupabaseClient, userId: string, now: Date, draft: PlanDraft, reason: Reason, clientKey: string, methodHistory: Record<string, MethodId[]>, log: Log): Promise<{ planId: number; view: GoalReachView }> {
  const { choices, dailyBasics } = draft
  const { data: prior } = await db.from('csat_goal_plan').select('id').eq('user_id', userId).eq('client_key', clientKey).maybeSingle()
  const { view, data } = await loadGoalReachView(db, userId, now, draft)
  if (prior) return { planId: prior.id as number, view }
  if (!view.gap || !view.alloc || !data.goal) throw new GoalReachInputError('목표와 응답지가 먼저 필요해요')
  const byCell = new Map(choices.map((c) => [c.cell, c]))
  const { data: row, error } = await db.from('csat_goal_plan').insert({
    // 계획은 기준마다 따로다 — 어느 기준의 계획인지 goal 에 적는다(고3 · 수능 기준의 goal_version_id 는 기존 목표 표의 것 · 고1 · 고2 는 기준 표의 행 번호라 여기 넣지 않는다)
    user_id: userId, goal_version_id: (data.basis.current ?? 'kice3') === 'kice3' ? data.goal.versionId : null, goal: { ...data.goal, basis: data.basis.current ?? 'kice3' }, canon_rev: CANON_REV,
    // 처음 세운 계획의 시점을 주차의 기준으로 유지한다(고칠 때마다 1주차로 돌아가지 않게)
    as_of: data.plan?.asOf ?? now.toISOString(),
    gap: { currentGrade: view.gap.currentGrade, targetGrade: view.gap.targetGrade, order: view.gap.order.map((g) => ({ cell: g.cell, step: g.step, state: g.status.state, n: g.status.n, correct: g.status.correct })) },
    lines: view.lines.map((l) => ({ ...l, ...(byCell.get(l.cell)?.priority !== undefined ? { priority: byCell.get(l.cell)!.priority } : {}) })),
    // 이 판이 굳은 계획이 된다 — 줄과 주차(지난 주 포함)를 그대로 저장하고, 다음에 학습자가 고칠 때까지 다시 만들지 않는다
    allocation: { ...view.alloc, dailyBasics, methodHistory, savedAt: now.toISOString() },
    reason, client_key: clientKey,
  }).select('id').single()
  if (error) throw new Error(`계획 저장 실패: ${error.message}`)
  if (log.length) {
    const { error: le } = await db.from('csat_goal_choice').insert(log.map((l) => ({ user_id: userId, plan_id: row.id, cell: l.cell, field: l.field, offered: l.offered ?? null, from_value: l.from ?? null, to_value: l.to ?? null })))
    if (le) throw new Error(`선택 기록 저장 실패: ${le.message}`)
  }
  return { planId: row.id as number, view: (await loadGoalReachView(db, userId, now)).view }
}

/**
 * 계획 저장 — 학습자가 고른 것이 기준이 된다. 앞 계획과 달라진 것을 선택 기록에 남긴다.
 * 저장한 계획은 굳는다(S8 §0-2). rebuild: true = 「채울 칸이 바뀌었어요 — 계획을 고칠까요?」 에 고친다고 답한 것(지금의 채울 칸으로 이번 주부터 다시 만든다).
 * 그 밖의 저장은 굳은 줄의 방법 · 분량 · 넣기만 바꾼다. 어느 쪽이든 지난 주의 줄과 한 것 표시는 그대로 남는다.
 */
export async function savePlan(db: SupabaseClient, userId: string, raw: unknown, now: Date): Promise<{ planId: number; view: GoalReachView }> {
  const b = obj(raw)
  if (typeof b.clientKey !== 'string' || !UUID.test(b.clientKey)) throw new GoalReachInputError('요청을 처리하지 못했어요. 화면을 새로 고친 뒤 다시 해 주세요')
  const data = await withEditions(db, userId, await loadGoalReach(db, userId))
  const rebuild = b.rebuild === true && data.plan !== null
  // 다시 만들 때는 앞서 고른 방법 · 분량은 잇되 순서는 지금의 채울 칸 순서를 따른다
  const choices: PlanChoice[] = rebuild ? data.plan!.choices.map((c) => ({ cell: c.cell, method: c.method, itemsPerWeek: c.itemsPerWeek, included: c.included, ...(c.product ? { product: c.product } : {}) })) : parseChoices(b.choices ?? [])
  if (!rebuild) await verifyProducts(choices, data.basis.current ?? 'kice3', data.plan?.choices ?? [], new Set((data.editions ?? []).flatMap((n) => (n.kind === 'kept' ? [n.productId] : []))))
  const dailyBasics = rebuild ? data.plan!.dailyBasics : b.dailyBasics === true
  const before = new Map((data.plan?.choices ?? []).map((c) => [c.cell, c]))
  const log: Log = []
  for (const c of choices) {
    const p = before.get(c.cell)
    if ((c.method ?? 'basic') !== (p?.method ?? 'basic')) log.push({ cell: c.cell, field: 'method', offered: methodsForCell(c.cell).map((m) => m.id), from: p?.method ?? 'basic', to: c.method ?? 'basic' })
    if (c.itemsPerWeek !== undefined && c.itemsPerWeek !== p?.itemsPerWeek) log.push({ cell: c.cell, field: 'amount', from: p?.itemsPerWeek ?? null, to: c.itemsPerWeek })
    if (c.included !== undefined && c.included !== (p?.included ?? true)) log.push({ cell: c.cell, field: 'include', from: p?.included ?? true, to: c.included })
    if (c.priority !== undefined && c.priority !== p?.priority) log.push({ cell: c.cell, field: 'order', from: p?.priority ?? null, to: c.priority })
    // 자료 고르기(교재 넣기 · 빼기 · 주당 꼭지 수) — 선택 기록의 「candidate」 칸에 남긴다
    const pick = (x: PlanChoice | undefined) => (x?.product ? { material: 'bank_product', id: x.product.id, lessonsPerWeek: x.product.lessonsPerWeek } : { material: 'past_items' })
    if (JSON.stringify(pick(c)) !== JSON.stringify(pick(p))) log.push({ cell: c.cell, field: 'candidate', from: pick(p), to: pick(c) })
  }
  if (dailyBasics !== (data.plan?.dailyBasics ?? false)) log.push({ cell: null, field: 'daily_basics', from: data.plan?.dailyBasics ?? false, to: dailyBasics })
  if (rebuild) {
    log.splice(0, log.length, { cell: null, field: 'adjust', to: { kind: 'rebuild_plan' } })
    // 계획을 고치면 앞 주기의 점검 물음을 닫는다(S9 1단계) — 그 칸들은 지금의 채울 칸에 따라 새 주기로 다시 계획되므로 같은 칸을 두 번 묻지 않는다.
    // 판정(그때 계산된 것)은 기록으로 남긴다. 고른 것은 없다(chosen = null · closedBy = rebuild)
    const pending = (await loadGoalReachView(db, userId, now)).view.checkpoints
    if (pending.length) {
      const { error } = await db.from('csat_goal_check').insert(pending.map((c) => ({ user_id: userId, plan_id: data.plan!.id, kind: 'biweekly', cell: c.cell, method: c.method, due_on: c.dueOn, items: [], short_of_items: c.result.outcome === 'insufficient' || c.result.outcome === 'collecting', result: { ...c.result, chosen: null, closedBy: 'rebuild' }, resolved_at: now.toISOString() })))
      if (error) throw new Error(`점검 닫기 저장 실패: ${error.message}`)
    }
  }
  return insertPlan(db, userId, now, { choices, dailyBasics, mode: data.plan && !rebuild ? 'edit' : 'rebuild' }, data.plan ? (rebuild ? 'new_record' : 'learner_edit') : 'initial', b.clientKey, data.plan?.methodHistory ?? {}, log)
}

/** 고른 품목이 정말 그 칸에 열린 품목인가 — 은행 함수로 다시 읽어 확인하고 제목을 은행의 것으로 채운다(화면이 보낸 제목은 쓰지 않는다) */
async function verifyProducts(choices: PlanChoice[], basis: Basis, prior: PlanChoice[], keptClosed: ReadonlySet<string> = new Set()): Promise<void> {
  const picked = choices.filter((c) => c.product)
  if (!picked.length) return
  const db = await bankClient()
  if (!db) throw new GoalReachInputError('교재를 확인하지 못했어요. 잠시 뒤 다시 저장해 주세요')
  for (const c of picked) {
    // 규칙 B(S37) — 그 칸에 지금 보이는 교재인지 · 붙는 꼴(fit)은 서버가 다시 낸다. 이미 놓여 있던 교재는 목록에서 밀려도 그대로 둔다
    const keep = prior.some((p) => p.cell === c.cell && p.product?.id === c.product!.id)
    // 하던(닫힌) 판을 그대로 둔 줄(S49) — 은행 목록에는 열린 판만 나오므로 앞 계획의 제목 · 붙는 꼴을 그대로 쓴다
    const before = keep && keptClosed.has(c.product!.id) ? prior.find((p) => p.cell === c.cell && p.product?.id === c.product!.id)?.product : undefined
    const ok = before ? { title: before.title, fit: before.fit } : await verifyPick(db, basis, c.cell, c.product!.id, keep)
    if (!ok) throw new GoalReachInputError('이 칸에서 고를 수 없는 교재예요')
    c.product = { ...c.product!, title: ok.title, ...(ok.fit ? { fit: ok.fit } : {}) }
  }
}

/** 「지금 계획 그대로」 — 채울 칸이 바뀌었다는 알림에 계획을 고치지 않겠다고 답한 것을 기록한다(추가만). 같은 주 · 같은 채울 칸으로는 다시 묻지 않는다 */
export async function keepPlan(db: SupabaseClient, userId: string, now: Date): Promise<{ view: GoalReachView }> {
  const { view, data } = await loadGoalReachView(db, userId, now)
  if (!view.planChange || !data.plan) throw new GoalReachInputError('지금 고를 것이 없어요')
  const { error } = await db.from('csat_goal_choice').insert({ user_id: userId, plan_id: data.plan.id, cell: null, field: 'adjust', offered: { added: view.planChange.added, removed: view.planChange.removed, goalChanged: view.planChange.goalChanged }, to_value: { kind: 'keep_plan', key: view.planChange.key } })
  if (error) throw new Error('선택 기록 저장 실패: ' + error.message)
  return { view: (await loadGoalReachView(db, userId, now)).view }
}

/** 「한 것 표시」 — 이번 주 계획 줄을 했다고 표시한다(추가만). 진행률에만 쓰고 칸 상태는 바뀌지 않는다 */
export async function markDone(db: SupabaseClient, userId: string, raw: unknown, now: Date): Promise<{ view: GoalReachView }> {
  const b = obj(raw)
  const { view, data } = await loadGoalReachView(db, userId, now)
  if (!view.progress || !data.plan) throw new GoalReachInputError('저장한 계획이 먼저 필요해요')
  const line = view.progress.cells.find((c) => c.cell === b.cell)
  if (!line) throw new GoalReachInputError('이번 주 계획에 없는 칸이에요')
  // 교재를 놓은 줄은 꼭지를 마치면 저절로 센다 — 손으로 표시하지 않는다(같은 것을 두 군데서 묻지 않는다)
  if (line.lessons) throw new GoalReachInputError('교재를 놓은 줄은 꼭지를 마치면 저절로 표시돼요')
  const { error } = await db.from('csat_goal_done').insert({ user_id: userId, plan_id: data.plan.id, cell: line.cell, week: view.progress.week, done: b.done === true })
  if (error) throw new Error(`한 것 표시 저장 실패: ${error.message}`)
  return { view: (await loadGoalReachView(db, userId, now)).view }
}

/**
 * 응답지를 저장하기 전에 — 같은 학습자 · 같은 회차 · 같은 실제 날짜의 기록이 이미 있는지 본다(S14 §1-1).
 * 응답지 저장은 기존 시험 기록 API(v4 와 함께 쓴다 · 계약을 바꾸지 않는다)가 하므로, 중복은 그 앞에서 이 확인으로 막는다.
 * 같은 회차를 **다른 날** 다시 본 것은 날짜가 달라 여기 걸리지 않는다 — 따로 들어간다.
 * 읽는 것: 본인 기록의 id · 넣은 시각 · 본인이 고른 답. 정오 · 점수 칸은 읽지 않는다.
 */
export async function precheckSheet(db: SupabaseClient, userId: string, raw: unknown, now?: Date): Promise<{ existing: SameSheet[] }> {
  const b = obj(raw)
  if (typeof b.examId !== 'string' || b.examId.length < 1 || b.examId.length > 20) throw new GoalReachInputError('시험을 골라 주세요')
  if (typeof b.takenAt !== 'string' || !DATE.test(b.takenAt)) throw new GoalReachInputError('본 날짜를 넣어 주세요')
  // 그 시험이 있기 전 날짜는 받지 않는다(S22) — 까닭을 말한다. 저장은 기존 API 가 하므로 여기(저장 전 확인)에서 막는다
  const early = tooEarlySays(b.examId, b.takenAt, examLabelOf(b.examId))
  if (early) throw new GoalReachInputError(early)
  // 오늘보다 뒤 날짜도 저장 전에 까닭을 말한다(작업 F · E2E-B-3) — 저장 API 는 「입력 형식이 맞지 않아요」 만 말한다
  const late = now ? tooLateSays(b.takenAt, now.toISOString()) : null
  if (late) throw new GoalReachInputError(late)
  const choices = obj(b.choices)
  const { data: sess, error } = await db.from('csat_dx_session').select('id, created_at').eq('user_id', userId).eq('exam_id', b.examId).eq('taken_at', b.takenAt).order('created_at', { ascending: true }).limit(20)
  if (error) throw new Error(`시험 기록 조회 실패: ${error.message}`)
  const sessions = ((sess ?? []) as Record<string, unknown>[]).map((s) => ({ id: String(s.id), enteredAt: String(s.created_at) }))
  if (sessions.length === 0) return { existing: [] }
  const { data: resp, error: e2 } = await db.from('csat_dx_response').select('session_id, item_no, chosen_option').in('session_id', sessions.map((s) => s.id)).limit(1000)
  if (e2) throw new Error(`응답 조회 실패: ${e2.message}`)
  const { data: metas, error: e3 } = await db.from('csat_goal_session_meta').select('session_id').eq('user_id', userId).in('session_id', sessions.map((s) => s.id))
  if (e3) throw new Error(`기록 정보 조회 실패: ${e3.message}`)
  const answers = Object.fromEntries(Array.from({ length: 45 }, (_, i) => [i + 1, typeof choices[i + 1] === 'number' ? (choices[i + 1] as number) : null]))
  return { existing: sameSheets(sessions, ((resp ?? []) as Record<string, unknown>[]).map((r) => ({ sessionId: String(r.session_id), no: Number(r.item_no), chosen: typeof r.chosen_option === 'number' ? r.chosen_option : null })), answers, new Set(((metas ?? []) as Record<string, unknown>[]).map((m) => String(m.session_id)))) }
}

/** 기준 고르기 · 바꾸기 — 학습자가 고른 것을 기록한다(추가만). 실제 학년은 묻지 않는다. 앞 기준의 기록은 지우지 않는다(「지난 기준 기록」) */
export async function chooseBasis(db: SupabaseClient, userId: string, raw: unknown): Promise<{ ok: true }> {
  const b = obj(raw)
  if (typeof b.clientKey !== 'string' || !UUID.test(b.clientKey)) throw new GoalReachInputError('요청을 처리하지 못했어요. 화면을 새로 고친 뒤 다시 해 주세요')
  if (!isBasis(b.basis)) throw new GoalReachInputError('고를 수 없는 기준이에요')
  if (kice3Only() && b.basis !== 'kice3') throw new GoalReachInputError('지금은 고3 · 수능 기준만 열려 있어요')
  const { data: prior } = await db.from('csat_goal_basis').select('id').eq('user_id', userId).eq('client_key', b.clientKey).maybeSingle()
  if (prior) return { ok: true }
  const { error } = await db.from('csat_goal_basis').insert({ user_id: userId, basis: b.basis, kind: 'choose', suggested: isBasis(b.suggested) ? b.suggested : null, client_key: b.clientKey })
  if (error) throw new Error(`기준 저장 실패: ${error.message}`)
  return { ok: true }
}

/** 고1 · 고2 기준의 목표 — 그 기준의 등급 · 목표일 · 주간 시간(추가만). 고3 · 수능 기준의 목표는 기존 목표 API 를 그대로 쓴다 */
export async function saveBasisGoal(db: SupabaseClient, userId: string, raw: unknown, today: string): Promise<{ ok: true }> {
  const b = obj(raw)
  if (typeof b.clientKey !== 'string' || !UUID.test(b.clientKey)) throw new GoalReachInputError('요청을 처리하지 못했어요. 화면을 새로 고친 뒤 다시 해 주세요')
  if (b.basis !== 'g1' && b.basis !== 'g2') throw new GoalReachInputError('이 기준의 목표는 여기서 정하지 않아요')
  if (kice3Only()) throw new GoalReachInputError('지금은 고3 · 수능 기준만 열려 있어요')
  const data = await loadGoalReach(db, userId)
  if (data.basis.current !== b.basis) throw new GoalReachInputError('지금 고른 기준과 달라요. 기준을 먼저 골라 주세요')
  const targetGrade = intIn(b.grade, 1, 9), minutes = intIn(b.weeklyMinutes, 1, 6000)
  if (targetGrade === null || !scoreTarget(targetGrade as Grade, b.basis)) throw new GoalReachInputError('이 기준에서 고를 수 없는 등급이에요')
  if (typeof b.date !== 'string' || !DATE.test(b.date) || b.date <= today) throw new GoalReachInputError('목표일은 오늘 뒤의 날짜로 정해 주세요')
  if (minutes === null) throw new GoalReachInputError('주간 시간을 정해 주세요')
  const { data: prior } = await db.from('csat_goal_basis').select('id').eq('user_id', userId).eq('client_key', b.clientKey).maybeSingle()
  if (prior) return { ok: true }
  const { error } = await db.from('csat_goal_basis').insert({ user_id: userId, basis: b.basis, kind: 'goal', target_grade: targetGrade, target_date: b.date, weekly_minutes: minutes, client_key: b.clientKey })
  if (error) throw new Error(`목표 저장 실패: ${error.message}`)
  return { ok: true }
}

/**
 * 「기초를 매일 조금씩」 을 켜면 칸의 주차 배분이 얼마나 달라지는가 — **고르기 전에** 알려 주려고 미리 계산한다(S11 2단계).
 * moved = 시작 주가 뒤로 밀리는 칸 수 · unplaced = 기간 안에 들어가지 못하게 되는 칸 수. 저장한 계획이 없거나 기초가 이미 켜져 있으면 null(말할 것이 없다).
 * 계산만 한다 — 아무것도 저장하지 않는다.
 */
export interface BasicsImpact { minutesPerWeek: number; moved: number; unplaced: number }
export function basicsImpactOf(data: GoalReachData, now: Date): BasicsImpact | null {
  if (!data.plan || data.plan.dailyBasics) return null
  const asOf = now.toISOString()
  const cur = composeGoalReach(inputOf(data, asOf)).alloc
  const next = composeGoalReach(inputOf(data, asOf, { choices: data.plan.choices, dailyBasics: true, mode: 'edit' })).alloc
  if (!cur || !next) return null
  const firstWeek = (weeks: { week: number; cells: CellId[] }[]) => { const m = new Map<CellId, number>(); for (const w of weeks) for (const c of w.cells) if (!m.has(c)) m.set(c, w.week); return m }
  const a = firstWeek(cur.weeks), b = firstWeek(next.weeks)
  let moved = 0, unplaced = 0
  for (const [cell, week] of a) { const to = b.get(cell); if (to === undefined) unplaced++; else if (to > week) moved++ }
  return { minutesPerWeek: next.basicsMinutes, moved, unplaced }
}

/**
 * 짧은 확인의 결과를 보고 고른 방법 — 기록하고, 계획의 「기초를 매일 조금씩」 줄에 반영한다(S10 1단계).
 * 저장한 계획이 있고 기초가 꺼져 있으면 켠 판을 새로 굳힌다(다른 줄은 그대로). 계획이 아직 없으면 기록만 하고, 계획을 세울 때 기초가 켜진 채로 시작한다.
 * 짧은 확인의 결과 자체는 계획 줄 · 칸 상태 · 채울 칸을 바꾸지 않는다 — 바뀌는 것은 학습자가 고른 기초 줄뿐이다.
 */
export async function chooseCheckMethod(db: SupabaseClient, userId: string, raw: unknown, now: Date): Promise<{ view: GoalReachView; checks: ShortChecksView; basicsImpact: BasicsImpact | null }> {
  const b = obj(raw)
  if (typeof b.clientKey !== 'string' || !UUID.test(b.clientKey)) throw new GoalReachInputError('요청을 처리하지 못했어요. 화면을 새로 고친 뒤 다시 해 주세요')
  const { methodId } = await recordCheckMethod(db, userId, b, now)
  const data = await loadGoalReach(db, userId)
  if (data.plan && !data.plan.dailyBasics) {
    await insertPlan(db, userId, now, { choices: data.plan.choices, dailyBasics: true, mode: 'edit' }, 'learner_edit', b.clientKey, data.plan.methodHistory, [{ cell: null, field: 'daily_basics', offered: { from: 'short_check', method: methodId }, from: false, to: true }])
  }
  const after = await loadGoalReachView(db, userId, now)
  return { view: after.view, checks: await loadShortChecksView(db, userId, now, after.data.basis.current ?? 'kice3'), basicsImpact: basicsImpactOf(after.data, now) }
}

/** **닫은 경로** — 학습지도는 문항을 내서 풀게 하지 않는다(설계서 §0-보). 시작 점검 · 2주 점검의 문항 배치는 더 하지 않는다 */
export async function placeCheck(): Promise<never> {
  throw new GoalReachClosedError('이 화면은 문항을 내지 않아요. 밖에서 푼 응답지를 넣어 주세요')
}

/** 2주 점검에서 학습자가 고른 것을 기록하고 계획에 반영한다(같은 방법 유지 · 다른 방법 · 난도 낮추기). 판정은 서버가 다시 계산한 것만 쓴다 */
export async function chooseAfterCheck(db: SupabaseClient, userId: string, raw: unknown, now: Date): Promise<{ view: GoalReachView }> {
  const b = obj(raw)
  if (typeof b.clientKey !== 'string' || !UUID.test(b.clientKey)) throw new GoalReachInputError('요청을 처리하지 못했어요. 화면을 새로 고친 뒤 다시 해 주세요')
  const { view, data } = await loadGoalReachView(db, userId, now)
  const check = view.checkpoints.find((c) => c.cell === b.cell && c.dueOn === b.dueOn)
  if (!check) throw new GoalReachInputError('지금 고를 점검이 아니에요')
  const chosen = check.result.proposals.find((p) => p.kind === b.kind && (p.method ?? null) === (b.method ?? null)) ?? null
  if (check.result.outcome !== 'filled' && !chosen) throw new GoalReachInputError('제안에 없는 선택이에요')
  const { error } = await db.from('csat_goal_check').insert({ user_id: userId, plan_id: data.plan?.id ?? null, kind: 'biweekly', cell: check.cell, method: check.method, due_on: check.dueOn, items: [], short_of_items: check.result.outcome === 'insufficient' || check.result.outcome === 'collecting', result: { ...check.result, chosen: chosen ?? null }, resolved_at: now.toISOString() })
  if (error) throw new Error(`점검 결과 저장 실패: ${error.message}`)
  if (!chosen) return { view: (await loadGoalReachView(db, userId, now)).view }
  const history = { ...(data.plan?.methodHistory ?? {}), [check.cell]: [...(data.plan?.methodHistory?.[check.cell] ?? []), check.method] }
  const choices = new Map((data.plan?.choices ?? []).map((c) => [c.cell, c]))
  const log: Log = [{ cell: check.cell, field: 'adjust', offered: check.result.proposals, from: check.method, to: chosen }]
  if (chosen.kind === 'other_method' && chosen.method) choices.set(check.cell, { ...(choices.get(check.cell) ?? { cell: check.cell }), method: chosen.method })
  if (chosen.kind === 'lower_level' && levelBelow(check.cell)) choices.set(check.cell, { ...(choices.get(check.cell) ?? { cell: check.cell }), method: 'lower_level' })
  // 고른 칸은 이번 주부터 한 주기를 더 한다(같은 방법 유지도 마찬가지). 다른 줄은 굳은 그대로다
  const out = await insertPlan(db, userId, now, { choices: [...choices.values()], dailyBasics: data.plan?.dailyBasics ?? false, mode: 'edit', again: [check.cell] }, 'check_adjust', b.clientKey, history, log)
  return { view: out.view }
}

/**
 * 2주 점검 「모으는 중인 n칸은 모두 같은 방법으로 이어 가기」 — 요청 하나로(B_RUN_SCREENS_SWEEP R3 남김 · 17:35 ⑤).
 * 칸마다 after_check(keep_basic)를 한 것과 같은 결과다: 점검 기록 n행을 한 번에 넣고, 그 칸들을 이번 주부터 한 주기 더 하는 계획을 한 번 만든다.
 * 대상은 서버가 지금 화면 한 벌에서 다시 고른다(화면이 보낸 칸 목록을 믿지 않는다). 이미 모두 골랐으면(다시 누름) 아무것도 쓰지 않고 화면만 돌려준다.
 */
export async function keepAllCollecting(db: SupabaseClient, userId: string, raw: unknown, now: Date): Promise<{ view: GoalReachView; kept: number }> {
  const b = obj(raw)
  if (typeof b.clientKey !== 'string' || !UUID.test(b.clientKey)) throw new GoalReachInputError('요청을 처리하지 못했어요. 화면을 새로 고친 뒤 다시 해 주세요')
  const { view, data } = await loadGoalReachView(db, userId, now)
  const all = keepAllOf(view)
  if (all.length === 0) return { view, kept: 0 }
  const picks = all.map((check) => ({ check, chosen: check.result.proposals.find((p) => p.kind === 'keep_basic')! }))
  const { error } = await db.from('csat_goal_check').insert(picks.map(({ check, chosen }) => ({ user_id: userId, plan_id: data.plan?.id ?? null, kind: 'biweekly', cell: check.cell, method: check.method, due_on: check.dueOn, items: [], short_of_items: true, result: { ...check.result, chosen }, resolved_at: now.toISOString() })))
  if (error) throw new Error(`점검 결과 저장 실패: ${error.message}`)
  const history: Record<string, MethodId[]> = { ...(data.plan?.methodHistory ?? {}) }
  for (const { check } of picks) history[check.cell] = [...(history[check.cell] ?? []), check.method]
  const log: Log = picks.map(({ check, chosen }) => ({ cell: check.cell, field: 'adjust', offered: check.result.proposals, from: check.method, to: chosen }))
  const out = await insertPlan(db, userId, now, { choices: data.plan?.choices ?? [], dailyBasics: data.plan?.dailyBasics ?? false, mode: 'edit', again: picks.map((p) => p.check.cell) }, 'check_adjust', b.clientKey, history, log)
  return { view: out.view, kept: picks.length }
}
