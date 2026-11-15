// apps/web/src/lib/csat/map/v5/server.ts
//
// 목표 도달 관리(v5) — 화면 한 벌 읽기와 쓰기(기록 부가 정보 · 점수만 기록 · 계획 · 점검). 서버 전용.
// userId 는 언제나 로그인 세션에서 온다(learnerContext). 쓰기는 새 표(csat_goal_*)에만 하고 기존 표는 건드리지 않는다.
// 계획 · 선택 · 점검은 추가만 한다(판마다 한 행). 서버가 다시 계산한 값을 저장한다 — 화면이 보낸 계산 결과는 믿지 않는다.

import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { composeGoalReach, type ComposeInput, type GoalReachView } from './compose'
import { CANON_REV, isGrade, parseCell, type CellId } from './definition'
import { startCheckCells } from './gap'
import { loadCheckPool, loadGoalReach, type GoalReachData } from './load'
import { levelBelow, methodsForCell, METHODS, type MethodId, type PlanChoice } from './plan'

export class GoalReachInputError extends Error {}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const DATE = /^\d{4}-\d{2}-\d{2}$/
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/
type Obj = Record<string, unknown>
const obj = (v: unknown): Obj => { if (!v || typeof v !== 'object' || Array.isArray(v)) throw new GoalReachInputError('입력 형식이 맞지 않아요'); return v as Obj }
const intIn = (v: unknown, lo: number, hi: number): number | null => (v === null || v === undefined || v === '' ? null : Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi ? (v as number) : (() => { throw new GoalReachInputError('숫자 범위가 맞지 않아요') })())
const isMethod = (v: unknown): v is MethodId => METHODS.some((m) => m.id === v)

function inputOf(data: GoalReachData, asOf: string, override?: { choices?: PlanChoice[]; dailyBasics?: boolean }): ComposeInput {
  return {
    asOf,
    goal: data.goal ? { targetGrade: data.goal.targetGrade, targetDate: data.goal.targetDate, weeklyMinutes: data.goal.weeklyMinutes } : null,
    records: data.records,
    scores: [
      ...data.sessions.map((s) => ({ takenAt: s.takenAt, total: s.rawScore, grade: s.grade, source: 'sheet' as const })),
      ...data.scoreRecords.map((s) => ({ takenAt: s.takenAt, total: s.total ?? (s.listening !== null && s.reading !== null ? s.listening + s.reading : null), grade: s.grade, source: 'score_only' as const })),
    ],
    choices: override?.choices ?? data.plan?.choices ?? [],
    dailyBasics: override?.dailyBasics ?? data.plan?.dailyBasics ?? false,
    planAsOf: data.plan?.asOf ?? null,
    methodHistory: data.plan?.methodHistory ?? {},
    pool: data.pool,
    solved: data.solved,
    checks: data.checks.map((c) => ({ id: c.id, kind: c.kind, cell: c.cell, method: c.method, dueOn: c.dueOn, items: c.items, shortOfItems: c.shortOfItems, createdAt: c.createdAt, resolved: c.resolvedAt !== null })),
  }
}

/** 화면 한 벌 — 점검 문항 풀은 채울 칸이 정해진 뒤에 읽는다(두 번 계산) */
export async function loadGoalReachView(db: SupabaseClient, userId: string, now: Date, override?: { choices?: PlanChoice[]; dailyBasics?: boolean }): Promise<{ view: GoalReachView; data: GoalReachData }> {
  const data = await loadGoalReach(db, userId)
  const asOf = now.toISOString()
  const first = composeGoalReach(inputOf(data, asOf, override))
  const cells = new Set<CellId>([...(first.gap?.order.map((g) => g.cell) ?? []), ...(first.stage === 'start_check' && data.goal?.targetGrade ? startCheckCells(first.current.grade, data.goal.targetGrade, 40) : [])])
  if (cells.size === 0) return { view: first, data }
  data.pool = await loadCheckPool(db, [...cells])
  return { view: composeGoalReach(inputOf(data, asOf, override)), data }
}

async function ownSession(db: SupabaseClient, userId: string, sessionId: unknown): Promise<string> {
  if (typeof sessionId !== 'string' || !UUID.test(sessionId)) throw new GoalReachInputError('기록 번호 형식이 맞지 않아요')
  const { data, error } = await db.from('csat_dx_session').select('id').eq('id', sessionId).eq('user_id', userId).maybeSingle()
  if (error) throw new Error(`기록 확인 실패: ${error.message}`)
  if (!data) throw new GoalReachInputError('내 기록이 아니에요')
  return sessionId
}

/** 시험 기록 한 회의 부가 정보 + 「전에 풀어 본 문항」 표시. 같은 기록에 다시 보내면 그 값으로 바뀐다(이 표들은 이 기능이 새로 만든 것) */
export async function saveRecordMeta(db: SupabaseClient, userId: string, raw: unknown): Promise<{ ok: true }> {
  const b = obj(raw)
  const sessionId = await ownSession(db, userId, b.sessionId)
  if (b.takenTime !== undefined && b.takenTime !== null && !(typeof b.takenTime === 'string' && TIME.test(b.takenTime))) throw new GoalReachInputError('시각 형식이 맞지 않아요')
  const seen = Array.isArray(b.seenBefore) ? [...new Set(b.seenBefore.filter((n): n is number => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= 45))] : []
  const { error } = await db.from('csat_goal_session_meta').upsert({
    session_id: sessionId, user_id: userId, taken_time: (b.takenTime as string | null | undefined) ?? null,
    report_raw_score: intIn(b.reportRawScore, 0, 100), report_grade: intIn(b.reportGrade, 1, 9), solved_through: intIn(b.solvedThrough, 0, 45), marks_asked: b.marksAsked === true,
  }, { onConflict: 'session_id' })
  if (error) throw new Error(`기록 부가 정보 저장 실패: ${error.message}`)
  if (seen.length) {
    const { error: me } = await db.from('csat_goal_response_mark').upsert(seen.map((item_no) => ({ session_id: sessionId, item_no, user_id: userId, seen_before: true })), { onConflict: 'session_id,item_no' })
    if (me) throw new Error(`풀어 본 문항 표시 저장 실패: ${me.message}`)
  }
  return { ok: true }
}

/** 점수만 넣은 기록 — 답 45개가 없다. 지도는 비고 시작 점검을 배치한다 */
export async function saveScoreRecord(db: SupabaseClient, userId: string, raw: unknown, today: string): Promise<{ id: string }> {
  const b = obj(raw)
  if (typeof b.clientKey !== 'string' || !UUID.test(b.clientKey)) throw new GoalReachInputError('요청 키 형식이 맞지 않아요')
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
    return out
  })
}

type Reason = 'initial' | 'learner_edit' | 'check_adjust' | 'new_record' | 'goal_change'
async function insertPlan(db: SupabaseClient, userId: string, now: Date, choices: PlanChoice[], dailyBasics: boolean, reason: Reason, clientKey: string, methodHistory: Record<string, MethodId[]>, log: { cell: CellId | null; field: string; offered?: unknown; from?: unknown; to?: unknown }[]): Promise<{ planId: number; view: GoalReachView }> {
  const { data: prior } = await db.from('csat_goal_plan').select('id').eq('user_id', userId).eq('client_key', clientKey).maybeSingle()
  const { view, data } = await loadGoalReachView(db, userId, now, { choices, dailyBasics })
  if (prior) return { planId: prior.id as number, view }
  if (!view.gap || !view.alloc || !data.goal) throw new GoalReachInputError('목표와 시험 기록이 먼저 필요해요')
  const byCell = new Map(choices.map((c) => [c.cell, c]))
  const { data: row, error } = await db.from('csat_goal_plan').insert({
    user_id: userId, goal_version_id: data.goal.versionId, goal: data.goal, canon_rev: CANON_REV,
    // 처음 세운 계획의 시점을 주차의 기준으로 유지한다(고칠 때마다 1주차로 돌아가지 않게)
    as_of: data.plan?.asOf ?? now.toISOString(),
    gap: { currentGrade: view.gap.currentGrade, targetGrade: view.gap.targetGrade, order: view.gap.order.map((g) => ({ cell: g.cell, step: g.step, state: g.status.state, n: g.status.n, correct: g.status.correct })) },
    lines: view.lines.map((l) => ({ ...l, ...(byCell.get(l.cell)?.priority !== undefined ? { priority: byCell.get(l.cell)!.priority } : {}) })),
    allocation: { ...view.alloc, dailyBasics, methodHistory },
    reason, client_key: clientKey,
  }).select('id').single()
  if (error) throw new Error(`계획 저장 실패: ${error.message}`)
  if (log.length) {
    const { error: le } = await db.from('csat_goal_choice').insert(log.map((l) => ({ user_id: userId, plan_id: row.id, cell: l.cell, field: l.field, offered: l.offered ?? null, from_value: l.from ?? null, to_value: l.to ?? null })))
    if (le) throw new Error(`선택 기록 저장 실패: ${le.message}`)
  }
  return { planId: row.id as number, view: (await loadGoalReachView(db, userId, now)).view }
}

/** 계획 저장 — 학습자가 고른 것이 기준이 된다. 앞 계획과 달라진 것을 선택 기록에 남긴다 */
export async function savePlan(db: SupabaseClient, userId: string, raw: unknown, now: Date): Promise<{ planId: number; view: GoalReachView }> {
  const b = obj(raw)
  if (typeof b.clientKey !== 'string' || !UUID.test(b.clientKey)) throw new GoalReachInputError('요청 키 형식이 맞지 않아요')
  const choices = parseChoices(b.choices ?? []), dailyBasics = b.dailyBasics === true
  const data = await loadGoalReach(db, userId)
  const before = new Map((data.plan?.choices ?? []).map((c) => [c.cell, c]))
  const log: Parameters<typeof insertPlan>[8] = []
  for (const c of choices) {
    const p = before.get(c.cell)
    if ((c.method ?? 'basic') !== (p?.method ?? 'basic')) log.push({ cell: c.cell, field: 'method', offered: methodsForCell(c.cell).map((m) => m.id), from: p?.method ?? 'basic', to: c.method ?? 'basic' })
    if (c.itemsPerWeek !== undefined && c.itemsPerWeek !== p?.itemsPerWeek) log.push({ cell: c.cell, field: 'amount', from: p?.itemsPerWeek ?? null, to: c.itemsPerWeek })
    if (c.included !== undefined && c.included !== (p?.included ?? true)) log.push({ cell: c.cell, field: 'include', from: p?.included ?? true, to: c.included })
    if (c.priority !== undefined && c.priority !== p?.priority) log.push({ cell: c.cell, field: 'order', from: p?.priority ?? null, to: c.priority })
  }
  if (dailyBasics !== (data.plan?.dailyBasics ?? false)) log.push({ cell: null, field: 'daily_basics', from: data.plan?.dailyBasics ?? false, to: dailyBasics })
  return insertPlan(db, userId, now, choices, dailyBasics, data.plan ? 'learner_edit' : 'initial', b.clientKey, data.plan?.methodHistory ?? {}, log)
}

/** 점검 배치 — 서버가 다시 고른 안 푼 기출을 저장한다. 문항이 모자라면 「확인할 새 문항 부족」 으로 남긴다 */
export async function placeCheck(db: SupabaseClient, userId: string, raw: unknown, now: Date): Promise<{ checkId: number; view: GoalReachView }> {
  const b = obj(raw)
  const { view, data } = await loadGoalReachView(db, userId, now)
  const due = view.dueChecks.find((d) => d.cell === b.cell)
  if (!due) throw new GoalReachInputError('지금 배치할 점검이 아니에요')
  const line = view.lines.find((l) => l.cell === due.cell)
  const { data: row, error } = await db.from('csat_goal_check').insert({ user_id: userId, plan_id: data.plan?.id ?? null, kind: due.kind, cell: due.cell, method: line?.method ?? null, due_on: due.dueOn, items: due.items.map((i) => i.itemId), short_of_items: due.shortOfItems }).select('id').single()
  if (error) throw new Error(`점검 저장 실패: ${error.message}`)
  return { checkId: row.id as number, view: (await loadGoalReachView(db, userId, now)).view }
}

/** 점검 결과를 닫고 학습자가 고른 조정을 계획에 반영한다(다른 방법 · 난도 낮추기 · 같은 방법으로 한 번 더) */
export async function chooseAfterCheck(db: SupabaseClient, userId: string, raw: unknown, now: Date): Promise<{ view: GoalReachView }> {
  const b = obj(raw)
  if (typeof b.clientKey !== 'string' || !UUID.test(b.clientKey)) throw new GoalReachInputError('요청 키 형식이 맞지 않아요')
  const { view, data } = await loadGoalReachView(db, userId, now)
  const check = view.checks.find((c) => c.id === b.checkId)
  const saved = data.checks.find((c) => c.id === b.checkId)
  if (!check || !saved) throw new GoalReachInputError('없는 점검이에요')
  if (check.result.outcome === 'pending') throw new GoalReachInputError('점검 문항을 다 푼 뒤에 고를 수 있어요')
  const chosen = check.result.proposals.find((p) => p.kind === b.kind && (p.method ?? null) === (b.method ?? null)) ?? null
  if (check.result.outcome === 'not_filled' && !chosen) throw new GoalReachInputError('제안에 없는 선택이에요')
  if (saved.resolvedAt === null) {
    const { error } = await db.from('csat_goal_check').update({ result: { ...check.result, chosen: chosen ?? null }, resolved_at: now.toISOString() }).eq('id', saved.id).eq('user_id', userId).is('resolved_at', null)
    if (error) throw new Error(`점검 결과 저장 실패: ${error.message}`)
  }
  if (!chosen) return { view: (await loadGoalReachView(db, userId, now)).view }
  const usedMethod = saved.method ?? 'basic'
  const history = { ...(data.plan?.methodHistory ?? {}), [check.cell]: [...(data.plan?.methodHistory?.[check.cell] ?? []), usedMethod] }
  const choices = new Map((data.plan?.choices ?? []).map((c) => [c.cell, c]))
  const log: Parameters<typeof insertPlan>[8] = [{ cell: check.cell, field: 'adjust', offered: check.result.proposals, from: usedMethod, to: chosen }]
  if (chosen.kind === 'other_method' && chosen.method) choices.set(check.cell, { ...(choices.get(check.cell) ?? { cell: check.cell }), method: chosen.method })
  if (chosen.kind === 'lower_level') { const lower = levelBelow(check.cell); if (lower) choices.set(check.cell, { ...(choices.get(check.cell) ?? { cell: check.cell }), method: 'lower_level' }) }
  const out = await insertPlan(db, userId, now, [...choices.values()], data.plan?.dailyBasics ?? false, 'check_adjust', b.clientKey, history, log)
  return { view: out.view }
}

export const gradeFromBody = (v: unknown) => (isGrade(v) ? v : null)
