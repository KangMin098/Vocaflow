// apps/web/src/lib/csat/goal-sim/edges.ts
//
// 지도가 틀린 말을 하거나 할 말이 없어지는 곳 — 정해 둔 경계 상황마다 같은 가상 학습자로 v5 를 돌려 화면이 하는 말을 모은다.
// 판정(problem)은 규칙으로 붙이고, 사람이 읽을 해석은 보고서에 적는다. 순수 함수(시각 · 씨앗 주입). **합성 · AI 모형.**

import { composeGoalReach } from '@/lib/csat/map/v5/compose'
import { marginCells, type Grade } from '@/lib/csat/map/v5/definition'
import type { ExamInfo } from '@/lib/csat/map/v5/input-only'

import { runLearner, type Flag, type RoundSnap } from './loop'
import { thetaForScore, type Ability, type Criterion, type ModelParams, type SimExam } from './model'
import { assumptionOf } from './practice'

export type EdgeId = 'one_sheet' | 'target_below' | 'target_equal' | 'short_period' | 'past_due' | 'table_empty' | 'score_only'
export const EDGE_LABEL: Record<EdgeId, string> = {
  one_sheet: '응답지 1장뿐(첫 응답지 뒤로 다시 안 냄 · 6주)',
  target_below: '목표가 지금보다 낮음(지금 등급 + 1)',
  target_equal: '목표가 지금과 같음',
  short_period: '기간 2주 미만(목표일 10일 뒤)',
  past_due: '목표일이 오늘',
  table_empty: '필요 수준표가 없는 등급(기대 25점 학습자 → 목표 7등급)',
  score_only: '점수만 넣음(응답지 없음)',
}
export interface EdgeOutcome {
  id: EdgeId
  label: string
  currentGrade: Grade | null
  targetGrade: Grade
  last: Pick<RoundSnap, 'stage' | 'pointed' | 'coverage' | 'weeksAvailable' | 'outlook' | 'outlookReasons' | 'outlookLevers' | 'allocOptions' | 'reached' | 'recommend' | 'checkpoints' | 'observedGrade' | 'trueScore' | 'guidanceLacking'> | null
  flags: Flag[]
  /** 규칙으로 잡은 문제(없으면 빈 배열) */
  problems: string[]
}

/** ability = 등급대 「중」 의 대표 학습자. 지금 등급은 그 학습자의 첫 응답지 점수에서 읽는다(지도가 쓰는 값 그대로) */
export interface EdgeInput { criterion: Criterion; exams: readonly SimExam[]; catalog: readonly ExamInfo[]; params: ModelParams; ability: Ability; start: string; seed: string }

export function runEdges(e: EdgeInput): EdgeOutcome[] {
  const a = assumptionOf('middle')
  const base = { criterion: e.criterion, exams: e.exams, catalog: e.catalog, params: e.params, assumption: a, start: e.start, weeklyMinutes: 300, seed: `${e.seed}|edge|${e.criterion.id}` }
  const out: EdgeOutcome[] = []
  // 지금 등급 — 첫 응답지 한 장만 내고 읽는다(아래 상황들도 같은 씨앗이라 같은 첫 응답지를 낸다)
  const probe = runLearner({ ...base, ability: e.ability, targetGrade: 1, cycles: 0, sheetEveryWeeks: null, weeks: 0, targetDays: 84 })
  const current: Grade = probe.rounds[0].observedGrade ?? 9
  const push = (id: EdgeId, targetGrade: Grade, r: ReturnType<typeof runLearner>, currentGrade: Grade | null = current) => {
    const l = r.rounds.at(-1) ?? null
    const problems: string[] = []
    if (l) {
      if (id === 'one_sheet' && l.outlook === 'on_track' && l.pointed.length > 0) problems.push('새 응답지가 없어 점검이 모두 「자료 부족」 인데 전망은 「순조」')
      if (id === 'one_sheet' && l.checkpoints.length === 0 && r.flags.every((f) => f.code !== 'checkpoint_insufficient')) problems.push('응답지가 없는데 점검이 한 번도 열리지 않음')
      if (id === 'target_below' && l.pointed.length > 0) problems.push(`목표가 지금보다 낮은데 채울 칸 ${l.pointed.length}개를 말함`)
      if (id === 'target_below' && l.pointed.length === 0 && l.reached.scoreMet === true && l.outlookReasons.every((x) => !x.includes('목표'))) problems.push('목표가 지금보다 낮다는 말을 하지 않음(「채울 칸 없음」 만)')
      if (id === 'short_period' && l.weeksAvailable !== null && l.weeksAvailable < 2 && l.coverage !== null && l.coverage < 1) {
        problems.push(`남은 주 ${l.weeksAvailable} — 한 칸 주기(2주)가 들어가지 않아 배분 ${Math.round(l.coverage * 100)}%`)
        if (l.outlookLevers.includes('주간 시간 늘리기') || (l.allocOptions?.needWeeklyMinutes ?? null) !== null) problems.push(`주간 시간을 늘려도 2주 주기는 1주에 들어가지 않는데 「주간 시간 늘리기」(필요 ${l.allocOptions?.needWeeklyMinutes ?? '-'}분)를 내놓음`)
      }
      if (id === 'past_due' && l.stage === 'ready' && l.outlook !== 'risk') problems.push('목표일이 지났는데 전망이 위험이 아님')
      if (id === 'table_empty' && l.pointed.length === 0 && l.trueScore < r.targetCut) problems.push(`필요 수준표가 비어 채울 칸 0 — 참 기대 ${l.trueScore.toFixed(1)}점 < 목표 ${r.targetCut}점인데 할 말이 없음`)
      if (l.stage === 'ready' && l.pointed.length > 0 && l.guidanceLacking === l.pointed.length) problems.push(`채울 칸 ${l.pointed.length}개 모두 안내 근거 없음(「판단할 자료 부족」)`)
    }
    out.push({ id, label: EDGE_LABEL[id], currentGrade, targetGrade, last: l && { stage: l.stage, pointed: l.pointed, coverage: l.coverage, weeksAvailable: l.weeksAvailable, outlook: l.outlook, outlookReasons: l.outlookReasons, outlookLevers: l.outlookLevers, allocOptions: l.allocOptions, reached: l.reached, recommend: l.recommend, checkpoints: l.checkpoints, observedGrade: l.observedGrade, trueScore: l.trueScore, guidanceLacking: l.guidanceLacking }, flags: r.flags, problems })
  }
  const up = Math.max(1, current - 1) as Grade
  push('one_sheet', up, runLearner({ ...base, ability: e.ability, targetGrade: up, cycles: 0, sheetEveryWeeks: null, weeks: 6, targetDays: 84 }))
  const below = Math.min(9, current + 1) as Grade
  push('target_below', below, runLearner({ ...base, ability: e.ability, targetGrade: below, cycles: 2, sheetEveryWeeks: 2, targetDays: 84 }))
  push('target_equal', current, runLearner({ ...base, ability: e.ability, targetGrade: current, cycles: 2, sheetEveryWeeks: 2, targetDays: 84 }))
  push('short_period', up, runLearner({ ...base, ability: e.ability, targetGrade: up, cycles: 0, sheetEveryWeeks: null, weeks: 1, targetDays: 10 }))
  push('past_due', up, runLearner({ ...base, ability: e.ability, targetGrade: up, cycles: 0, sheetEveryWeeks: null, weeks: 0, targetDays: 0 }))
  const low: Ability = { theta: thetaForScore(e.exams, {}, 25, e.params), offsets: {} }
  const lowRun = runLearner({ ...base, ability: low, targetGrade: 7, cycles: 2, sheetEveryWeeks: 2, targetDays: 84 })
  push('table_empty', 7, lowRun, lowRun.rounds[0].observedGrade)
  // 점수만 넣은 학습자 — 응답지 없이 점수 하나
  const asOf = new Date(Date.parse(e.start) + 12 * 3_600_000).toISOString()
  const v = composeGoalReach({ basis: e.criterion.basis, asOf, goal: { targetGrade: up, targetDate: new Date(Date.parse(e.start) + 84 * 86_400_000).toISOString().slice(0, 10), weeklyMinutes: 300 }, records: [], scores: [{ takenAt: e.start, total: 65, grade: null, source: 'score_only' }], choices: [], dailyBasics: false, planAsOf: null, methodHistory: {}, exams: [...e.catalog], takenExamIds: [], done: [], decided: [] })
  const sp: string[] = []
  if (v.stage !== 'need_sheet') sp.push(`단계 ${v.stage}(need_sheet 가 아님)`)
  if (v.recommend.length === 0) sp.push('응답지를 넣으라면서 추천 회차가 없음')
  if (marginCells(up, e.criterion.basis).length === 0) sp.push('목표 등급 필요 수준표가 비어 있음')
  out.push({ id: 'score_only', label: EDGE_LABEL.score_only, currentGrade: v.current.grade, targetGrade: up, last: null, flags: [], problems: sp })
  return out
}
