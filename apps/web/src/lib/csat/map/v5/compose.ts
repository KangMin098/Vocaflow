// apps/web/src/lib/csat/map/v5/compose.ts
//
// 목표 도달 관리(v5) 화면 한 벌 — 기록 → 지도 → 격차 → 안내 → 계획 → 점검 → 전망. 순수 함수(시각 주입 · DB 없음).
// **학습지도는 결과 입력만 받는다(설계서 §0-보).** 문항을 내지 않는다 — 시작 점검 · 2주 점검 · 「이번 주에 풀 기출」 은
// 「풀 회차 추천 + 응답지 입력」 으로 바뀌었다. 칸 상태의 재료는 입력한 응답지(kind exam)뿐이다.

import { cellChanges, cellMap, statusOf, type CellChange, type CellMap, type LearnerRecord } from './cells'
import { examAnchors, outlook, replanProposals, type CheckResult, type Outlook, type Proposal } from './check'
import { gradeOfScore, scoreTarget, type CellId, type Grade } from './definition'
import { gapOf, type Gap } from './gap'
import { guidanceFor, judgeCheckpoint, recommendExams, type ExamInfo, type Guidance, type Recommendation } from './input-only'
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
  /** 입력할 수 있는 회차(정답 · 문항 정보가 있는 것)와 회차마다 칸별 문항 수 · 이미 기록이 있는 회차 */
  exams: ExamInfo[]
  takenExamIds: string[]
  /** 학습자가 표시한 「한 것」 — 계획 줄 × 주차(가장 늦은 표시가 지금 값 · 입력 순서대로) */
  done: { cell: CellId; week: number; done: boolean }[]
  /** 이미 학습자가 고른 점검(칸 × 점검 기준일) — 다시 묻지 않는다 */
  decided: { cell: CellId; dueOn: string }[]
}
export interface CheckpointView { cell: CellId; dueOn: string; since: string; method: MethodId; result: CheckResult & { newItems: [number, number] } }
export interface GoalReachView {
  asOf: string
  /** need_sheet = 점수만 넣은 상태 — 응답지를 넣기 전까지 지도는 비어 있다 */
  stage: 'need_goal' | 'need_record' | 'need_sheet' | 'ready'
  map: CellMap
  current: { grade: Grade | null; score: number | null; takenAt: string | null; source: 'sheet' | 'score_only' | null }
  targetScore: NonNullable<ReturnType<typeof scoreTarget>> | null
  gap: Gap | null
  /** 채울 칸마다의 안내(4단계) — 응답지에서 계산되는 사실만 근거로 든다 */
  guidance: Guidance[]
  lines: PlanLine[]
  alloc: Allocation | null
  /** 이번 주 진행 — 학습자의 「한 것 표시」(체크만으로는 칸 상태가 바뀌지 않는다) */
  progress: { week: number; cells: { cell: CellId; done: boolean }[]; planned: number; done: number; rate: number | null } | null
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
  const empty: Omit<GoalReachView, 'stage'> = { asOf, map, current, targetScore: target ? scoreTarget(target) : null, gap: null, guidance: [], lines: [], alloc: null, progress: null, outlook: null, replan: [], recommend: [], checkpoints: [], checkDue: false, anchors: [], changes: { since: null, cells: [] }, reached: { cellsMet: false, scoreMet: null } }
  if (!goal || !target || !goal.targetDate || goal.weeklyMinutes === null) return { ...empty, stage: 'need_goal' }
  const anchors = examAnchors(asOf, goal.targetDate)
  const sheets = records.filter((r) => r.kind === 'exam' && Date.parse(r.takenAt) <= Date.parse(asOf) && r.items.length > 0)
  if (sheets.length === 0 && scores.length === 0) return { ...empty, anchors, stage: 'need_record' }

  const gap = gapOf(map, target, currentGrade)
  const gapCells = gap.order.map((g) => g.cell)
  const recommend = recommendExams(input.exams, input.takenExamIds, gapCells)
  // 점수만 넣은 학습자 — 지도는 비어 있다. 기출 한 회를 풀고 응답지를 넣으라고 안내하고 회차를 추천한다
  if (sheets.length === 0) return { ...empty, anchors, gap, recommend, stage: 'need_sheet' }

  const lines = planLines(gap.order, input.choices)
  const planAsOf = input.planAsOf ?? asOf
  const alloc = allocate(lines, { targetDate: goal.targetDate, weeklyMinutes: goal.weeklyMinutes, dailyBasics: input.dailyBasics }, planAsOf, target < 9)
  const weekNow = Math.floor((Date.parse(`${day(asOf)}T00:00:00Z`) - Date.parse(`${day(planAsOf)}T00:00:00Z`)) / (7 * DAY)) + 1

  // 진행률 = 학습자의 「한 것 표시」. 같은 칸 · 주차는 가장 늦은 표시가 지금 값
  const doneNow = new Map<string, boolean>()
  for (const d of input.done) doneNow.set(`${d.week}|${d.cell}`, d.done)
  const marksOf = (week: number): Record<string, number> => Object.fromEntries(lines.filter((l) => doneNow.get(`${week}|${l.cell}`) === true).map((l) => [l.cell, l.itemsPerWeek]))
  const slot = alloc.weeks.find((w) => w.week === weekNow)
  const wp = slot && input.planAsOf ? weeklyProgress(lines, alloc, weekNow, marksOf(weekNow)) : null
  const progress = wp && slot ? { week: weekNow, cells: slot.cells.map((cell) => ({ cell, done: doneNow.get(`${weekNow}|${cell}`) === true })), planned: slot.cells.length, done: slot.cells.filter((cell) => doneNow.get(`${weekNow}|${cell}`) === true).length, rate: wp.rate } : null
  // 전망에는 끝난 지난주의 진행률을 쓴다(막 시작한 주의 0% 로 「위험」 이 뜨지 않게)
  const prev = alloc.weeks.find((w) => w.week === weekNow - 1)
  const lastWeekRate = prev && input.planAsOf && prev.cells.length ? prev.cells.filter((cell) => doneNow.get(`${prev.week}|${cell}`) === true).length / prev.cells.length : null

  // 2주 점검 — 주기가 끝난 칸. 판정은 그 칸의 주기가 시작된 뒤에 입력된 응답지의 해당 칸 문항으로만
  const decided = new Set(input.decided.map((d) => `${d.cell}|${d.dueOn}`))
  const checkpoints: CheckpointView[] = []
  if (input.planAsOf) for (const w of alloc.weeks) {
    if (w.week >= weekNow) break
    for (const cell of w.checkDue) {
      const startWeek = alloc.weeks.find((x) => x.cells.includes(cell))!
      const since = `${startWeek.startsOn}T00:00:00.000Z`
      const dueOn = new Date(Date.parse(`${w.startsOn}T00:00:00Z`) + 7 * DAY).toISOString().slice(0, 10)
      if (decided.has(`${cell}|${dueOn}`)) continue
      const method = lines.find((l) => l.cell === cell)?.method ?? 'basic'
      const result = judgeCheckpoint({ cell, since, asOf, records, before: statusOf(cellMap(records, new Date(Date.parse(since) - 1).toISOString()), cell), after: statusOf(map, cell), method, methodHistory: input.methodHistory[cell] ?? [] })
      checkpoints.push({ cell, dueOn, since, method, result })
    }
  }
  const judged = checkpoints.filter((c) => c.result.outcome === 'filled' || c.result.outcome === 'not_filled')
  const view = outlook({ alloc, remainingCells: gap.order.length, recentProgressRate: lastWeekRate, recentChecks: { filled: judged.filter((c) => c.result.outcome === 'filled').length, resolved: judged.length } })

  // 달라진 것 — 가장 최근 응답지 직전과 지금
  const ordered = [...sheets].sort((a, b) => Date.parse(a.takenAt) - Date.parse(b.takenAt))
  const lastSheet = ordered.at(-1)
  const changes = lastSheet && ordered.length > 1 ? { since: lastSheet.takenAt, cells: cellChanges(cellMap(records, new Date(Date.parse(lastSheet.takenAt) - 1).toISOString()), map) } : { since: null, cells: [] }
  return {
    asOf, stage: 'ready', map, current, targetScore: scoreTarget(target), gap,
    guidance: gap.order.map((g) => guidanceFor(g.cell, g.status, records, asOf)),
    lines, alloc, progress, outlook: view, replan: replanProposals(alloc, lastWeekRate),
    recommend, checkpoints, checkDue: checkpoints.length > 0, anchors, changes,
    reached: { cellsMet: gap.minimumMet, scoreMet: current.grade === null ? null : current.grade <= target },
  }
}
