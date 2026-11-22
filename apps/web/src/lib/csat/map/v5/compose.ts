// apps/web/src/lib/csat/map/v5/compose.ts
//
// 목표 도달 관리(v5) 화면 한 벌 — 기록 → 지도 → 격차 → 안내 → 계획 → 점검 → 전망. 순수 함수(시각 주입 · DB 없음).
// **학습지도는 결과 입력만 받는다(설계서 §0-보).** 문항을 내지 않는다 — 시작 점검 · 2주 점검 · 「이번 주에 풀 기출」 은
// 「풀 회차 추천 + 응답지 입력」 으로 바뀌었다. 칸 상태의 재료는 입력한 응답지(kind exam)뿐이다.

import { cellChanges, cellMap, lumpStatus, recordsForBasis, statusOf, trackRecords, type CellChange, type CellMap, type LearnerRecord, type LumpStatus, type Track } from './cells'
import { examAnchors, outlook, replanProposals, type CheckResult, type Outlook, type Proposal } from './check'
import { BASES, gradeOfScore, parseCell, REACH_WINDOW_EXAMS, scoreTarget, STABLE_MIN_ITEMS, WINDOW_EXAMS, type Basis, type CellId, type Grade } from './definition'
import type { EditionNote } from './edition'
import type { ItemExplanation } from './explain'
import { gapOf, type Gap, type ReachCheck } from './gap'
import { guidanceFor, judgeCheckWindow, recommendExams, type ExamInfo, type Guidance, type Recommendation } from './input-only'
import { allocate, BASELINE, METHODS, planLines, productPickOf, weeklyProgress, type Allocation, type MethodId, type PlanChoice, type PlanLine, type WeekSlot } from './plan'
import { stallOf, type Stall } from './stall'

export interface ComposeInput {
  asOf: string
  /** 지도의 기준(학습자가 고른다 — 설계서 §0-보3). 없으면 고3 · 수능. 목표 · 채울 칸 · 계획 · 점검 · 전망은 이 기준의 응답지와 이 기준의 필요 수준표로만 계산한다 */
  basis?: Basis
  /** 전에 골랐던 기준 — 그 기준의 지도는 「지난 기준 기록」 으로 따로 보여 준다 */
  pastBases?: Basis[]
  goal: { targetGrade: Grade | null; targetDate: string | null; weeklyMinutes: number | null; versionId?: number | null } | null
  records: LearnerRecord[]
  /** 실제 시험 점수(응답지 채점 또는 점수만 넣은 기록) — 「지금 몇 등급」 은 이것으로만 말한다 */
  scores: { takenAt: string; total: number | null; grade: Grade | null; source: 'sheet' | 'score_only'; /** 응답지 회차 id — 연속 판정에서 같은 회차를 한 번만 센다(F 17단계) */ examId?: string }[]
  choices: PlanChoice[]
  dailyBasics: boolean
  /** 계획을 처음 세운 실제 시점(주차의 기준) — 없으면 asOf(아직 저장한 계획이 없다) */
  planAsOf: string | null
  /** 굳은 계획 — 가장 최근에 저장한 판의 줄과 주차(지난 주 포함). 있으면 채울 칸이 바뀌어도 줄을 다시 만들지 않는다 */
  frozen?: FrozenPlan | null
  /** 학습자가 계획을 고치는 중(저장 직전의 계산): edit = 굳은 줄의 방법 · 분량만 · rebuild = 지금의 채울 칸으로. again = 점검 뒤 한 주기 더 하기로 고른 칸 */
  draft?: { mode: 'edit' | 'rebuild'; again?: CellId[] }
  /** 「지금 계획 그대로」 를 고른 기록(planChange.key) */
  kept?: string[]
  /** 문항별 설명(기출분석의 오답 따라가기 — 응답지 오답에 묶인 것). null = 읽지 못함(「없음」 이 아니다) · 생략 = 없음 */
  explanations?: ItemExplanation[] | null
  /** 학년별 지도에서 단계 정보가 없어 세지 않은 독해 문항 수(기준 키별) */
  noLevel?: Partial<Record<Track, number>>
  methodHistory: Record<string, MethodId[]>
  /** 입력할 수 있는 회차(정답 · 문항 정보가 있는 것)와 회차마다 칸별 문항 수 · 이미 기록이 있는 회차 */
  exams: ExamInfo[]
  takenExamIds: string[]
  /** 학습자가 표시한 「한 것」 — 계획 줄 × 주차(가장 늦은 표시가 지금 값 · 입력 순서대로) */
  done: { cell: CellId; week: number; done: boolean }[]
  /**
   * 이미 학습자가 고른 점검(칸 × 점검 기준일) — 다시 묻지 않는다.
   * outcome · at(고른 시각)이 있으면 그 칸의 「마지막 칸 판정」 을 안다(filled · not_filled 만) — 누적 창이 그 뒤로 이어 모은다(v5-canon-1.13)
   */
  decided: { cell: CellId; dueOn: string; outcome?: string | null; at?: string | null }[]
  /**
   * 품목을 놓은 줄에서 마친 꼭지(S25 · F1 §3 K4) — 그 줄의 칸 · 마친 시각. **진행률에만 쓴다**(칸 상태 · 판정 · 점검은 응답지로만).
   * 품목을 놓은 줄은 「한 것 표시」 대신 이것으로 그 주에 한 것을 센다(주당 꼭지 수를 다 마치면 그 줄을 한 것으로 본다)
   */
  lessonsDone?: { cell: CellId; at: string }[]
  /** 도달 최소선 규칙(LONG_B 3단계 · 스위치 CSAT_MAP_REACH_RULE 뒤 · 없으면 now = 정본 그대로) */
  reachRule?: 'now' | 'few_full' | 'long_window' | 'judgeable' | 'judgeable2' | 'judgeable3'
  /** 전망 중간 신호(S52 · 스위치 CSAT_MAP_OUTLOOK_STALL) — true 일 때만 view.stall 을 센다 */
  outlookStall?: boolean
  /** 거짓 표시 줄이기 2(스위치 CSAT_MAP_REACH_CONFIRM · 기본 꺼짐) — 도달 표시를 두 기록 연속일 때만 「확정」, 처음은 「한 번 더 확인」(판정값 cellsMet · scoreMet 은 그대로) */
  reachConfirm?: boolean
}
export interface FrozenPlan { savedAt: string; goalVersionId: number | null; lines: PlanLine[]; alloc: Allocation }
type Json = Record<string, unknown>
const cellsOf = (v: unknown): CellId[] => (Array.isArray(v) ? v.filter((c): c is CellId => typeof c === 'string' && parseCell(c) !== null) : [])
/** 저장한 계획 한 판(jsonb) → 굳은 계획. 모양이 어긋난 값은 버리거나 운영 기준량으로 읽는다(지어내지 않는다) */
export function frozenPlanOf(row: { lines: unknown; allocation: unknown; goalVersionId: number | null; savedAt: string }): FrozenPlan {
  const n = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d)
  const lines: PlanLine[] = (Array.isArray(row.lines) ? (row.lines as Json[]) : []).filter((l) => typeof l.cell === 'string' && parseCell(l.cell) !== null).map((l): PlanLine => ({
    cell: l.cell as CellId, method: METHODS.some((m) => m.id === l.method) ? (l.method as MethodId) : 'basic', material: 'past_items', itemsPerWeek: n(l.itemsPerWeek, BASELINE.itemsPerWeek), weeks: n(l.weeks, BASELINE.weeksPerCell), check: 'biweekly',
    source: l.source === 'learner' ? 'learner' : 'baseline', included: l.included !== false, ...(l.closed === true ? { closed: true } : {}),
    // 품목을 놓은 줄(S25) — 품목 값이 온전할 때만 bank_product 로 읽는다(아니면 기출 줄 그대로)
    ...(l.material === 'bank_product' && productPickOf(l.product) ? { material: 'bank_product' as const, product: productPickOf(l.product)! } : {}),
  }))
  const a = row.allocation && typeof row.allocation === 'object' ? (row.allocation as Json) : {}
  const o = a.options && typeof a.options === 'object' ? (a.options as Json) : {}
  const weeks: WeekSlot[] = (Array.isArray(a.weeks) ? (a.weeks as Json[]) : []).filter((w) => Number.isInteger(w.week) && typeof w.startsOn === 'string').map((w) => ({ week: w.week as number, startsOn: w.startsOn as string, cells: cellsOf(w.cells), minutes: n(w.minutes, 0), checkDue: cellsOf(w.checkDue) })).sort((x, y) => x.week - y.week)
  const alloc: Allocation = {
    weeksAvailable: n(a.weeksAvailable, weeks.length), weeklyMinutes: n(a.weeklyMinutes, 0), basicsMinutes: n(a.basicsMinutes, 0), weeks, placed: cellsOf(a.placed), unplaced: cellsOf(a.unplaced), coverage: n(a.coverage, 1),
    options: { needWeeklyMinutes: typeof o.needWeeklyMinutes === 'number' ? o.needWeeklyMinutes : null, needWeeks: typeof o.needWeeks === 'number' ? o.needWeeks : null, canLowerTarget: o.canLowerTarget === true, dropCells: cellsOf(o.dropCells) },
  }
  return { savedAt: row.savedAt, goalVersionId: row.goalVersionId, lines, alloc }
}
/**
 * 다른 기준의 지도(S9 §0-2 · S12) — 지금 기준이 아닌 기준의 응답지로 그 기준의 칸 상태만 보여 준다. 지금 기준의 지도와 섞지 않는다.
 * 그 기준의 목표 · 계획은 기준을 그쪽으로 바꾸면 열린다. past = 전에 골랐던 기준(「지난 기준 기록」)
 */
export interface GradeTrackView { track: Track; map: CellMap; sheets: number; past: boolean; noLevel: number; listening: LumpStatus | null }
/**
 * 2주 점검 한 칸 — 두 층(v5-canon-1.13): execution = 실행 점검(이 주기에 계획한 주 가운데 한 것으로 표시된 주 — 칸 상태 · 판정과 무관) ·
 * result = 칸 판정(입력한 응답지로만 · 누적 창). window = 판정에 쓴 응답지 수 · 이번 주기에 새로 넣은 응답지 수
 */
export interface CheckpointView { cell: CellId; dueOn: string; since: string; method: MethodId; execution: { weeks: number; done: number }; result: CheckResult & { newItems: [number, number]; window?: { sheets: number; fresh: number } } }
export interface GoalReachView {
  asOf: string
  /** need_sheet = 점수만 넣은 상태 — 응답지를 넣기 전까지 지도는 비어 있다 */
  stage: 'need_goal' | 'need_record' | 'need_sheet' | 'ready'
  /** 이 화면 한 벌이 계산된 기준 */
  basis: Basis
  /** 지금 기준의 응답지에서 난도 정보가 없어 세지 않은 문항 수(고1 · 고2 기준 — 고3 · 수능 기준은 유형 평균으로 놓으므로 0) */
  noLevel: number
  map: CellMap
  current: { grade: Grade | null; score: number | null; takenAt: string | null; source: 'sheet' | 'score_only' | null }
  targetScore: NonNullable<ReturnType<typeof scoreTarget>> | null
  gap: Gap | null
  /** 채울 칸마다의 안내(4단계) — 응답지에서 계산되는 사실만 근거로 든다 */
  guidance: Guidance[]
  lines: PlanLine[]
  alloc: Allocation | null
  /** 이번 주 진행 — 학습자의 「한 것 표시」(체크만으로는 칸 상태가 바뀌지 않는다) */
  progress: { week: number; cells: { cell: CellId; done: boolean; lessons?: { done: number; planned: number } }[]; planned: number; done: number; rate: number | null } | null
  outlook: Outlook | null
  replan: Proposal[]
  /** 풀 회차 추천(문항을 주지 않는다 — 밖에서 풀고 응답지를 넣는다) */
  recommend: Recommendation[]
  /** 2주 점검 — 주기가 끝난 칸의 판정과 조정 제안(아직 고르지 않은 것) */
  checkpoints: CheckpointView[]
  /** 점검 시점이 됐는가(계획한 칸의 주기가 끝난 것이 있다) */
  checkDue: boolean
  anchors: { month: string; label: string }[]
  changes: { since: string | null; cells: CellChange[] }
  /** scoreRule: 점수 조건의 꼴 — 없으면 최근 한 장(정본) · two_in_row = 최근 두 장 연속 목표 이상(S66 · judgeable2) */
  reached: { cellsMet: boolean; scoreMet: boolean | null; scoreRule?: 'two_in_row' | 'three_in_row'
    /** reachConfirm 이 켜지고 지금 도달(cellsMet · scoreMet)일 때만 — 바로 앞 기록 시점에도 도달이었으면 confirmed, 아니면 tentative(「도달한 것 같아요 — 한 번 더 확인」) */
    confirm?: 'tentative' | 'confirmed' }
  /** 채울 칸이 두 주기째 줄지 않음(S52 · 스위치가 켜졌고 조건이 다 설 때만 · stall.ts) */
  stall?: Stall
  /** 저장한 계획이 굳어 있는가 — 굳은 계획의 줄 · 주차는 학습자가 고를 때만 바뀐다 */
  planFrozen: boolean
  /** 채울 칸(또는 목표)이 굳은 계획과 달라졌다 — 「계획을 고칠까요?」 를 묻는다. added = 계획에 없는 새 채울 칸 · removed = 계획에 남아 있지만 이제 안정인 칸 */
  planChange: { added: CellId[]; removed: CellId[]; goalChanged: boolean; key: string } | null
  /** 계획의 교재가 새 판으로 바뀐 것(S49 · 서버가 읽을 때 붙인다 — 없으면 키도 없다) */
  editions?: EditionNote[]
  /** 다른 기준의 지도(지금 기준이 아닌 기준의 응답지 — 칸 상태만 · 지금 기준과 섞지 않는다) — 없으면 빈 배열 */
  tracks: GradeTrackView[]
  /** 학력평가 듣기 한 덩어리 칸(수능 기준 지도 쪽 — 고3 학력평가의 듣기 1~17번). 평가원 듣기 3과제 칸과 따로 */
  hakListening: LumpStatus | null
  /** 문항별 설명을 읽었는가 · 응답지 오답에 묶인 설명의 수 */
  explain: { status: 'ok' | 'error'; total: number }
}

const day = (iso: string) => iso.slice(0, 10)
const DAY = 86_400_000

/** 점수 조건 「두 장 연속 목표 이상」(S66) — 가장 최근 두 기록의 등급이 모두 목표 이상. 기록이 없으면 null(모름) · 하나뿐이면 false(아직 확인 중) */
export function twoInRowMet(scores: { grade: number | null; total: number | null }[], target: number): boolean | null {
  return inRowMet(scores, target, 2)
}
/** 최근 k 기록 연속 목표 이상(judgeable3 은 k = 3) — 가장 최근 기록이 없으면 null · 모자라면 false */
/**
 * 연속 판정에 쓸 기록 — 같은 회차(examId)를 다시 넣은 것은 가장 최근 하나만 남긴다(F 17단계 되물음: 같은 회차를 날짜만 바꿔 세 번 넣으면 「세 번 연속」 이 되던 것).
 * 회차 id 가 없는 기록(점수만 넣은 것)은 그대로 둔다. 순서는 시각 순 그대로.
 */
export function distinctExamScores<T extends { examId?: string }>(scores: readonly T[]): T[] {
  const lastAt = new Map<string, number>()
  scores.forEach((s, i) => { if (s.examId) lastAt.set(s.examId, i) })
  return scores.filter((s, i) => !s.examId || lastAt.get(s.examId) === i)
}
export function inRowMet(scores: { grade: number | null; total: number | null }[], target: number, k: number): boolean | null {
  const g = (s: { grade: number | null; total: number | null } | undefined) => (s ? s.grade ?? (s.total !== null ? gradeOfScore(s.total) : null) : null)
  if (g(scores.at(-1)) === null) return null
  for (let i = 1; i <= k; i++) { const v = g(scores.at(-i)); if (v === null || v > target) return false }
  return true
}

/** 거짓 표시 줄이기 2 — 지금 도달이면 앞 기록 시점의 도달 여부로 확정 · 한 번 더 확인을 붙인다(prevReached 가 null 이면 스위치 꺼짐 = 그대로) */
export function withConfirm(r: GoalReachView['reached'], prevReached: (() => boolean) | null): GoalReachView['reached'] {
  if (!prevReached || !(r.cellsMet && r.scoreMet === true)) return r
  return { ...r, confirm: prevReached() ? 'confirmed' : 'tentative' }
}

export function composeGoalReach(input: ComposeInput): GoalReachView {
  const { asOf, goal } = input
  const basis: Basis = input.basis ?? 'kice3'
  // 이 기준의 응답지만 지도 · 채울 칸 · 전망에 들어간다 — 다른 기준의 응답지는 섞지 않는다(기준 사이의 환산도 하지 않는다)
  const records = recordsForBasis(input.records, basis)
  const map = cellMap(records, asOf)
  const scores = input.scores.filter((s) => Date.parse(s.takenAt) <= Date.parse(asOf)).sort((a, b) => Date.parse(a.takenAt) - Date.parse(b.takenAt))
  const last = scores.at(-1) ?? null
  const currentGrade = last ? (last.grade ?? (last.total !== null ? gradeOfScore(last.total) : null)) : null
  const current = { grade: currentGrade, score: last?.total ?? null, takenAt: last?.takenAt ?? null, source: last?.source ?? null }
  const target = goal?.targetGrade ?? null
  // 다른 기준의 지도 — 그 기준의 응답지만으로 따로 계산한다(지금 기준의 지도 map 은 건드리지 않는다). 전에 골랐던 기준이면 「지난 기준 기록」
  const until = Date.parse(asOf)
  const tracks: GradeTrackView[] = ([...BASES].reverse() as Track[]).filter((t) => t !== basis).flatMap((track) => {
    const mine = trackRecords(input.records, track).filter((r) => Date.parse(r.takenAt) <= until && r.items.length > 0)
    if (mine.length === 0) return []
    return [{ track, map: cellMap(mine, asOf), sheets: mine.length, past: (input.pastBases ?? []).includes(track), noLevel: input.noLevel?.[track] ?? 0, listening: lumpStatus(mine, asOf, 'hak_listening') }]
  })
  // 고3 · 수능 기준에서 고3 학력평가의 듣기는 한 덩어리 칸(유형 칸과 따로) · 학력평가 기준에서는 듣기가 단계별 칸(L0)으로 지도에 들어 있다
  const hakListening = basis === 'kice3' ? lumpStatus(records.filter((r) => (r.track ?? 'kice3') === 'kice3'), asOf, 'hak_listening') : null
  const exps = input.explanations ?? []
  const explain = { status: input.explanations === null ? 'error' as const : 'ok' as const, total: exps.length }
  const empty: Omit<GoalReachView, 'stage'> = { basis, noLevel: basis === 'kice3' ? 0 : input.noLevel?.[basis] ?? 0, tracks, hakListening, explain, asOf, map, current, targetScore: target ? scoreTarget(target, basis) : null, gap: null, guidance: [], lines: [], alloc: null, progress: null, outlook: null, replan: [], recommend: [], checkpoints: [], checkDue: false, anchors: [], changes: { since: null, cells: [] }, reached: { cellsMet: false, scoreMet: null }, planFrozen: false, planChange: null }
  const sheets = records.filter((r) => r.kind === 'exam' && Date.parse(r.takenAt) <= Date.parse(asOf) && r.items.length > 0)
  if (!goal || !target || !goal.targetDate || goal.weeklyMinutes === null) return { ...empty, stage: 'need_goal' }
  const anchors = examAnchors(asOf, goal.targetDate, basis, input.exams)
  if (sheets.length === 0 && scores.length === 0) return { ...empty, anchors, stage: 'need_record' }

  const rule = input.reachRule ?? 'now'
  const reachAt = (m: CellMap, at: string): ReachCheck => (rule === 'few_full' ? { fewFull: true, windowFull: m.window.records >= WINDOW_EXAMS } : rule === 'long_window' ? { longMap: cellMap(records, at, REACH_WINDOW_EXAMS) } : rule === 'judgeable3' ? { fewAny: true, skipBelow: STABLE_MIN_ITEMS } : rule === 'judgeable' || rule === 'judgeable2' ? { fewFull: true, windowFull: m.window.records >= WINDOW_EXAMS, longMap: cellMap(records, at, REACH_WINDOW_EXAMS), skipUnjudgeable: true } : {})
  const gap = gapOf(map, target, currentGrade, basis, reachAt(map, asOf))
  const gapCells = gap.order.map((g) => g.cell)
  const reachedOf = (cellsMet: boolean, sc: typeof scores): GoalReachView['reached'] => {
    const last1 = sc.at(-1), g1 = last1 ? last1.grade ?? (last1.total !== null ? gradeOfScore(last1.total) : null) : null
    return rule === 'judgeable3' ? { cellsMet, scoreMet: inRowMet(distinctExamScores(sc), target, 3), scoreRule: 'three_in_row' as const }
      : rule === 'judgeable2' ? { cellsMet, scoreMet: twoInRowMet(distinctExamScores(sc), target), scoreRule: 'two_in_row' as const }
      : { cellsMet, scoreMet: g1 === null ? null : g1 <= target }
  }
  const recommend = recommendExams(input.exams, input.takenExamIds, gapCells, 5, basis)
  // 점수만 넣은 학습자 — 지도는 비어 있다. 기출 한 회를 풀고 응답지를 넣으라고 안내하고 회차를 추천한다
  if (sheets.length === 0) return { ...empty, anchors, gap, recommend, stage: 'need_sheet' }

  const planAsOf = input.planAsOf ?? asOf
  const anchor = Date.parse(`${day(planAsOf)}T00:00:00Z`)
  const weekNow = Math.floor((Date.parse(`${day(asOf)}T00:00:00Z`) - anchor) / (7 * DAY)) + 1
  const planGoal = { targetDate: goal.targetDate, weeklyMinutes: goal.weeklyMinutes, dailyBasics: input.dailyBasics }
  // 굳은 계획(S8 §0-2) — 저장한 계획의 줄과 주차는 학습자가 고르기 전에는 바뀌지 않는다. 지난 주의 줄은 그 주의 기록으로 남는다.
  const frozen = input.planAsOf ? input.frozen ?? null : null
  const aheadOf = (f: FrozenPlan) => new Set(f.alloc.weeks.filter((w) => w.week >= weekNow).flatMap((w) => w.cells))
  /** 아직 열려 있는 줄 — 이번 주부터의 주차에 있거나 · 배분하지 못했거나 · 학습자가 뺀 줄. 주기가 끝난 줄은 닫힌 줄이다 */
  const openIn = (f: FrozenPlan, ahead: Set<CellId>) => (l: PlanLine) => !l.closed && (ahead.has(l.cell) || f.alloc.unplaced.includes(l.cell) || !l.included)
  let lines: PlanLine[], alloc: Allocation
  if (!frozen) {
    lines = planLines(gap.order, input.choices)
    alloc = allocate(lines, planGoal, planAsOf, target < 9)
  } else if (!input.draft) {
    const open = openIn(frozen, aheadOf(frozen))
    lines = frozen.lines.map((l) => (open(l) ? l : { ...l, closed: true }))
    alloc = frozen.alloc
  } else {
    // 학습자가 고쳤을 때만: 지난 주는 그대로 두고 이번 주부터 다시 배분한다. rebuild = 지금의 채울 칸으로 · edit = 굳은 줄 그대로(방법 · 분량만)
    const ahead = aheadOf(frozen), open = openIn(frozen, ahead), again = new Set(input.draft.again ?? [])
    const cells = input.draft.mode === 'rebuild' ? gap.order.map((g) => g.cell) : frozen.lines.filter((l) => open(l) || again.has(l.cell)).map((l) => l.cell)
    const fresh = planLines(cells.map((cell) => ({ cell })), input.choices)
    const before = new Map(frozen.lines.map((l) => [l.cell, l]))
    const has = (week: number, cell: CellId) => frozen.alloc.weeks.find((w) => w.week === week)?.cells.includes(cell) === true
    // 이번 주에 이미 진행 중이고 방법이 그대로인 칸은 남은 주만 이어 간다(주기를 처음부터 다시 시작하지 않는다)
    const left: Record<string, number> = {}
    for (const l of fresh) {
      if (!has(weekNow, l.cell) || again.has(l.cell) || before.get(l.cell)?.method !== l.method) continue
      let n = 0
      for (let w = weekNow; has(w, l.cell); w++) { n++; if (frozen.alloc.weeks.find((x) => x.week === w)?.checkDue.includes(l.cell)) break }
      left[l.cell] = n
    }
    const next = allocate([...fresh.filter((l) => left[l.cell]), ...fresh.filter((l) => !left[l.cell])], planGoal, new Date(anchor + (weekNow - 1) * 7 * DAY).toISOString(), target < 9, { startWeek: weekNow, weeksOverride: left })
    const kept = new Set(cells)
    lines = [...fresh, ...frozen.lines.filter((l) => !kept.has(l.cell)).map((l) => ({ ...l, closed: true }))]
    alloc = { ...next, weeks: [...frozen.alloc.weeks.filter((w) => w.week < weekNow), ...next.weeks] }
  }

  // 진행률 = 학습자의 「한 것 표시」. 같은 칸 · 주차는 가장 늦은 표시가 지금 값
  const doneNow = new Map<string, boolean>()
  for (const d of input.done) doneNow.set(`${d.week}|${d.cell}`, d.done)
  // 품목을 놓은 줄은 꼭지 완료로만 — 그 줄의 「한 것 표시」 는 쓰지 않는다(같은 것을 두 군데서 묻지 않는다)
  const bankLine = new Map(lines.filter((l) => l.material === 'bank_product' && l.product).map((l) => [l.cell, l.product!.lessonsPerWeek]))
  const lessonsIn = new Map<string, number>()
  for (const d of input.lessonsDone ?? []) {
    if (!bankLine.has(d.cell) || !Number.isFinite(Date.parse(d.at))) continue
    // 마친 날은 서울 날짜로 센다(UTC 날짜면 한국 0~9시에 마친 꼭지가 앞날 · 앞 주로 들어갔다)
    const w = Math.floor((Date.parse(`${day(new Date(Date.parse(d.at) + 9 * 3_600_000).toISOString())}T00:00:00Z`) - anchor) / (7 * DAY)) + 1
    lessonsIn.set(`${w}|${d.cell}`, (lessonsIn.get(`${w}|${d.cell}`) ?? 0) + 1)
  }
  // 지난 주의 「한 것 표시」 는 남긴다 — 표시는 교재가 없던 때만 저장된다(markDone 이 교재 줄을 막는다). 주기 중간에 교재를 놓으면
  // 덮어쓰기가 그 앞 주의 표시를 지워 실행 점검 · 「지난주 계획한 칸의 n%」 가 0 으로 떨어졌다
  for (const w of alloc.weeks) for (const cell of w.cells) { const per = bankLine.get(cell); if (per !== undefined) { const k = `${w.week}|${cell}`; doneNow.set(k, (lessonsIn.get(k) ?? 0) >= per || (w.week < weekNow && doneNow.get(k) === true)) } }
  const marksOf = (week: number): Record<string, number> => Object.fromEntries(lines.filter((l) => doneNow.get(`${week}|${l.cell}`) === true).map((l) => [l.cell, l.itemsPerWeek]))
  const slot = alloc.weeks.find((w) => w.week === weekNow)
  const wp = slot && input.planAsOf ? weeklyProgress(lines, alloc, weekNow, marksOf(weekNow)) : null
  const progress = wp && slot ? { week: weekNow, cells: slot.cells.map((cell) => ({ cell, done: doneNow.get(`${weekNow}|${cell}`) === true, ...(bankLine.has(cell) ? { lessons: { done: Math.min(lessonsIn.get(`${weekNow}|${cell}`) ?? 0, bankLine.get(cell)!), planned: bankLine.get(cell)! } } : {}) })), planned: slot.cells.length, done: slot.cells.filter((cell) => doneNow.get(`${weekNow}|${cell}`) === true).length, rate: wp.rate } : null
  // 전망에는 끝난 지난주의 진행률을 쓴다(막 시작한 주의 0% 로 「위험」 이 뜨지 않게)
  const prev = alloc.weeks.find((w) => w.week === weekNow - 1)
  const lastWeekRate = prev && input.planAsOf && prev.cells.length ? prev.cells.filter((cell) => doneNow.get(`${prev.week}|${cell}`) === true).length / prev.cells.length : null

  // 2주 점검 — 주기가 끝난 칸. 두 층(v5-canon-1.13): 실행 점검(계획한 주 · 한 것) + 칸 판정(입력한 응답지 · 누적 창)
  const decided = new Set(input.decided.map((d) => `${d.cell}|${d.dueOn}`))
  const lastJudged = new Map<string, string>()
  for (const d of input.decided) if ((d.outcome === 'filled' || d.outcome === 'not_filled') && d.at && (!lastJudged.has(d.cell) || d.at > lastJudged.get(d.cell)!)) lastJudged.set(d.cell, d.at)
  const checkpoints: CheckpointView[] = []
  if (input.planAsOf) for (const w of alloc.weeks) {
    if (w.week >= weekNow) break
    for (const cell of w.checkDue) {
      // 이 주기가 시작된 주 — 앞 주로 거슬러 가되 앞선 주기의 점검 주에서 멈춘다(같은 칸을 다시 계획한 경우)
      let startWeek = w
      for (let p = alloc.weeks.find((x) => x.week === startWeek.week - 1); p && p.cells.includes(cell) && !p.checkDue.includes(cell); p = alloc.weeks.find((x) => x.week === startWeek.week - 1)) startWeek = p
      // 계획을 세운 날까지 본 응답지는 그 계획의 근거라 점검에 넣지 않는다(작업 F S-4 · v5-canon-1.12) — 주기 시작과 「계획한 날 다음 날」 가운데 늦은 쪽부터 센다
      const cycleStart = `${startWeek.startsOn}T00:00:00.000Z`
      const afterPlan = new Date(Date.parse(`${day(input.planAsOf)}T00:00:00.000Z`) + DAY).toISOString()
      const since = afterPlan > cycleStart ? afterPlan : cycleStart
      const dueOn = new Date(Date.parse(`${w.startsOn}T00:00:00Z`) + 7 * DAY).toISOString().slice(0, 10)
      if (decided.has(`${cell}|${dueOn}`)) continue
      const method = lines.find((l) => l.cell === cell)?.method ?? 'basic'
      const result = judgeCheckWindow({ cell, since, lastJudgedAt: lastJudged.get(cell) ?? null, asOf, records, before: statusOf(cellMap(records, new Date(Date.parse(since) - 1).toISOString()), cell), after: statusOf(map, cell), method, methodHistory: input.methodHistory[cell] ?? [] })
      // 실행 점검 — 이 주기(startWeek ~ w)에 그 칸을 계획한 주 가운데 한 것으로 표시된 주(교재 줄은 그 주의 꼭지를 다 마친 주)
      const cycleWeeks = alloc.weeks.filter((x) => x.week >= startWeek.week && x.week <= w.week && x.cells.includes(cell))
      const execution = { weeks: cycleWeeks.length, done: cycleWeeks.filter((x) => doneNow.get(`${x.week}|${cell}`) === true).length }
      checkpoints.push({ cell, dueOn, since, method, execution, result })
    }
  }
  const judged = checkpoints.filter((c) => c.result.outcome === 'filled' || c.result.outcome === 'not_filled')
  const view = outlook({ alloc, remainingCells: gap.order.length, recentProgressRate: lastWeekRate, recentChecks: { filled: judged.filter((c) => c.result.outcome === 'filled').length, resolved: judged.length } })

  // 달라진 것 — 가장 최근 응답지 직전과 지금
  const ordered = [...sheets].sort((a, b) => Date.parse(a.takenAt) - Date.parse(b.takenAt))
  const lastSheet = ordered.at(-1)
  const changes = lastSheet && ordered.length > 1 ? { since: lastSheet.takenAt, cells: cellChanges(cellMap(records, new Date(Date.parse(lastSheet.takenAt) - 1).toISOString()), map) } : { since: null, cells: [] }
  // 채울 칸이 굳은 계획과 달라졌는가 — 알리기만 하고, 계획은 학습자가 고를 때만 다시 만든다. 「그대로 두기」 를 고른 주 · 채울 칸 조합은 다시 묻지 않는다
  // 전망 중간 신호(S52) — 주기 경계마다 그때까지의 응답지 · 점수로 채울 칸을 다시 센다(스위치가 켜졌을 때만)
  const gradeAt = (at: string) => { const s = scores.filter((x) => Date.parse(x.takenAt) <= Date.parse(at)).at(-1); return s ? (s.grade ?? (s.total !== null ? gradeOfScore(s.total) : null)) : null }
  const stall = input.outlookStall ? stallOf({ planAsOf: input.planAsOf, asOf, sheetTimes: sheets.map((r) => r.takenAt), scores: scores.map((s) => ({ takenAt: s.takenAt, grade: s.grade ?? (s.total !== null ? gradeOfScore(s.total) : null) })), targetGrade: target, countAt: (at) => { const m = cellMap(records, at); return gapOf(m, target, gradeAt(at), basis, reachAt(m, at)).order.length } }) : null
  let planChange: GoalReachView['planChange'] = null
  if (frozen && !input.draft) {
    const ahead = aheadOf(frozen), known = new Set(frozen.lines.filter(openIn(frozen, ahead)).map((l) => l.cell))
    const pending = new Set(checkpoints.map((c) => c.cell)), inGap = new Set(gapCells)
    const added = gapCells.filter((c) => !known.has(c) && !pending.has(c)), removed = [...ahead].filter((c) => !inGap.has(c))
    const goalChanged = frozen.goalVersionId !== null && goal.versionId != null && frozen.goalVersionId !== goal.versionId
    const key = `${weekNow}|${goal.versionId ?? ''}|${[...gapCells].sort().join(',')}`
    if ((added.length || removed.length || goalChanged) && !(input.kept ?? []).includes(key)) planChange = { added, removed, goalChanged, key }
  }
  return {
    basis, noLevel: empty.noLevel, planFrozen: frozen !== null, planChange, tracks, hakListening, explain,
    asOf, stage: 'ready', map, current, targetScore: scoreTarget(target, basis), gap,
    // 문항별 설명은 그 칸의 문항에만 붙인다 — 그 문항에서 확인된 사실이고, 학습자 경향(후보)은 만들지 않는다
    guidance: gap.order.map((g) => ({ ...guidanceFor(g.cell, g.status, records, asOf), itemExplanations: exps.filter((e) => e.cell === g.cell) })),
    lines, alloc, progress, outlook: view, replan: replanProposals(alloc, lastWeekRate),
    recommend, checkpoints, checkDue: checkpoints.length > 0, anchors, changes,
    reached: withConfirm(reachedOf(gap.minimumMet, scores), input.reachConfirm ? () => {
      // 가장 최근 응답지 · 점수 기록을 넣기 바로 전 — 그 앞의 모든 기록(연습 기록 포함)으로 같은 판정을 다시 한다
      const times = [...sheets.map((r) => r.takenAt), ...scores.map((x) => x.takenAt)].map((t) => Date.parse(t))
      if (times.length < 2) return false
      const prev = Math.max(...times) - 1, at = new Date(prev).toISOString()
      const prevScores = scores.filter((x) => Date.parse(x.takenAt) <= prev), pl = prevScores.at(-1)
      const pm = cellMap(records, at)
      const pg = gapOf(pm, target, pl ? pl.grade ?? (pl.total !== null ? gradeOfScore(pl.total) : null) : null, basis, reachAt(pm, at))
      const r = reachedOf(pg.minimumMet, prevScores)
      return r.cellsMet && r.scoreMet === true
    } : null),
    ...(stall ? { stall } : {}),
  }
}

/** 2주 점검에서 모으는 중이고 「같은 방법으로 이어 가기」(keep_basic)를 내는 칸(S46) — 「한꺼번에 이어 가기」 의 대상. 화면 · 서버가 같은 규칙을 쓴다 */
export const keepAllOf = (view: Pick<GoalReachView, 'checkpoints'>) => view.checkpoints.filter((c) => c.result.outcome === 'collecting' && c.result.proposals.some((p) => p.kind === 'keep_basic'))
