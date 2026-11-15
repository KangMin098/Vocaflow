// apps/web/src/lib/csat/map/v5/compose.ts
//
// 목표 도달 관리(v5) 화면 한 벌 — 기록 → 지도 → 격차 → 계획 → 점검 → 전망. 순수 함수(시각 주입 · DB 없음).
// 서버 로더(load.ts)의 결과와 같은 모양의 입력을 받는다 — 합성 학습자 흐름 확인도 이 함수를 그대로 쓴다.

import { cellChanges, cellMap, statusOf, type CellChange, type CellMap, type LearnerRecord } from './cells'
import { examAnchors, outlook, pickCheckItems, replanProposals, resolveCheck, type CheckResult, type Outlook, type PoolItem, type Proposal } from './check'
import { gradeOfScore, MIN_ITEMS, scoreTarget, type CellId, type Grade } from './definition'
import { gapOf, startCheckCells, type Gap } from './gap'
import { allocate, planLines, weeklyProgress, type Allocation, type MethodId, type PlanChoice, type PlanLine } from './plan'

export interface ComposeInput {
  asOf: string
  goal: { targetGrade: Grade | null; targetDate: string | null; weeklyMinutes: number | null } | null
  records: LearnerRecord[]
  /** 실제 시험 점수(응답지 채점 또는 점수만 넣은 기록) — 「지금 몇 등급」 은 이것으로만 말한다 */
  scores: { takenAt: string; total: number | null; grade: Grade | null; source: 'sheet' | 'score_only' }[]
  choices: PlanChoice[]
  dailyBasics: boolean
  /** 계획을 세운 실제 시점 — 없으면 asOf(아직 저장한 계획이 없다) */
  planAsOf: string | null
  methodHistory: Record<string, MethodId[]>
  pool: PoolItem[]
  solved: string[]
  checks: { id: number; kind: 'start' | 'biweekly'; cell: CellId; method: MethodId | null; dueOn: string; items: string[]; shortOfItems: boolean; createdAt: string; resolved: boolean }[]
}
export interface CheckView {
  id: number
  kind: 'start' | 'biweekly'
  cell: CellId
  dueOn: string
  items: { itemId: string; answered: boolean; correct: boolean | null }[]
  result: CheckResult
}
export interface GoalReachView {
  asOf: string
  /** 화면이 무엇을 먼저 보여 줄지 */
  stage: 'need_goal' | 'need_record' | 'start_check' | 'ready'
  map: CellMap
  current: { grade: Grade | null; score: number | null; takenAt: string | null; source: 'sheet' | 'score_only' | null }
  targetScore: NonNullable<ReturnType<typeof scoreTarget>> | null
  gap: Gap | null
  lines: PlanLine[]
  alloc: Allocation | null
  progress: { week: number; planned: number; done: number; rate: number | null } | null
  /** 이번 주에 풀 기출 — 칸마다 안 푼 문항(점검용으로 남겨 둔 문항은 뺀다). 듣기 칸은 앱에서 풀 문항이 없어 비어 있다 */
  todo: { cell: CellId; planned: number; items: PoolItem[] }[]
  outlook: Outlook | null
  replan: Proposal[]
  checks: CheckView[]
  /** 지금 배치할 수 있는 점검(아직 배치하지 않은 것) — 칸과 고른 문항 */
  dueChecks: { kind: 'start' | 'biweekly'; cell: CellId; items: PoolItem[]; shortOfItems: boolean; dueOn: string }[]
  anchors: { month: string; label: string }[]
  /** 가장 최근 실제 시험 기록 앞뒤로 달라진 칸 */
  changes: { since: string | null; cells: CellChange[] }
  /** 목표 등급의 최소선(딱 맞춘 판)이 다 안정이고 실제 점수도 목표에 닿았는가 */
  reached: { cellsMet: boolean; scoreMet: boolean | null }
}

const day = (iso: string) => iso.slice(0, 10)
const DAY = 86_400_000

export function composeGoalReach(input: ComposeInput): GoalReachView {
  const { asOf, goal, records } = input
  const map = cellMap(records, asOf)
  const scores = input.scores.filter((s) => Date.parse(s.takenAt) <= Date.parse(asOf)).sort((a, b) => Date.parse(a.takenAt) - Date.parse(b.takenAt))
  const last = scores.at(-1) ?? null
  const currentGrade = last ? (last.grade ?? (last.total !== null ? gradeOfScore(last.total) : null)) : null
  const current = { grade: currentGrade, score: last?.total ?? null, takenAt: last?.takenAt ?? null, source: last?.source ?? null }
  const target = goal?.targetGrade ?? null
  const empty: Omit<GoalReachView, 'stage'> = { asOf, map, current, targetScore: target ? scoreTarget(target) : null, gap: null, lines: [], alloc: null, progress: null, todo: [], outlook: null, replan: [], checks: [], dueChecks: [], anchors: [], changes: { since: null, cells: [] }, reached: { cellsMet: false, scoreMet: null } }
  if (!goal || !target || !goal.targetDate || goal.weeklyMinutes === null) return { ...empty, stage: 'need_goal' }
  const anchors = examAnchors(asOf, goal.targetDate)
  const hasSheet = records.some((r) => r.kind !== 'textbook' && Date.parse(r.takenAt) <= Date.parse(asOf) && r.items.length > 0)
  if (!hasSheet && scores.length === 0) return { ...empty, anchors, stage: 'need_record' }

  const gap = gapOf(map, target, currentGrade)
  const lines = planLines(gap.order, input.choices)
  const planAsOf = input.planAsOf ?? asOf
  const alloc = allocate(lines, { targetDate: goal.targetDate, weeklyMinutes: goal.weeklyMinutes, dailyBasics: input.dailyBasics }, planAsOf, target < 9)

  // 점검 — 배치된 것의 진행과 결과
  const answeredAt = new Map<string, { correct: boolean; at: number }>()
  for (const r of records) for (const it of r.items) if (it.itemId && (r.kind === 'check' || r.kind === 'app')) answeredAt.set(it.itemId, { correct: it.correct && it.mark === 'none', at: Date.parse(r.takenAt) })
  const checks: CheckView[] = input.checks.map((c) => {
    const items = c.items.map((itemId) => { const a = answeredAt.get(itemId); const ok = a && a.at >= Date.parse(c.createdAt) && a.at <= Date.parse(asOf); return { itemId, answered: Boolean(ok), correct: ok ? a!.correct : null } })
    const before = statusOf(cellMap(records, c.createdAt), c.cell), after = statusOf(map, c.cell)
    const method = c.method ?? lines.find((l) => l.cell === c.cell)?.method ?? 'basic'
    return { id: c.id, kind: c.kind, cell: c.cell, dueOn: c.dueOn, items, result: resolveCheck({ cell: c.cell, before, after, planned: c.items.length, answered: items.filter((i) => i.answered).length, shortOfItems: c.shortOfItems, method, methodHistory: input.methodHistory[c.cell] ?? [] }) }
  })
  const placed = new Set(input.checks.filter((c) => !c.resolved).map((c) => c.cell))
  const solved = new Set(input.solved)
  const dueChecks: GoalReachView['dueChecks'] = []
  const weekNow = Math.floor((Date.parse(`${day(asOf)}T00:00:00Z`) - Date.parse(`${day(planAsOf)}T00:00:00Z`)) / (7 * DAY)) + 1
  const noSheet = !hasSheet
  if (noSheet) {
    // 점수만 넣은 학습자 — 지도는 비어 있고 첫 주에 시작 점검을 배치한다
    // 앱에서 풀 문항이 있는 칸부터 여섯 칸(듣기는 음원이 없어 뒤로 밀리고, 문항이 없으면 「확인할 새 문항 부족」 으로 한 번만 알린다)
    const cand = startCheckCells(currentGrade, target, 40).filter((cell) => !placed.has(cell)).map((cell) => ({ kind: 'start' as const, cell, ...pickCheckItems(cell, input.pool, solved, MIN_ITEMS), dueOn: day(asOf) }))
    dueChecks.push(...cand.filter((c) => !c.shortOfItems).slice(0, 6), ...cand.filter((c) => c.shortOfItems).slice(0, 2))
  } else {
    for (const w of alloc.weeks) if (w.week <= weekNow) for (const cell of w.checkDue) if (!placed.has(cell) && !input.checks.some((c) => c.cell === cell && c.kind === 'biweekly' && c.dueOn >= w.startsOn)) { const p = pickCheckItems(cell, input.pool, solved); dueChecks.push({ kind: 'biweekly', cell, ...p, dueOn: day(asOf) }) }
  }
  // 주간 진행 — 이번 주에 진행 중인 칸에서 그 주 시작 뒤에 푼 기출 수
  const slot = alloc.weeks.find((w) => w.week === weekNow)
  const solvedThisWeek: Record<string, number> = {}
  if (slot) for (const r of records) if ((r.kind === 'app' || r.kind === 'check') && Date.parse(r.takenAt) >= Date.parse(`${slot.startsOn}T00:00:00Z`) && Date.parse(r.takenAt) <= Date.parse(asOf)) for (const it of r.items) if (it.task && it.level) { const c = `${it.task}-D${it.level}`; solvedThisWeek[c] = (solvedThisWeek[c] ?? 0) + 1 }
  const inApp = (cell: CellId) => !cell.startsWith('L')
  const wp = slot ? weeklyProgress(lines, alloc, weekNow, solvedThisWeek, inApp) : null
  const progress = wp ? { week: weekNow, planned: wp.planned, done: wp.done, rate: wp.rate } : null
  // 전망에는 **끝난 지난주**의 진행률을 쓴다 — 막 시작한 주의 0% 로 「위험」 이 뜨지 않게
  const prevSlot = alloc.weeks.find((w) => w.week === weekNow - 1)
  let lastWeekRate: number | null = null
  if (prevSlot && input.planAsOf) {
    const from = Date.parse(`${prevSlot.startsOn}T00:00:00Z`), to = from + 7 * DAY, done: Record<string, number> = {}
    for (const r of records) if ((r.kind === 'app' || r.kind === 'check') && Date.parse(r.takenAt) >= from && Date.parse(r.takenAt) < to) for (const it of r.items) if (it.task && it.level) { const c = `${it.task}-D${it.level}`; done[c] = (done[c] ?? 0) + 1 }
    lastWeekRate = weeklyProgress(lines, alloc, weekNow - 1, done, inApp).rate
  }
  // 이번 주에 풀 기출 — 점검에 쓸 문항(최근 회차부터 checkItems 개)은 남겨 두고 나머지 안 푼 문항에서
  const todo = (slot?.cells ?? []).map((cell) => {
    const line = lines.find((l) => l.cell === cell)!
    const reserved = new Set(pickCheckItems(cell, input.pool, solved).items.map((i) => i.itemId))
    const fresh = input.pool.filter((p) => p.cell === cell && !solved.has(p.itemId) && !reserved.has(p.itemId)).sort((a, b) => (a.examId < b.examId ? -1 : a.examId > b.examId ? 1 : a.no - b.no))
    return { cell, planned: line.itemsPerWeek, items: fresh.slice(0, Math.max(0, line.itemsPerWeek - (solvedThisWeek[cell] ?? 0))) }
  })
  const resolved = checks.filter((c) => c.kind === 'biweekly' && (c.result.outcome === 'filled' || c.result.outcome === 'not_filled'))
  const view = outlook({ alloc, remainingCells: gap.order.length, recentProgressRate: lastWeekRate, recentChecks: { filled: resolved.filter((c) => c.result.outcome === 'filled').length, resolved: resolved.length } })

  // 달라진 것 — 가장 최근 실제 시험 기록 직전과 지금
  const exams = records.filter((r) => r.kind === 'exam' && Date.parse(r.takenAt) <= Date.parse(asOf)).sort((a, b) => Date.parse(a.takenAt) - Date.parse(b.takenAt))
  const lastExam = exams.at(-1)
  const changes = lastExam && exams.length > 1 ? { since: lastExam.takenAt, cells: cellChanges(cellMap(records, new Date(Date.parse(lastExam.takenAt) - 1).toISOString()), map) } : { since: null, cells: [] }
  const targetTotal = scoreTarget(target)
  return {
    asOf, stage: noSheet ? 'start_check' : 'ready', map, current, targetScore: targetTotal, gap, lines, alloc, progress, todo, outlook: view,
    replan: replanProposals(alloc, lastWeekRate), checks, dueChecks, anchors, changes,
    reached: { cellsMet: gap.minimumMet, scoreMet: current.grade === null ? null : current.grade <= target },
  }
}
