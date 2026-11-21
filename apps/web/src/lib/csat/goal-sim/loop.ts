// apps/web/src/lib/csat/goal-sim/loop.ts
//
// 반복 루프 — 가상 학습자 한 명이 응답지를 내고 → 지도가 채울 칸을 말하고 → 계획을 고르고 → 계획한 칸을 연습하고 →
// 2주 뒤 다음 응답지를 내는 과정을 되풀이한다. 학습지도 계산은 **v5 composeGoalReach 를 그대로 부른다**(고치지 않는다).
// 순수 함수: 시각(start)과 씨앗(seed)을 주입받는다. DB · 파일 · 시계 없음. **합성 · AI 모형이며 실제 학습자가 아니다.**
// 합성 학습자의 선택(가정): 계획을 그대로 따른다(매주 계획한 칸을 다 한다) · 점검 제안은 첫 제안을 고른다 · 채울 칸이 바뀌었다고 하면 계획을 고친다.

import { composeGoalReach, type ComposeInput, type FrozenPlan, type GoalReachView } from '@/lib/csat/map/v5/compose'
import type { LearnerRecord } from '@/lib/csat/map/v5/cells'
import { exactCells, gradeOfScore, marginCells, type CellId, type Grade } from '@/lib/csat/map/v5/definition'
import type { ExamInfo } from '@/lib/csat/map/v5/input-only'
import type { MethodId, PlanChoice } from '@/lib/csat/map/v5/plan'

import { expectedScore, gradeRange, isTrulyWeak, trueCellRates, type Ability, type Boost, type Criterion, type ModelParams, type SimExam } from './model'
import { practiceWeek, type Assumption } from './practice'
import { makeSheet, seeded } from './sheet'
import { judgeByPolicy, newPolicyState, POLICIES, type CheckPolicy, type PolicyOutcome } from './policy'

const DAY = 86_400_000
/** 「뚜렷이 약한」 칸의 문턱 — 안정 문턱(0.75)보다 0.10 아래(문턱 근처의 표집 흔들림과 구분하려는 보고용 값 · 가정) */
export const CLEAR_WEAK = 0.65

export interface RunInput {
  criterion: Criterion
  /** 그 기준의 회차(풀 수 있는 것 전부) — 「참 능력」 도 이 회차들로 잰다 */
  exams: readonly SimExam[]
  catalog: readonly ExamInfo[]
  params: ModelParams
  ability: Ability
  assumption: Assumption
  targetGrade: Grade
  /** 시작 시각(ISO) — 주입 */
  start: string
  /** 첫 응답지 뒤에 낼 응답지 수(= 반복 횟수) */
  cycles: number
  /** 응답지를 내는 간격(주) — null 이면 첫 응답지 뒤로 다시 내지 않는다(「응답지 1장뿐」) */
  sheetEveryWeeks: number | null
  /** 연습을 이어 가는 주 수(기본 cycles × 2) */
  weeks?: number
  weeklyMinutes: number
  /** 목표일 = 시작 + targetDays */
  targetDays: number
  /** 첫 회차(없으면 회차 목록의 맨 앞) */
  firstExamId?: string
  seed: string
  /** 2주 점검의 칸 판정 안(S38 · 없으면 지금 그대로 = 안 0) */
  policy?: CheckPolicy
  /** S39 §1-5 · S-6 안: weakOnly = 「자료 부족」 칸은 연습 줄에서 빼고(확인할 칸) 흔들림 · 비어 있음 칸만 연습한다(합성 학습자의 선택으로 흉내) */
  gapRule?: 'all' | 'weakOnly'
  /** LONG_B 3단계 — 도달 최소선 규칙(스위치 CSAT_MAP_REACH_RULE 와 같은 값 · 없으면 now) */
  reachRule?: 'now' | 'few_full' | 'long_window' | 'judgeable' | 'judgeable2' | 'judgeable3'
  /** 거짓 표시 줄이기 2 — 스위치 CSAT_MAP_REACH_CONFIRM 과 같은 값(reached.confirm) */
  reachConfirm?: boolean
  /** S52 — 전망 중간 신호를 센다(스위치 CSAT_MAP_OUTLOOK_STALL 과 같은 길) */
  outlookStall?: boolean
}

export interface PointedCell { cell: CellId; state: string; n: number; trueP: number | null; trulyWeak: boolean | null; unstable: boolean }
export interface RoundSnap {
  round: number
  day: number
  examId: string | null
  observedScore: number | null
  observedGrade: Grade | null
  /** 참 기대 총점(그 기준 회차 평균 · 100점 환산) */
  trueScore: number
  stage: GoalReachView['stage']
  pointed: PointedCell[]
  /** S52 — 그 회차 화면에 「채울 칸이 두 주기째 줄지 않음」 이 섰는가(outlookStall 일 때만 의미) */
  stall: boolean
  /** 가리킨 칸 가운데 실제로 약한 칸의 비율(판정할 수 있는 칸만) · 앞 3칸 */
  precision: number | null
  precisionTop3: number | null
  /** 목표 단계의 여유 판 칸 가운데 실제로 약한데 지도가 안정이라 한 칸 */
  missedWeak: CellId[]
  /** 목표 단계의 여유 판 칸 가운데 실제로 약한 칸 수 */
  weakInMargin: number
  /** 같은 것을 「뚜렷이 약한」(참 정답 확률 0.65 미만) 칸으로만 — 문턱 근처 칸의 흔들림을 뺀 값 */
  missedClear: CellId[]
  clearWeakInMargin: number
  guidanceLacking: number
  recommend: string[]
  coverage: number | null
  weeksAvailable: number | null
  outlook: string | null
  outlookReasons: string[]
  outlookLevers: string[]
  /** 배분이 모자랄 때 화면이 내놓는 선택지(그대로) */
  allocOptions: { needWeeklyMinutes: number | null; needWeeks: number | null } | null
  /** 지도의 도달 표시 — 목표 등급 최소선 칸이 모두 안정인가 · 실제 점수가 목표 이상인가 */
  reached: GoalReachView['reached']
  /** judgeable3 가 도달 최소선에서 뺀 칸(gap.reachSkipped 그대로 · 다른 규칙이면 빈 목록) */
  reachSkipped: string[]
  /** 거짓 표시 줄이기 2 — 목표 등급 최소선(딱 맞춘 판) 칸의 그 회차 상태 · 문항 수(뺀 칸 포함 · 견주기용 기록) */
  reachCells: { cell: string; state: string; n: number }[]
  planChange: boolean
  checkpoints: string[]
}
export interface Flag { code: FlagCode; round: number; detail: string }
export type FlagCode =
  | 'stage_not_ready' | 'silent_not_reached' | 'empty_table' | 'all_guidance_lacking' | 'no_recommendation' | 'recommend_off_criterion'
  | 'no_exam_left' | 'checkpoint_insufficient' | 'unplaced' | 'outlook_on_track_far' | 'missed_weak' | 'pointed_strong'
export interface RunResult {
  targetGrade: Grade
  targetCut: number
  startTrueScore: number
  endTrueScore: number
  reachedTrue: boolean
  /** 마지막 응답지의 등급이 목표 이상인가(지도가 「지금 등급」 으로 말하는 값) */
  reachedObserved: boolean | null
  /** (끝 − 시작) / (목표 점수 − 시작) — 시작이 이미 목표 이상이면 null */
  closure: number | null
  rounds: RoundSnap[]
  flags: Flag[]
  practicedCells: Record<string, number>
  rebuilt: number
  /** 2주 점검 판정의 수(filled · not_filled · insufficient …) */
  checkOutcomes: Record<string, number>
  /** 점검마다 — 몇 주차 · 칸 · 안이 낸 판정 · 그때 참으로 약한가(오판을 센다 · S38) */
  checkLog: { week: number; cell: CellId; outcome: PolicyOutcome; trulyWeak: boolean | null }[]
  /** 점검 제안으로 방법을 바꾼 횟수(계획 흔들림 · 다시 만들기 rebuilt 와 따로) */
  methodChanges: number
  /** 연습한 칸 × 주 가운데 그때 참으로 약한 칸(S-6 을 잴 때) */
  practiceWeak: { weak: number; total: number }
}

export function runLearner(input: RunInput): RunResult {
  const { criterion, params, ability, assumption } = input
  const at = (d: number, h = 0) => new Date(Date.parse(input.start) + d * DAY + h * 3_600_000).toISOString()
  const rand = seeded(input.seed)
  let byCell: Record<string, number> = {}
  const boost = (): Boost => ({ byCell, transfer: assumption.transfer })
  const targetCut = gradeRange(input.targetGrade)[0]
  const goal = { targetGrade: input.targetGrade, targetDate: at(input.targetDays).slice(0, 10), weeklyMinutes: input.weeklyMinutes }
  const records: LearnerRecord[] = []
  const scores: ComposeInput['scores'] = []
  const taken: string[] = []
  let choices: PlanChoice[] = [], planAsOf: string | null = null, frozen: FrozenPlan | null = null, rebuilt = 0
  const methodHistory: Record<string, MethodId[]> = {}
  const done: ComposeInput['done'] = [], decided: ComposeInput['decided'] = []
  const flags: Flag[] = []
  const checkOutcomes: Record<string, number> = {}
  const policy = input.policy ?? POLICIES[0], pst = newPolicyState()
  const checkLog: RunResult['checkLog'] = []
  let methodChanges = 0
  const practiceWeak = { weak: 0, total: 0 }
  /** S-6 weakOnly — 지금 채울 칸 가운데 「자료 부족」 칸을 계획에서 뺀다(빼도 목록에는 남는다) */
  const weakOnly = (vv: GoalReachView) => {
    if (input.gapRule !== 'weakOnly' || !vv.gap) return
    const unjudged = new Set(vv.gap.order.filter((g) => g.status.state === 'insufficient').map((g) => g.cell))
    choices = [...choices.filter((c) => !unjudged.has(c.cell)), ...[...unjudged].map((cell) => ({ ...(choices.find((c) => c.cell === cell) ?? { cell }), included: false }))]
  }
  const flag = (code: FlagCode, round: number, detail: string) => flags.push({ code, round, detail })
  const view = (day: number, draft?: ComposeInput['draft']): GoalReachView => composeGoalReach({
    basis: criterion.basis, frozen, draft, asOf: at(day, 12), goal, records, scores, choices, dailyBasics: false, planAsOf, methodHistory,
    exams: [...input.catalog], takenExamIds: taken, done, decided, reachRule: input.reachRule, ...(input.reachConfirm ? { reachConfirm: true } : {}), outlookStall: input.outlookStall,
  })
  const save = (day: number, draft?: ComposeInput['draft']) => { const x = view(day, draft); if (x.alloc) frozen = { savedAt: at(day, 12), goalVersionId: null, lines: x.lines, alloc: x.alloc } }
  const sit = (exam: SimExam, day: number) => {
    const s = makeSheet(exam, criterion, ability, boost(), params, rand, at(day), at(day, 10))
    records.push(s.record); scores.push({ takenAt: s.record.takenAt, total: s.total, grade: null, source: 'sheet', examId: exam.id }); taken.push(exam.id)
    return s.total
  }
  const pickExam = (v: GoalReachView, round: number): SimExam | null => {
    const rec = v.recommend.find((r) => criterion.ofExam(r.examId))
    if (v.recommend.length && !criterion.ofExam(v.recommend[0].examId)) flag('recommend_off_criterion', round, `첫 추천 ${v.recommend[0].examId} 가 ${criterion.label} 회차가 아님`)
    const byRec = rec && input.exams.find((e) => e.id === rec.examId)
    if (byRec) return byRec
    const next = input.exams.find((e) => !taken.includes(e.id))
    if (!next) { flag('no_exam_left', round, '풀 회차가 남지 않음'); return null }
    return next
  }

  const rounds: RoundSnap[] = []
  const snap = (round: number, day: number, examId: string | null, observed: number | null, v: GoalReachView) => {
    const rates = trueCellRates(input.exams, ability, boost(), params)
    const pointed: PointedCell[] = (v.gap?.order ?? []).map((g) => ({ cell: g.cell, state: g.status.state, n: g.status.n, trueP: rates[g.cell] ? +rates[g.cell].p.toFixed(3) : null, trulyWeak: isTrulyWeak(rates, g.cell), unstable: g.unstable }))
    const judged = pointed.filter((p) => p.trulyWeak !== null), top = judged.slice(0, 3)
    const stepGrades = v.gap?.steps.map((s) => s.grade) ?? []
    const margin = [...new Set(stepGrades.flatMap((g) => marginCells(g, criterion.basis)))]
    const pointedSet = new Set(pointed.map((p) => p.cell))
    const weakInMargin = margin.filter((c) => isTrulyWeak(rates, c) === true)
    const missedWeak = weakInMargin.filter((c) => !pointedSet.has(c))
    const clearWeak = margin.filter((c) => rates[c] !== undefined && rates[c].p < CLEAR_WEAK)
    const missedClear = clearWeak.filter((c) => !pointedSet.has(c))
    const trueScore = expectedScore(input.exams, ability, boost(), params)
    const s: RoundSnap = {
      round, day, examId, observedScore: observed, observedGrade: v.current.grade, trueScore: +trueScore.toFixed(2), stage: v.stage, pointed, stall: !!v.stall,
      precision: judged.length ? judged.filter((p) => p.trulyWeak).length / judged.length : null,
      precisionTop3: top.length ? top.filter((p) => p.trulyWeak).length / top.length : null,
      missedWeak, weakInMargin: weakInMargin.length,
      guidanceLacking: v.guidance.filter((g) => g.lacking).length, recommend: v.recommend.map((r) => r.examId),
      coverage: v.alloc ? +v.alloc.coverage.toFixed(2) : null, weeksAvailable: v.alloc?.weeksAvailable ?? null, outlook: v.outlook?.level ?? null,
      outlookReasons: v.outlook?.reasons ?? [], outlookLevers: v.outlook?.levers ?? [],
      allocOptions: v.alloc ? { needWeeklyMinutes: v.alloc.options.needWeeklyMinutes, needWeeks: v.alloc.options.needWeeks } : null,
      missedClear, clearWeakInMargin: clearWeak.length, reached: v.reached, reachSkipped: v.gap?.reachSkipped ?? [], reachCells: exactCells(input.targetGrade, criterion.basis).map((c) => { const st = v.map.cells[c]; return { cell: c, state: st?.state ?? 'insufficient', n: st?.n ?? 0 } }), planChange: v.planChange !== null,
      checkpoints: v.checkpoints.map((c) => `${c.cell}:${c.result.outcome}`),
    }
    rounds.push(s)
    // 지도가 틀린 말을 하거나 할 말이 없어지는 곳
    if (v.stage !== 'ready') flag('stage_not_ready', round, `단계 ${v.stage}`)
    if (marginCells(input.targetGrade, criterion.basis).length === 0) flag('empty_table', round, `${criterion.label} ${input.targetGrade}등급 필요 수준표가 비어 있음`)
    if (v.stage === 'ready' && pointed.length === 0 && trueScore < targetCut) flag('silent_not_reached', round, `채울 칸 0 · 참 기대 ${trueScore.toFixed(1)}점 < 목표 ${targetCut}점`)
    if (pointed.length > 0 && s.guidanceLacking === pointed.length) flag('all_guidance_lacking', round, `채울 칸 ${pointed.length} 모두 근거 없음`)
    if (v.stage === 'ready' && v.recommend.length === 0) flag('no_recommendation', round, '추천 회차 없음')
    if (v.alloc && v.alloc.coverage < 1) flag('unplaced', round, `배분 ${Math.round(v.alloc.coverage * 100)}% · 주 ${v.alloc.weeksAvailable}`)
    if (missedWeak.length) flag('missed_weak', round, `실제로 약한데 안정으로 본 칸 ${missedWeak.join(',')}`)
    const strong = pointed.filter((p) => p.trulyWeak === false)
    if (strong.length) flag('pointed_strong', round, `실제로는 약하지 않은 칸을 가리킴 ${strong.map((p) => `${p.cell}(${p.state} ${p.n}문항 · 참 ${p.trueP})`).join(',')}`)
  }

  const startTrue = expectedScore(input.exams, ability, boost(), params)
  const first = (input.firstExamId && input.exams.find((e) => e.id === input.firstExamId)) || input.exams[0]
  const s0 = sit(first, 0)
  planAsOf = at(0, 12)
  weakOnly(view(0))
  save(0)
  let v = view(0)
  snap(0, 0, first.id, s0, v)

  const weeks = input.weeks ?? input.cycles * 2
  let round = 0
  for (let week = 1; week <= weeks; week++) {
    v = view((week - 1) * 7 + 1)
    const cells = (v.progress?.cells ?? []).map((c) => c.cell)
    for (const c of cells) done.push({ cell: c, week, done: true })
    if (cells.length) { const rw = trueCellRates(input.exams, ability, boost(), params); for (const c of cells) { practiceWeak.total++; if (isTrulyWeak(rw, c) === true) practiceWeak.weak++ } }
    byCell = practiceWeek(byCell, cells, assumption)
    const sheetWeek = input.sheetEveryWeeks !== null && week % input.sheetEveryWeeks === 0 && round < input.cycles
    let examId: string | null = null, observed: number | null = null
    if (sheetWeek) {
      round++
      const ex = pickExam(view(week * 7 - 2), round)
      if (ex) { observed = sit(ex, week * 7 - 1); examId = ex.id }
    }
    v = view(week * 7)
    // 참 정답 확률은 이 주에 한 번만 잰다(오판을 셀 때 쓴다)
    const ratesNow = v.checkpoints.length ? trueCellRates(input.exams, ability, boost(), params) : {}
    for (const c of v.checkpoints) {
      // 제품이 낸 점검을 안대로 다시 판정한다(안 0 은 제품 판정 그대로)
      const pj = judgeByPolicy(policy, pst, { cell: c.cell, since: c.since, asOf: at(week * 7, 12), records, method: c.method, methodHistory: methodHistory[c.cell] ?? [], product: c.result })
      checkOutcomes[pj.outcome] = (checkOutcomes[pj.outcome] ?? 0) + 1
      checkLog.push({ week, cell: c.cell, outcome: pj.outcome, trulyWeak: isTrulyWeak(ratesNow, c.cell) })
      // 판정 없이 지난 점검 — 1.12 까지의 「자료 부족」 · 1.13 의 「모으는 중」
      if (pj.outcome === 'insufficient' || pj.outcome === 'collecting') flag('checkpoint_insufficient', round, `${week}주 ${c.cell}: ${c.result.message}`)
      decided.push({ cell: c.cell, dueOn: c.dueOn, outcome: c.result.outcome, at: at(week * 7, 12) })
      const pick = pj.proposals[0]
      if (!pick) continue
      methodHistory[c.cell] = [...(methodHistory[c.cell] ?? []), c.method]
      if (pick.kind !== 'keep_basic' && pick.method) { choices = [...choices.filter((x) => x.cell !== c.cell), { cell: c.cell, method: pick.method }]; methodChanges++ }
      save(week * 7, { mode: 'edit', again: [c.cell] })
    }
    if (view(week * 7).planChange) { weakOnly(view(week * 7)); save(week * 7, { mode: 'rebuild' }); rebuilt++ }
    if (sheetWeek) snap(round, week * 7, examId, observed, view(week * 7))
  }
  // 응답지를 다시 내지 않은 경우에도 끝 시점의 지도를 한 번 남긴다
  if (input.sheetEveryWeeks === null) snap(round + 1, weeks * 7, null, null, view(weeks * 7))

  const endTrue = expectedScore(input.exams, ability, boost(), params)
  const last = rounds.at(-1)!
  const reachedTrue = endTrue >= targetCut
  if (last.outlook === 'on_track' && !reachedTrue && last.pointed.length > 0) flag('outlook_on_track_far', last.round, `전망 순조 · 참 기대 ${endTrue.toFixed(1)}점 < 목표 ${targetCut}점`)
  return {
    targetGrade: input.targetGrade, targetCut, startTrueScore: +startTrue.toFixed(2), endTrueScore: +endTrue.toFixed(2), reachedTrue,
    reachedObserved: last.observedGrade === null ? null : last.observedGrade <= input.targetGrade,
    closure: startTrue >= targetCut ? null : +((endTrue - startTrue) / (targetCut - startTrue)).toFixed(3),
    rounds, flags, practicedCells: byCell, rebuilt, checkOutcomes, checkLog, methodChanges, practiceWeak,
  }
}

/** 참 기대 점수의 등급(지도가 쓰는 100점 절대 등급) */
export const trueGrade = (score: number): Grade => gradeOfScore(score)
