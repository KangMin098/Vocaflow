// apps/web/src/lib/csat/map/v5/load.ts
//
// 목표 도달 관리(v5) 서버 로더 — 학습자 한 사람의 기록을 실제 시점이 붙은 LearnerRecord 로 읽는다. 쓰기는 하지 않는다.
//   시험 기록: csat_dx_session · csat_dx_response(찍음/못 풂 = confidence guess · timeout) + csat_goal_session_meta · csat_goal_response_mark
//   앱에서 푼 기출: learning_first_attempts(task_key item-answer) — 트랙 A 의 읽기 계약(loadItemAnswers)만 쓴다
//   문항 → 칸: csat_skeleton_item_map(주 과제 · 난도 단계). 단계가 없는 문항은 유형 평균(csat_items.type_id)으로 붙인다(정본 §1-2)
//   db = 서버 클라이언트(service role) + 확인된 userId. 모든 조회는 user_id 로 거른다.

import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { loadItemAnswers } from '../../attempts/item-answer'
import type { LearnerRecord, Mark, RecordItem } from './cells'
import { cellId, isGrade, isTaskId, typeMeanLevel, taskOfType, type CellId, type Grade, type Level, type TaskId } from './definition'
import type { PoolItem } from './check'
import type { MethodId, PlanChoice } from './plan'

type Row = Record<string, unknown>
const KST = '+09:00'
/** 날짜 + (있으면) 시각 → 실제 시점(ISO). 시각을 모르면 그날 정오(한국 시간)로 둔다 — 같은 날 기록의 순서는 입력 순서로 갈린다 */
export const actualTime = (date: string, time: string | null): string => new Date(`${date}T${time && /^\d{2}:\d{2}/.test(time) ? time.slice(0, 5) : '12:00'}:00${KST}`).toISOString()

export interface ItemCell { itemId: string; examId: string; no: number; task: TaskId | null; level: Level | null; levelFromTypeMean: boolean; typeId: string | null; section: 'reading' | 'listening' }
export interface SessionView {
  id: string
  examId: string
  takenAt: string
  enteredAt: string
  rawScore: number | null
  grade: Grade | null
  marksAsked: boolean
  reportRawScore: number | null
  reportGrade: Grade | null
  solvedThrough: number | null
  answered: number
  guessed: number
  timedOut: number
  seenBefore: number
}
export interface ScoreRecordView { id: string; examLabel: string; takenAt: string; enteredAt: string; total: number | null; listening: number | null; reading: number | null; grade: Grade | null }
export interface GoalView { versionId: number; targetGrade: Grade | null; targetScore: number | null; targetDate: string | null; weeklyMinutes: number | null }
export interface SavedPlan { id: number; createdAt: string; asOf: string; reason: string; goalVersionId: number | null; choices: PlanChoice[]; dailyBasics: boolean; methodHistory: Record<string, MethodId[]> }
export interface SavedCheck { id: number; planId: number | null; kind: 'start' | 'biweekly'; cell: CellId; method: MethodId | null; dueOn: string; items: string[]; shortOfItems: boolean; result: Row | null; resolvedAt: string | null; createdAt: string }
export interface GoalReachData {
  goal: GoalView | null
  records: LearnerRecord[]
  sessions: SessionView[]
  scoreRecords: ScoreRecordView[]
  /** 점검에 쓸 수 있는 기출 문항(칸이 붙은 것) · 이미 풀었거나 본 문항 id */
  pool: PoolItem[]
  solved: string[]
  plan: SavedPlan | null
  planCount: number
  checks: SavedCheck[]
  /** 앱 기출 풀이를 못 읽었으면 true — 화면은 「일부 기록을 읽지 못했어요」 를 띄운다(없는 것으로 보지 않는다) */
  appAnswersUnavailable: boolean
}

const str = (v: unknown) => (typeof v === 'string' ? v : null)
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const grade = (v: unknown): Grade | null => (isGrade(v) ? v : null)
function must<T>(res: { data: T | null; error: { message: string } | null }, what: string): T {
  if (res.error) throw new Error(`${what} 조회 실패: ${res.error.message}`)
  return (res.data ?? ([] as unknown as T))
}
const chunks = <T,>(xs: T[], n: number): T[][] => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n))

/** 문항 id(`2026#31`) → 칸. 대응표의 최신 행을 쓰고, 단계가 비었으면 유형 평균 */
export async function loadItemCells(db: SupabaseClient, itemIds: string[]): Promise<Map<string, ItemCell>> {
  const ids = [...new Set(itemIds)]
  const out = new Map<string, ItemCell>()
  if (ids.length === 0) return out
  const types = new Map<string, string>()
  for (const part of chunks(ids, 300)) {
    const rows = must(await db.from('csat_items').select('id, type_id').in('id', part), '문항') as Row[]
    for (const r of rows) if (str(r.id) && str(r.type_id)) types.set(r.id as string, r.type_id as string)
    const maps = must(await db.from('csat_skeleton_item_map').select('item_id, primary_task, level, section, created_at').in('item_id', part).order('created_at', { ascending: true }), '문항 대응표') as Row[]
    for (const r of maps) {
      const id = r.item_id as string, [examId, no] = id.split('#')
      const typeId = types.get(id) ?? null
      const task = isTaskId(r.primary_task) ? r.primary_task : taskOfType(typeId)
      const lv = num(r.level)
      const level = (lv && lv >= 1 && lv <= 4 ? lv : typeMeanLevel(typeId, task)) as Level | null
      // 같은 문항에 판본이 여럿이면 나중 것이 덮는다
      out.set(id, { itemId: id, examId, no: Number(no), task, level, levelFromTypeMean: !(lv && lv >= 1 && lv <= 4) && level !== null, typeId, section: r.section === 'listening' ? 'listening' : 'reading' })
    }
  }
  // 대응표에 없는 독해 문항은 유형 표로만 붙인다(새 문항)
  for (const id of ids) {
    if (out.has(id)) continue
    const typeId = types.get(id) ?? null, task = taskOfType(typeId), [examId, no] = id.split('#')
    out.set(id, { itemId: id, examId, no: Number(no), task, level: typeMeanLevel(typeId, task), levelFromTypeMean: true, typeId, section: Number(no) <= 17 ? 'listening' : 'reading' })
  }
  return out
}

/**
 * 점검 · 연습에 쓸 수 있는 문항 풀 — 대상 칸의 **평가원(수능 · 모의평가) 기출**(본문이 있는 독해).
 * 듣기는 음원이 없어 앱에서 풀 수 없으므로 넣지 않는다. 학력평가 문항은 권리 결정 전이라 이 경로로 새로 열지 않는다(문항 id 가 H 로 시작) —
 * 학평은 학습자가 실제로 치른 시험의 응답지로만 들어온다.
 */
export async function loadCheckPool(db: SupabaseClient, cells: CellId[]): Promise<PoolItem[]> {
  if (cells.length === 0) return []
  const tasks = [...new Set(cells.map((c) => c.slice(0, 2)))].filter((t) => !t.startsWith('L'))
  if (tasks.length === 0) return []
  const want = new Set(cells)
  // 서버는 한 번에 1,000행까지만 준다 — item_id 순으로 끊어 끝까지 읽는다(잘린 채로 쓰지 않는다)
  const rows: Row[] = []
  for (let from = 0; from < 20_000; from += 1000) {
    const part = must(await db.from('csat_skeleton_item_map').select('item_id, primary_task, level, section').in('primary_task', tasks).eq('section', 'reading').not('level', 'is', null).not('item_id', 'like', 'H%').order('item_id', { ascending: true }).range(from, from + 999), '점검 문항 풀') as Row[]
    rows.push(...part)
    if (part.length < 1000) break
  }
  const ids = rows.filter((r) => want.has(cellId(r.primary_task as TaskId, r.level as Level))).map((r) => r.item_id as string)
  const open = new Set<string>()
  for (const part of chunks(ids, 300)) {
    const ok = must(await db.from('csat_items').select('id').in('id', part).eq('in_scope', true).eq('body_ok', true), '문항 본문') as Row[]
    for (const r of ok) open.add(r.id as string)
  }
  return rows.filter((r) => open.has(r.item_id as string) && want.has(cellId(r.primary_task as TaskId, r.level as Level)))
    .map((r) => { const [examId, no] = (r.item_id as string).split('#'); return { itemId: r.item_id as string, cell: cellId(r.primary_task as TaskId, r.level as Level), examId, no: Number(no) } })
}

export async function loadGoalReach(db: SupabaseClient, userId: string): Promise<GoalReachData> {
  const [sessRes, scoreRes, goalRes, planRes, planCountRes, checkRes, answers] = await Promise.all([
    db.from('csat_dx_session').select('id, exam_id, taken_at, created_at, raw_score, grade').eq('user_id', userId).order('taken_at', { ascending: true }).limit(200),
    db.from('csat_goal_score_record').select('id, exam_label, taken_at, taken_time, total_score, listening_score, reading_score, grade, created_at').eq('user_id', userId).order('taken_at', { ascending: true }).limit(200),
    db.from('csat_map_goal_version').select('id, target_score, target_grade, target_date, planning_budget').eq('user_id', userId).order('id', { ascending: false }).limit(1),
    db.from('csat_goal_plan').select('id, created_at, as_of, reason, goal_version_id, lines, allocation').eq('user_id', userId).order('id', { ascending: false }).limit(1),
    db.from('csat_goal_plan').select('id', { count: 'exact', head: true }).eq('user_id', userId),
    db.from('csat_goal_check').select('id, plan_id, kind, cell, method, due_on, items, short_of_items, result, resolved_at, created_at').eq('user_id', userId).order('id', { ascending: true }).limit(500),
    loadItemAnswers(db, userId),
  ])
  const sessRows = must(sessRes, '시험 기록') as Row[]
  const sessionIds = sessRows.map((s) => s.id as string)
  const responses: Row[] = [], metas = new Map<string, Row>(), seen = new Set<string>()
  for (const part of chunks(sessionIds, 20)) {
    responses.push(...(must(await db.from('csat_dx_response').select('session_id, item_no, item_id, is_correct, chosen_option, confidence').in('session_id', part).limit(2000), '응답') as Row[]))
    for (const m of must(await db.from('csat_goal_session_meta').select('session_id, taken_time, report_raw_score, report_grade, solved_through, marks_asked').in('session_id', part).eq('user_id', userId), '기록 부가 정보') as Row[]) metas.set(m.session_id as string, m)
    for (const m of must(await db.from('csat_goal_response_mark').select('session_id, item_no, seen_before').in('session_id', part).eq('user_id', userId), '풀어 본 문항 표시') as Row[]) if (m.seen_before) seen.add(`${m.session_id}|${m.item_no}`)
  }
  const appAnswers = answers.status === 'ok' ? answers.answers.filter((a) => a.phase === 'practice') : []
  const examItemIds = sessRows.flatMap((s) => Array.from({ length: 45 }, (_, i) => `${s.exam_id}#${i + 1}`))
  const cells = await loadItemCells(db, [...examItemIds, ...appAnswers.map((a) => a.itemRef)])

  const records: LearnerRecord[] = [], sessions: SessionView[] = []
  const byMark = (c: unknown): Mark => (c === 'guess' ? 'guess' : c === 'timeout' ? 'timeout' : 'none')
  for (const s of sessRows) {
    const id = s.id as string, meta = metas.get(id)
    const takenAt = actualTime(s.taken_at as string, str(meta?.taken_time)), enteredAt = String(s.created_at)
    const mine = responses.filter((r) => r.session_id === id)
    const marksAsked = meta?.marks_asked === true || mine.some((r) => r.confidence === 'guess' || r.confidence === 'timeout')
    const items: RecordItem[] = mine.map((r) => {
      const cell = cells.get(`${s.exam_id}#${r.item_no}`)
      return { itemId: `${s.exam_id}#${r.item_no}`, task: cell?.task ?? null, level: cell?.level ?? null, correct: r.is_correct === true, mark: byMark(r.confidence), seenBefore: seen.has(`${id}|${r.item_no}`) }
    })
    records.push({ id: `exam:${id}`, kind: 'exam', takenAt, enteredAt, marksAsked, items })
    sessions.push({
      id, examId: s.exam_id as string, takenAt, enteredAt, rawScore: num(s.raw_score), grade: grade(s.grade), marksAsked,
      reportRawScore: num(meta?.report_raw_score), reportGrade: grade(meta?.report_grade), solvedThrough: num(meta?.solved_through),
      answered: mine.filter((r) => r.chosen_option !== null).length, guessed: mine.filter((r) => r.confidence === 'guess').length, timedOut: mine.filter((r) => r.confidence === 'timeout').length, seenBefore: items.filter((i) => i.seenBefore).length,
    })
  }
  const checks: SavedCheck[] = (must(checkRes, '점검') as Row[]).map((r) => ({
    id: r.id as number, planId: num(r.plan_id), kind: r.kind === 'start' ? 'start' : 'biweekly', cell: r.cell as CellId, method: (str(r.method) as MethodId | null), dueOn: r.due_on as string,
    items: Array.isArray(r.items) ? (r.items as unknown[]).filter((x): x is string => typeof x === 'string') : [], shortOfItems: r.short_of_items === true,
    result: r.result && typeof r.result === 'object' ? (r.result as Row) : null, resolvedAt: str(r.resolved_at), createdAt: String(r.created_at),
  }))
  // 앱에서 푼 기출 — 문항 하나가 기록 하나. 점검으로 배치된 문항이면 kind check. 같은 문항을 전에 봤으면(시험 기록 · 앞선 풀이) 「전에 풀어 본 문항」
  const checkItems = new Set(checks.flatMap((c) => c.items))
  const firstSeen = new Map<string, number>()
  const note = (itemId: string | null, at: string) => { if (!itemId) return; const t = Date.parse(at); if (!firstSeen.has(itemId) || t < firstSeen.get(itemId)!) firstSeen.set(itemId, t) }
  for (const r of records) for (const it of r.items) note(it.itemId, r.takenAt)
  for (const a of appAnswers) {
    const cell = cells.get(a.itemRef), at = new Date(a.answeredAt).toISOString()
    const earlier = firstSeen.has(a.itemRef) && firstSeen.get(a.itemRef)! < Date.parse(at)
    records.push({ id: `app:${a.attemptId}`, kind: checkItems.has(a.itemRef) ? 'check' : 'app', takenAt: at, enteredAt: at, marksAsked: false, items: [{ itemId: a.itemRef, task: cell?.task ?? null, level: cell?.level ?? null, correct: a.isCorrect, mark: 'none', seenBefore: earlier }] })
    note(a.itemRef, at)
  }
  const g = (must(goalRes, '목표') as Row[])[0]
  const budget = g?.planning_budget && typeof g.planning_budget === 'object' ? (g.planning_budget as Row) : null
  const p = (must(planRes, '계획') as Row[])[0]
  const alloc = p?.allocation && typeof p.allocation === 'object' ? (p.allocation as Row) : null
  const lines = Array.isArray(p?.lines) ? (p!.lines as Row[]) : []
  return {
    goal: g ? { versionId: g.id as number, targetGrade: grade(g.target_grade), targetScore: num(g.target_score), targetDate: str(g.target_date), weeklyMinutes: num(budget?.weeklyMinutes) } : null,
    records, sessions,
    scoreRecords: (must(scoreRes, '점수 기록') as Row[]).map((r) => ({ id: r.id as string, examLabel: r.exam_label as string, takenAt: actualTime(r.taken_at as string, str(r.taken_time)), enteredAt: String(r.created_at), total: num(r.total_score), listening: num(r.listening_score), reading: num(r.reading_score), grade: grade(r.grade) })),
    pool: [], solved: [...firstSeen.keys()],
    plan: p ? {
      id: p.id as number, createdAt: String(p.created_at), asOf: String(p.as_of), reason: String(p.reason), goalVersionId: num(p.goal_version_id),
      choices: lines.filter((l) => l.source === 'learner').map((l) => ({ cell: l.cell as CellId, method: l.method as MethodId, itemsPerWeek: num(l.itemsPerWeek) ?? undefined, included: l.included !== false, ...(num(l.priority) !== null ? { priority: num(l.priority)! } : {}) })),
      dailyBasics: alloc?.dailyBasics === true,
      methodHistory: alloc?.methodHistory && typeof alloc.methodHistory === 'object' ? (alloc.methodHistory as Record<string, MethodId[]>) : {},
    } : null,
    planCount: planCountRes.count ?? 0,
    checks,
    appAnswersUnavailable: answers.status !== 'ok',
  }
}
