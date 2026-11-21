// apps/web/src/lib/csat/map/v5/load.ts
//
// 목표 도달 관리(v5) 서버 로더 — 학습자 한 사람의 **입력한 응답지**를 실제 시점이 붙은 LearnerRecord 로 읽는다. 쓰기는 하지 않는다.
//   시험 기록: csat_dx_session · csat_dx_response(찍음/못 풂 = confidence guess · timeout) + csat_goal_session_meta · csat_goal_response_mark
//   문항 → 칸: csat_skeleton_item_map(주 과제 · 난도 단계). 단계가 없는 문항은 유형 평균(csat_items.type_id)으로 붙인다(정본 §1-2)
//   **닫은 경로(설계서 §0-보 · S7)**: 앱에서 푼 기출 · 기출분석 기록은 읽지 않는다 — 칸 상태의 재료는 응답지뿐이다.
//     점검 · 연습 문항 풀(loadCheckPool)은 남겨 두되 부르지 않는다(학습지도는 문항을 내지 않는다).
//   db = 서버 클라이언트(service role) + 확인된 userId. 모든 조회는 user_id 로 거른다.

import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { examEmbargoDecision } from '@/lib/csat/embargo-gate'

import { basisGoalOf, basisInfo, basisOfPlanGoal, limitToKice3, type BasisInfo, type BasisRow } from './basis'
import type { LearnerRecord, Mark, RecordItem, Track } from './cells'
import { frozenPlanOf, type FrozenPlan } from './compose'
import { hakItemLinksOpen, kice3Only } from './engine'
import { cellId, isBasis, isGrade, isTaskId, levelOfWrongRate, typeMeanLevel, taskOfType, type Basis, type CellId, type Grade, type Level, type TaskId } from './definition'
import type { PoolItem } from './check'
import { explanationsOf, type ItemExplanation, type SheetWrong } from './explain'
import { loadFollowupRows } from './explain-load'
import { countsTowardCells, examKind, g3ListeningCell, hakListeningPlace, isHakExam, trackOfExam, wrongItemsOf, type AnalyzeItem, type ExamInfo, type ExamKind } from './input-only'
import { productPickOf, type MethodId, type PlanChoice } from './plan'

type Row = Record<string, unknown>
const KST = '+09:00'
/** 날짜 + (있으면) 시각 → 실제 시점(ISO). 시각을 모르면 그날 정오(한국 시간)로 둔다 — 같은 날 기록의 순서는 기록 id 로 갈린다 */
export const actualTime = (date: string, time: string | null): string => new Date(`${date}T${time && /^\d{2}:\d{2}/.test(time) ? time.slice(0, 5) : '12:00'}:00${KST}`).toISOString()

export interface ItemCell { itemId: string; examId: string; no: number; task: TaskId | null; level: Level | null; levelFromTypeMean: boolean; typeId: string | null; section: 'reading' | 'listening' }
export interface SessionView {
  id: string
  examId: string
  kind: ExamKind
  /** 수능 기준 지도의 칸 상태에 들어가는 기록인가 — 고1 · 고2 학력평가는 들어가지 않는다(학년별 독해 지도로 따로) */
  counts: boolean
  /** 기준 키 */
  track: Track
  /** 학년별 지도에서 단계 정보가 없어 세지 않은 독해 문항 수(그 학년 척도의 단계가 없는 문항 — 평가원 유형 평균으로 대신 붙이지 않는다) */
  noLevel: number
  scope: 'full' | 'reading'
  takenAt: string
  enteredAt: string
  /** 채점 점수 — 독해만 넣은 기록은 독해 점수만 있다(총점 없음) */
  rawScore: number | null
  readingScore: number | null
  grade: Grade | null
  marksAsked: boolean
  reportRawScore: number | null
  reportGrade: Grade | null
  solvedThrough: number | null
  answered: number
  /** 넣은 범위(전체 45 · 독해만 28)에서 답이 없고 「시간이 없어 못 풂」 표시도 없는 문항 수 — 0 보다 크면 「답이 모자란 채 넣음」 */
  unanswered: number
  guessed: number
  timedOut: number
  seenBefore: number
  /** 틀린 문항 — 기출분석의 「분석할 문항」 으로 넘긴다 */
  wrong: AnalyzeItem[]
  /** 전체로 넣은 기록에서 난도 정보가 없어 칸에 세지 않은 듣기 문항 수(독해만 넣은 기록은 0 — 범위가 까닭이다) */
  listeningUncounted?: number
}
export interface ScoreRecordView { id: string; examLabel: string; takenAt: string; enteredAt: string; total: number | null; listening: number | null; reading: number | null; grade: Grade | null }
export interface GoalView { versionId: number; targetGrade: Grade | null; targetScore: number | null; targetDate: string | null; weeklyMinutes: number | null }
export interface SavedPlan { id: number; createdAt: string; asOf: string; reason: string; goalVersionId: number | null; choices: PlanChoice[]; dailyBasics: boolean; methodHistory: Record<string, MethodId[]>; /** 굳은 계획 — 저장한 줄과 주차 그대로 */ frozen: FrozenPlan }
export interface SavedCheck { id: number; planId: number | null; kind: 'start' | 'biweekly'; cell: CellId; method: MethodId | null; dueOn: string; items: string[]; shortOfItems: boolean; result: Row | null; resolvedAt: string | null; createdAt: string }
export interface GoalReachData {
  goal: GoalView | null
  /** 보류 관문이 가린 응답지 수 — 「없음」 으로 삼키지 않고 화면이 말한다. failed = 판정 자체를 못 했다(그때는 전부 가린다) */
  held: { sheets: number; failed: boolean }
  records: LearnerRecord[]
  sessions: SessionView[]
  scoreRecords: ScoreRecordView[]
  /** 입력할 수 있는 회차(정답 · 문항 정보가 DB 에 있는 수능 · 모의평가 · 학력평가)와 회차마다 칸별 문항 수 */
  exams: ExamInfo[]
  plan: SavedPlan | null
  planCount: number
  checks: SavedCheck[]
  /** 「한 것 표시」 — 입력 순서대로(가장 늦은 표시가 지금 값) */
  done: { cell: CellId; week: number; done: boolean }[]
  /** 「지금 계획 그대로」 를 고른 기록 */
  kept: string[]
  /** 지도의 기준 — 지금 기준 · 고른 것인가 · 응답지에서 온 제안 · 전에 골랐던 기준. goal · plan · checks · done · kept 는 **지금 기준의 것**만 담는다 */
  basis: BasisInfo
  /** 문항별 설명(기출분석의 오답 따라가기 — 응답지 오답에 묶인 것만). 읽지 못했으면 null(「없음」 이 아니다) */
  explanations: ItemExplanation[] | null
}


const str = (v: unknown) => (typeof v === 'string' ? v : null)
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const grade = (v: unknown): Grade | null => (isGrade(v) ? v : null)
function must<T>(res: { data: T | null; error: { message: string } | null }, what: string): T {
  if (res.error) throw new Error(`${what} 조회 실패: ${res.error.message}`)
  return (res.data ?? ([] as unknown as T))
}
const chunks = <T,>(xs: T[], n: number): T[][] => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n))
/** 서버가 한 응답에 주는 최대 행 수(PostgREST db-max-rows). 이보다 크게 요청해도 조용히 여기서 끊긴다 */
const PAGE = 1000
/**
 * 상한을 두고 읽은 결과 — **상한에 닿았으면 잘렸을 수 있다. 「없음」 으로 삼키지 않고 던진다**(S15 · 저장소 가드 row-cap-lies).
 * 상한은 「이만큼이면 넉넉하다」 가 아니라 「이것을 넘으면 이 읽기 방식이 틀렸다」 는 선이다.
 */
export function capped<T>(rows: T[], cap: number, what: string): T[] {
  if (rows.length >= cap) throw new Error(`${what} 조회가 상한(${cap}행)에 닿았어요 — 잘렸을 수 있어 쓰지 않아요`)
  return rows
}
/** PostgREST 필터 값 — 큰따옴표로 감싼다(문항 id 의 `#` 같은 글자가 필터 문법으로 읽히지 않게) */
const quoted = (v: unknown) => `"${String(v).replace(/[\\"]/g, '\\$&')}"`
/**
 * 전량 읽기 — **고유 키 커서**로 끝까지 끊어 읽는다(S15 · 저장소 가드 offset-paging-budget).
 * 뒤 페이지가 앞을 다시 훑는 OFFSET(`.range`) 을 쓰지 않는다: 페이지마다 「앞 페이지의 마지막 키 뒤부터」 를 묻는다.
 * page(after) 는 고유 키 순서로 정렬하고 PAGE 행까지만 받는 조회여야 한다. 커서가 나아가지 않거나 끝없이 길면 던진다.
 */
export async function readByCursor(what: string, page: (after: Row | null) => PromiseLike<{ data: unknown; error: { message: string } | null }>, keyOf: (r: Row) => string): Promise<Row[]> {
  const out: Row[] = []
  let after: Row | null = null
  for (let i = 0; i < 100; i++) {
    const part: Row[] = must((await page(after)) as { data: Row[] | null; error: { message: string } | null }, what)
    out.push(...part)
    if (part.length < PAGE) return out
    const last: Row = part[part.length - 1]
    if (after !== null && keyOf(last) <= keyOf(after)) throw new Error(`${what} 조회의 커서가 나아가지 않아요`)
    after = last
  }
  throw new Error(`${what} 조회가 너무 길어요`)
}
/** 대응표의 고유 키 = (문항 id, 정본 판) — 그 순서로 읽고, 앞 페이지의 마지막 키 뒤부터 잇는다 */
const mapKey = (r: Row) => `${r.item_id}\u0000${r.codebook_rev}`
const afterMapKey = (a: Row) => `item_id.gt.${quoted(a.item_id)},and(item_id.eq.${quoted(a.item_id)},codebook_rev.gt.${quoted(a.codebook_rev)})`

/**
 * 저장된 계획 줄에서 학습자가 고른 것(방법 · 분량 · 교재)을 다시 읽는다.
 *   열린 줄 = 지금 고른 것 그대로.
 *   S39(v5-canon-1.13 · S38 결과 문서 §4): 주기가 끝나 **닫힌 교재 줄**은, 그 칸에 열린 줄이 없으면 교재와 방법을 잇는다 —
 *   2주 점검에서 「한 주기 더」 · 「다시 만들기」 를 고르면 주당 1~3꼭지로 다 못 푼 교재가 그 칸의 새 줄에 그대로 놓인다(전에는 기출 줄로 돌아갔다).
 */
export function choicesOfSavedLines(lines: Row[]): PlanChoice[] {
  const toChoice = (l: Row): PlanChoice => ({ cell: l.cell as CellId, method: l.method as MethodId, itemsPerWeek: num(l.itemsPerWeek) ?? undefined, included: l.included !== false, ...(num(l.priority) !== null ? { priority: num(l.priority)! } : {}), ...(l.material === 'bank_product' && productPickOf(l.product) ? { product: productPickOf(l.product)! } : {}) })
  const out = lines.filter((l) => l.source === 'learner' && l.closed !== true).map(toChoice)
  const openCells = new Set(lines.filter((l) => l.closed !== true).map((l) => l.cell as string))
  for (const l of lines) {
    if (l.closed !== true || l.material !== 'bank_product' || !productPickOf(l.product) || openCells.has(l.cell as string) || out.some((c) => c.cell === l.cell)) continue
    out.push({ cell: l.cell as CellId, method: l.method as MethodId, included: true, product: productPickOf(l.product)! })
  }
  return out
}

/** 문항 id(`2026#31`) → 칸. 대응표의 최신 행을 쓰고, 단계가 비었으면 유형 평균 */
/**
 * 문항 → 칸 · 「분석할 문항」 링크를 낼 수 있는가(작업 F · R-1).
 * 링크 = 문항 화면(`/csat/item/[slug]` → `loadCsatItemExplain`)이 실제로 여는 문항 — 학습자 뷰 `csat_items_public` 에 있고(학력평가는 발행 분석이 있을 때만 실린다)
 * 발행 분석이 있는 문항. 전에는 `csat_items` 의 in_scope · body_ok 만 봐서 학평 도표 문항이 404 로 가고, 본문 판정이 false 인데 화면이 열리는 문항에는 링크가 없었다.
 * 링크를 못 내면 까닭(noPage)을 하나 붙인다 — 칸 · 계산에는 쓰지 않는다. 보류 시험은 문항 화면이 따로 막는다(지금처럼).
 */
export type NoPageReason = 'listening' | 'chart' | 'not_ready'
export async function loadItemCells(db: SupabaseClient, itemIds: string[]): Promise<{ cells: Map<string, ItemCell>; withPage: Set<string>; noPage: Map<string, NoPageReason> }> {
  const ids = [...new Set(itemIds)]
  const out = new Map<string, ItemCell>(), withPage = new Set<string>(), noPage = new Map<string, NoPageReason>()
  if (ids.length === 0) return { cells: out, withPage, noPage }
  const types = new Map<string, string>()
  for (const part of chunks(ids, 300)) {
    const rows = must(await db.from('csat_items').select('id, type_id, in_scope, body_ok').in('id', part), '문항') as Row[]
    for (const r of rows) { if (str(r.id) && str(r.type_id)) types.set(r.id as string, r.type_id as string) }
    const open = new Set((must(await db.from('csat_items_public').select('id').in('id', part), '문항 화면') as Row[]).map((r) => r.id as string))
    // 발행 분석은 문항마다 판본이 여러 행이다 — 50문항씩 읽어 한 번의 응답 상한(PAGE)에 닿지 않게 하고, 닿으면 멈춘다(capped)
    const analysed = new Set<string>()
    for (const few of chunks(part, 50)) for (const r of capped(must(await db.from('csat_item_analyses').select('item_id').in('status', ['published']).in('item_id', few).limit(PAGE), '발행 분석') as Row[], PAGE, '발행 분석')) analysed.add(r.item_id as string)
    for (const id of part) if (open.has(id) && analysed.has(id)) withPage.add(id)
    const maps = must(await db.from('csat_skeleton_item_map').select('item_id, primary_task, level, section, created_at').in('item_id', part).order('created_at', { ascending: true }), '문항 대응표') as Row[]
    for (const r of maps) {
      const id = r.item_id as string, [examId, no] = id.split('#')
      const typeId = types.get(id) ?? null
      const task = isTaskId(r.primary_task) ? r.primary_task : taskOfType(typeId)
      const lv = num(r.level)
      const level = (lv && lv >= 1 && lv <= 4 ? lv : typeMeanLevel(typeId, task)) as Level | null
      out.set(id, { itemId: id, examId, no: Number(no), task, level, levelFromTypeMean: !(lv && lv >= 1 && lv <= 4) && level !== null, typeId, section: r.section === 'listening' ? 'listening' : 'reading' })
    }
  }
  for (const id of ids) {
    if (out.has(id)) continue
    const typeId = types.get(id) ?? null, task = taskOfType(typeId), [examId, no] = id.split('#')
    out.set(id, { itemId: id, examId, no: Number(no), task, level: typeMeanLevel(typeId, task), levelFromTypeMean: true, typeId, section: Number(no) <= 17 ? 'listening' : 'reading' })
  }
  for (const id of ids) if (!withPage.has(id)) noPage.set(id, Number(id.split('#')[1]) <= 17 ? 'listening' : types.get(id) === 'R-CHART' ? 'chart' : 'not_ready')
  return { cells: out, withPage, noPage }
}

/**
 * **닫은 경로** — 학습지도는 문항을 내지 않는다(설계서 §0-보). 점검 · 연습 문항 풀 조회는 남겨 두되 어디서도 부르지 않는다.
 * (S6 의 것 그대로: 대상 칸의 평가원 기출 · 본문이 있는 독해)
 */
export async function loadCheckPool(db: SupabaseClient, cells: CellId[]): Promise<PoolItem[]> {
  if (cells.length === 0) return []
  const tasks = [...new Set(cells.map((c) => c.slice(0, 2)))].filter((t) => !t.startsWith('L'))
  if (tasks.length === 0) return []
  const want = new Set(cells)
  const rows = await readByCursor('점검 문항 풀', (after) => {
    const q = db.from('csat_skeleton_item_map').select('item_id, codebook_rev, primary_task, level, section').in('primary_task', tasks).eq('section', 'reading').not('level', 'is', null).not('item_id', 'like', 'H%').order('item_id', { ascending: true }).order('codebook_rev', { ascending: true }).limit(PAGE)
    return after ? q.or(afterMapKey(after)) : q
  }, mapKey)
  return rows.filter((r) => want.has(cellId(r.primary_task as TaskId, r.level as Level))).map((r) => { const [examId, no] = (r.item_id as string).split('#'); return { itemId: r.item_id as string, cell: cellId(r.primary_task as TaskId, r.level as Level), examId, no: Number(no) } })
}

/** 입력할 수 있는 회차 — 정답표가 45문항 다 있는 회차. 회차마다 칸별 문항 수는 대응표에서(지문 · 선지는 읽지 않는다) */
export async function loadExamCatalog(db: SupabaseClient, labels: Map<string, string>): Promise<ExamInfo[]> {
  // 정답표의 고유 키 = (회차, 번호)
  const keys = await readByCursor('정답표', (after) => {
    const q = db.from('csat_dx_answer_key').select('exam_id, no').order('exam_id', { ascending: true }).order('no', { ascending: true }).limit(PAGE)
    return after ? q.or(`exam_id.gt.${quoted(after.exam_id)},and(exam_id.eq.${quoted(after.exam_id)},no.gt.${Number(after.no)})`) : q
  }, (r) => `${r.exam_id}\u0000${String(r.no).padStart(4, '0')}`)
  const count = new Map<string, number>()
  for (const k of keys) count.set(k.exam_id as string, (count.get(k.exam_id as string) ?? 0) + 1)
  const maps = await readByCursor('문항 대응표', (after) => {
    const q = db.from('csat_skeleton_item_map').select('item_id, codebook_rev, primary_task, level').not('primary_task', 'is', null).not('level', 'is', null).order('item_id', { ascending: true }).order('codebook_rev', { ascending: true }).limit(PAGE)
    return after ? q.or(afterMapKey(after)) : q
  }, mapKey)
  const byExam = new Map<string, Map<string, string>>()
  for (const m of maps) {
    const id = m.item_id as string, examId = id.split('#')[0]
    if (!isTaskId(m.primary_task)) continue
    // 고1 · 고2 학력평가 듣기(1~17번)는 대응표에 과제(L1~L3)가 붙어 있어도 과제별 칸으로 세지 않는다(S15) — 응답지에서 한 덩어리로 받기 때문이다.
    // 고3 학력평가 듣기는 과제 칸에 들어가므로 센다(S17 — 단계가 있는 행만 · 위 조회가 단계 없는 행을 이미 뺀다)
    if (hakListeningPlace(examId) === 'lump' && Number(id.split('#')[1]) <= 17) continue
    const one = byExam.get(examId) ?? new Map<string, string>()
    one.set(id, cellId(m.primary_task, m.level as Level)); byExam.set(examId, one)
  }
  return [...count.entries()].filter(([, n]) => n === 45).map(([id]) => {
    const cells: Record<string, number> = {}
    for (const c of byExam.get(id)?.values() ?? []) cells[c] = (cells[c] ?? 0) + 1
    return { id, label: labels.get(id) ?? id, cells }
  })
}

/** 표가 없는 환경(마이그레이션 전) */
const tableMissing = (e: { code?: string | null }) => e.code === '42P01' || e.code === 'PGRST205'
/** 기준 고르기 · 고1 · 고2 기준의 목표 행. 표가 없으면 빈 목록(고3 · 수능 기준으로만 돈다) · 그 밖의 실패는 던진다 */
export async function loadBasisRows(db: SupabaseClient, userId: string): Promise<BasisRow[]> {
  const { data, error } = await db.from('csat_goal_basis').select('id, basis, kind, target_grade, target_date, weekly_minutes, created_at').eq('user_id', userId).order('id', { ascending: true }).limit(500)
  if (error) { if (tableMissing(error)) return []; throw new Error(`기준 조회 실패: ${error.message}`) }
  return capped((data ?? []) as Row[], 500, '기준').filter((r) => isBasis(r.basis) && (r.kind === 'choose' || r.kind === 'goal')).map((r) => ({ id: r.id as number, basis: r.basis as Basis, kind: r.kind as 'choose' | 'goal', targetGrade: grade(r.target_grade), targetDate: str(r.target_date), weeklyMinutes: num(r.weekly_minutes), createdAt: String(r.created_at) }))
}

/**
 * 지금의 기준만 읽는다 — 고른 것 → 없으면 가장 최근에 본 시험의 종류 → 그것도 없으면 고3 · 수능.
 * 화면 한 벌(loadGoalReach)의 기준과 같은 규칙이다. 시험 종류는 회차 이름에서만 읽는다(점수 · 정오 칸을 읽지 않는다).
 */
export async function loadCurrentBasis(db: SupabaseClient, userId: string): Promise<Basis> {
  // 「고3 · 수능 기준만」(S41)이면 짧은 확인 · 교재도 늘 고3 · 수능 기준 값으로 본다
  if (kice3Only()) return 'kice3'
  const rows = await loadBasisRows(db, userId)
  const chosen = rows.filter((r) => r.kind === 'choose').at(-1)?.basis
  if (chosen) return chosen
  const { data, error } = await db.from('csat_dx_session').select('exam_id, taken_at').eq('user_id', userId).order('taken_at', { ascending: false }).limit(1)
  if (error) throw new Error(`시험 기록 조회 실패: ${error.message}`)
  const examId = (data ?? [])[0]?.exam_id
  return typeof examId === 'string' ? trackOfExam(examId) : 'kice3'
}

export async function loadGoalReach(db: SupabaseClient, userId: string, labels: Map<string, string> = new Map()): Promise<GoalReachData> {
  const [sessRes, scoreRes, goalRes, planRes, checkRes, doneRes, keptRes, exams, followups, basisRows] = await Promise.all([
    db.from('csat_dx_session').select('id, exam_id, taken_at, created_at, raw_score, grade').eq('user_id', userId).order('taken_at', { ascending: true }).limit(200),
    db.from('csat_goal_score_record').select('id, exam_label, taken_at, taken_time, total_score, listening_score, reading_score, grade, created_at').eq('user_id', userId).order('taken_at', { ascending: true }).limit(200),
    db.from('csat_map_goal_version').select('id, target_score, target_grade, target_date, planning_budget').eq('user_id', userId).order('id', { ascending: false }).limit(1),
    // 계획은 기준마다 따로다 — 판마다 goal(jsonb)에 어느 기준의 계획인지 적혀 있다. 최근 판들을 읽어 지금 기준의 것만 고른다
    db.from('csat_goal_plan').select('id, created_at, as_of, reason, goal_version_id, lines, allocation, goal').eq('user_id', userId).order('id', { ascending: false }).limit(200),
    db.from('csat_goal_check').select('id, plan_id, kind, cell, method, due_on, items, short_of_items, result, resolved_at, created_at').eq('user_id', userId).order('id', { ascending: true }).limit(500),
    db.from('csat_goal_done').select('cell, week, done, id, plan_id').eq('user_id', userId).order('id', { ascending: true }).limit(1000),
    db.from('csat_goal_choice').select('to_value, id, plan_id').eq('user_id', userId).eq('field', 'adjust').is('cell', null).order('id', { ascending: false }).limit(100),
    loadExamCatalog(db, labels),
    loadFollowupRows(db, userId),
    loadBasisRows(db, userId),
  ])
  // 보류 관문 — 보류 중인 시험의 응답지는 지도 · 점수 · 틀린 문항 어디에도 넣지 않는다(판정 실패면 전부 보류 · fail-closed). 진단 리포트와 같은 규칙
  const allSessRows = capped(must(sessRes, '시험 기록') as Row[], 200, '시험 기록')
  const { held, failed: gateFailed } = await examEmbargoDecision([...new Set(allSessRows.map((s) => s.exam_id as string))], { db })
  const sessRows = allSessRows.filter((s) => !held.has(s.exam_id as string))
  const sessionIds = sessRows.map((s) => s.id as string)
  const responses: Row[] = [], metas = new Map<string, Row>(), seen = new Set<string>(), points = new Map<string, number>()
  for (const part of chunks(sessionIds, 20)) {
    // 한 묶음 = 기록 20개 × 45문항 = 900행 — 한 응답의 상한(1,000행) 안이다. 닿으면 잘린 것이므로 던진다
    responses.push(...capped(must(await db.from('csat_dx_response').select('session_id, item_no, item_id, is_correct, chosen_option, confidence').in('session_id', part).limit(PAGE), '응답') as Row[], PAGE, '응답'))
    for (const m of must(await db.from('csat_goal_session_meta').select('session_id, taken_time, report_raw_score, report_grade, solved_through, marks_asked, scope').in('session_id', part).eq('user_id', userId).limit(PAGE), '기록 부가 정보') as Row[]) metas.set(m.session_id as string, m)
    for (const m of must(await db.from('csat_goal_response_mark').select('session_id, item_no, seen_before').in('session_id', part).eq('user_id', userId).limit(PAGE), '풀어 본 문항 표시') as Row[]) if (m.seen_before) seen.add(`${m.session_id}|${m.item_no}`)
  }
  const examIds = [...new Set(sessRows.map((s) => s.exam_id as string))]
  for (const part of chunks(examIds, 20)) for (const k of capped(must(await db.from('csat_dx_answer_key').select('exam_id, no, points').in('exam_id', part).limit(PAGE), '배점') as Row[], PAGE, '배점')) points.set(`${k.exam_id}#${k.no}`, k.points as number)
  const { cells, withPage, noPage } = await loadItemCells(db, sessRows.flatMap((s) => Array.from({ length: 45 }, (_, i) => `${s.exam_id}#${i + 1}`)))
  // 학력평가 듣기(1~17번)의 단계 — 문항 · 과제 대응이 없어 그 회차 응답 통계의 오답률 대역으로 붙인다(필요 수준표를 만든 방식 그대로). 통계가 없는 회차는 단계를 모른다(세지 않는다).
  // 통계 값은 단계를 정하는 데만 쓰고 화면으로 보내지 않는다.
  const lumpLevels = new Map<string, Level>()
  for (const part of chunks(examIds.filter(isHakExam), 20)) for (const r of capped(must(await db.from('csat_item_response_stats').select('exam_id, no, correct_rate').in('exam_id', part).lte('no', 17).limit(PAGE), '학력평가 듣기 통계') as Row[], PAGE, '학력평가 듣기 통계')) {
    const rate = num(r.correct_rate)
    if (rate !== null && rate >= 0 && rate <= 1) lumpLevels.set(`${r.exam_id}#${r.no}`, levelOfWrongRate(1 - rate))
  }

  const records: LearnerRecord[] = [], sessions: SessionView[] = [], wrongs: SheetWrong[] = []
  const byMark = (c: unknown): Mark => (c === 'guess' ? 'guess' : c === 'timeout' ? 'timeout' : 'none')
  for (const s of sessRows) {
    const id = s.id as string, examId = s.exam_id as string, meta = metas.get(id)
    const scope = meta?.scope === 'reading' ? 'reading' : 'full'
    const takenAt = actualTime(s.taken_at as string, str(meta?.taken_time)), enteredAt = String(s.created_at)
    // 독해만 넣은 기록은 듣기 문항(1~17)을 통째로 뺀다 — 안 넣은 것을 틀린 것으로 세지 않는다
    const mine = responses.filter((r) => r.session_id === id && (scope === 'full' || (r.item_no as number) >= 18))
    const marksAsked = meta?.marks_asked === true || mine.some((r) => r.confidence === 'guess' || r.confidence === 'timeout')
    const track = trackOfExam(examId), hak = isHakExam(examId)
    let noLevel = 0
    const items: RecordItem[] = mine.map((r) => {
      const cell = cells.get(`${examId}#${r.item_no}`)
      const base = { itemId: `${examId}#${r.item_no}`, correct: r.is_correct === true, mark: byMark(r.confidence), seenBefore: seen.has(`${id}|${r.item_no}`) }
      // 학력평가 듣기(1~17번)는 과제 대응이 없다 — 과제 구분 없이 「듣기」 한 덩어리로 센다(평가원 듣기 3과제 칸과 섞지 않는다)
      if (hak && (r.item_no as number) <= 17) {
        // 고3 학력평가 듣기 → 고3 · 수능 지도의 듣기 과제 칸(L1~L3)(S17). 통계가 없어 단계를 모르는 회차는 세지 않는다
        if (hakListeningPlace(examId) === 'task_cell') return { ...base, ...g3ListeningCell(cell) }
        return { ...base, task: null, level: null, lump: 'hak_listening' as const, lumpLevel: lumpLevels.get(`${examId}#${r.item_no}`) ?? null }
      }
      // 학년별 지도(고1 · 고2): 그 학년 척도의 단계가 없는 문항은 세지 않는다(평가원 유형 평균으로 대신 붙이면 다른 척도가 섞인다)
      if (track !== 'kice3' && cell?.levelFromTypeMean) { noLevel++; return { ...base, task: cell.task, level: null } }
      return { ...base, task: cell?.task ?? null, level: cell?.level ?? null }
    })
    const counts = countsTowardCells(examId)
    const record: LearnerRecord = { id: `exam:${id}`, kind: counts ? 'exam' : 'reference', track, takenAt, enteredAt, marksAsked, items }
    for (const r of mine) if (r.is_correct !== true && typeof r.chosen_option === 'number') { const c = cells.get(`${examId}#${r.item_no}`); wrongs.push({ sessionId: id, itemId: `${examId}#${r.item_no}`, chosen: r.chosen_option, cell: c?.task && c.level && !(track !== 'kice3' && c.levelFromTypeMean) && !(hak && (r.item_no as number) <= 17 && (hakListeningPlace(examId) === 'lump' || c.levelFromTypeMean)) ? cellId(c.task, c.level) : null, takenAt }) }
    records.push(record)
    const readingScore = mine.filter((r) => (r.item_no as number) >= 18 && r.is_correct === true).reduce((sum, r) => sum + (points.get(`${examId}#${r.item_no}`) ?? 0), 0)
    sessions.push({
      id, examId, kind: examKind(examId), counts, track, noLevel, scope, takenAt, enteredAt,
      rawScore: scope === 'full' ? num(s.raw_score) : null, readingScore, grade: scope === 'full' ? grade(s.grade) : null, marksAsked,
      reportRawScore: num(meta?.report_raw_score), reportGrade: grade(meta?.report_grade), solvedThrough: num(meta?.solved_through),
      answered: mine.filter((r) => r.chosen_option !== null).length, unanswered: Math.max(0, (scope === 'reading' ? 28 : 45) - mine.filter((r) => (scope === 'reading' ? (r.item_no as number) >= 18 : true) && (r.chosen_option !== null || r.confidence === 'timeout')).length), guessed: mine.filter((r) => r.confidence === 'guess').length, timedOut: mine.filter((r) => r.confidence === 'timeout').length, seenBefore: items.filter((i) => i.seenBefore).length,
      // 「고3 · 수능 기준만」(S41) 또는 학평 원문 닫힘(CSAT_HAK_TEXT=0)이면 학력평가 문항 화면으로 가는 링크를 내지 않는다 — 학평 화면 권리 결정 전
      wrong: !hakItemLinksOpen() && isHakExam(examId) ? wrongItemsOf(record, () => false, () => 'hak_closed') : wrongItemsOf(record, (itemId) => withPage.has(itemId), (itemId) => noPage.get(itemId) ?? 'not_ready'),
      // 듣기(1~17번) 가운데 난도 정보(응시자 통계 · 대응표 단계)가 없어 칸에 세지 않은 문항 수 — 화면이 「왜 듣기 칸이 비었나」 를 말한다(작업 F · R-3)
      listeningUncounted: scope === 'full' ? items.filter((i) => Number(i.itemId?.split('#')[1]) <= 17 && (i.lump ? i.lumpLevel == null : i.level == null)).length : 0,
    })
  }
  const checks: SavedCheck[] = capped(must(checkRes, '점검') as Row[], 500, '점검').map((r) => ({
    id: r.id as number, planId: num(r.plan_id), kind: r.kind === 'start' ? 'start' : 'biweekly', cell: r.cell as CellId, method: (str(r.method) as MethodId | null), dueOn: r.due_on as string,
    items: Array.isArray(r.items) ? (r.items as unknown[]).filter((x): x is string => typeof x === 'string') : [], shortOfItems: r.short_of_items === true,
    result: r.result && typeof r.result === 'object' ? (r.result as Row) : null, resolvedAt: str(r.resolved_at), createdAt: String(r.created_at),
  }))
  // 지금의 기준 — 고른 것 → 없으면 가장 최근 응답지의 시험 종류. 목표 · 계획 · 점검 · 한 것 표시는 이 기준의 것만 읽는다
  const basis0 = basisInfo(basisRows, sessions.map((s) => ({ track: s.track, takenAt: s.takenAt })))
  const basis = kice3Only() ? limitToKice3(basis0) : basis0
  const now: Basis = basis.current ?? 'kice3'
  const g = (must(goalRes, '목표') as Row[])[0]
  const budget = g?.planning_budget && typeof g.planning_budget === 'object' ? (g.planning_budget as Row) : null
  const hakGoal = basisGoalOf(basisRows, now)
  const plans = capped(must(planRes, '계획') as Row[], 200, '계획').filter((r) => basisOfPlanGoal(r.goal) === now)
  const planIds = new Set(plans.map((r) => r.id as number))
  // 계획 번호가 없는 앞선 기록은 고3 · 수능 기준의 것이다
  const mine = (planId: unknown) => (typeof planId === 'number' ? planIds.has(planId) : now === 'kice3')
  const p = plans[0]
  const alloc = p?.allocation && typeof p.allocation === 'object' ? (p.allocation as Row) : null
  const lines = Array.isArray(p?.lines) ? (p!.lines as Row[]) : []
  return {
    // 고3 · 수능 기준의 목표는 기존 목표 표 · 고1 · 고2 기준의 목표는 기준 표(그 기준의 등급 — 다른 기준으로 옮기지 않는다)
    goal: now === 'kice3'
      ? (g ? { versionId: g.id as number, targetGrade: grade(g.target_grade), targetScore: num(g.target_score), targetDate: str(g.target_date), weeklyMinutes: num(budget?.weeklyMinutes) } : null)
      : (hakGoal ? { versionId: hakGoal.id, targetGrade: hakGoal.targetGrade, targetScore: null, targetDate: hakGoal.targetDate, weeklyMinutes: hakGoal.weeklyMinutes } : null),
    basis,
    held: { sheets: allSessRows.length - sessRows.length, failed: gateFailed },
    records, sessions,
    scoreRecords: capped(must(scoreRes, '점수 기록') as Row[], 200, '점수 기록').map((r) => ({ id: r.id as string, examLabel: r.exam_label as string, takenAt: actualTime(r.taken_at as string, str(r.taken_time)), enteredAt: String(r.created_at), total: num(r.total_score), listening: num(r.listening_score), reading: num(r.reading_score), grade: grade(r.grade) })),
    exams,
    plan: p ? {
      id: p.id as number, createdAt: String(p.created_at), asOf: String(p.as_of), reason: String(p.reason), goalVersionId: num(p.goal_version_id),
      choices: choicesOfSavedLines(lines),
      dailyBasics: alloc?.dailyBasics === true,
      methodHistory: alloc?.methodHistory && typeof alloc.methodHistory === 'object' ? (alloc.methodHistory as Record<string, MethodId[]>) : {},
      frozen: frozenPlanOf({ lines: p.lines, allocation: p.allocation, goalVersionId: num(p.goal_version_id), savedAt: str(alloc?.savedAt) ?? String(p.created_at) }),
    } : null,
    planCount: plans.length,
    checks: checks.filter((c) => mine(c.planId)),
    done: capped(must(doneRes, '한 것 표시') as Row[], 1000, '한 것 표시').filter((r) => mine(r.plan_id)).map((r) => ({ cell: r.cell as CellId, week: r.week as number, done: r.done === true })),
    explanations: followups.status === 'ok' ? explanationsOf(followups.rows, wrongs) : null,
    kept: (must(keptRes, '계획 유지 기록') as Row[]).filter((r) => mine(r.plan_id)).map((r) => (r.to_value && typeof r.to_value === 'object' && (r.to_value as Row).kind === 'keep_plan' ? str((r.to_value as Row).key) : null)).filter((k): k is string => k !== null),
  }
}
