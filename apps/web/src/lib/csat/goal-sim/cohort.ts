// apps/web/src/lib/csat/goal-sim/cohort.ts
//
// 기준 × 등급대 × 연습 가정마다 가상 학습자 묶음을 돌리고 판정 지표를 모은다. 순수 함수(시각 · 씨앗 주입).
//   학습자 i 의 시작 점수 = 등급 구간을 n 등분한 i 번째 칸의 가운데 · 과제 치우침 유형은 돌아가며(가상 학습자 2.1판의 TYPE_OFFSETS · 가정).
//   목표 = 한 등급 위. **합성 · AI 모형이며 실제 학습자가 아니다.**

import type { Grade } from '@/lib/csat/map/v5/definition'
import type { ExamInfo } from '@/lib/csat/map/v5/input-only'

import { runLearner, type FlagCode, type RunResult } from './loop'
import { BANDS, gradeRange, thetaForScore, type BandId, type Criterion, type ModelParams, type Offsets, type SimExam } from './model'
import { ASSUMPTIONS, type AssumptionId } from './practice'
import type { CheckPolicy } from './policy'

export interface Profile { id: string; offsets: Offsets }
export interface LearnerSpec { id: string; profile: string; startScore: number; theta: number; offsets: Offsets }

/** 등급대 학습자 n 명 — 시작 기대 점수가 등급 구간 안에 고르게 놓이도록 θ 를 맞춘다 */
export function cohortOf(grade: Grade, exams: readonly SimExam[], params: ModelParams, profiles: readonly Profile[], n: number): LearnerSpec[] {
  const [lo, hi] = gradeRange(grade)
  return Array.from({ length: n }, (_, i) => {
    const profile = profiles[i % profiles.length]
    const startScore = lo + ((i + 0.5) / n) * (hi - lo)
    return { id: `${grade}-${i}-${profile.id}`, profile: profile.id, startScore: +startScore.toFixed(2), theta: thetaForScore(exams, profile.offsets, startScore, params), offsets: profile.offsets }
  })
}

const mean = (xs: number[]): number | null => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null)
const r3 = (x: number | null) => (x === null ? null : +x.toFixed(3))

export interface CellSummary {
  criterion: string
  band: BandId
  grade: Grade
  targetGrade: Grade
  assumption: AssumptionId
  learners: number
  /** 가리킨 칸 = 실제 약한 칸 적중률(첫 응답지 · 모든 회차 평균 · 마지막) · 앞 3칸 */
  hitFirst: number | null
  hitAll: number | null
  hitLast: number | null
  hitTop3: number | null
  /** 목표 단계의 실제 약한 칸 가운데 지도가 놓친(안정이라 한) 비율 */
  missRate: number | null
  /** 뚜렷이 약한 칸(참 0.65 미만)만으로 본 놓침 비율 */
  missClear: number | null
  /** 첫 응답지에서 가리킨 칸 가운데 지도가 「자료 부족」(3문항 미만)으로 둔 칸의 비율 · 3문항 이상으로 판단한 칸만의 적중률 */
  insufficientFirst: number | null
  hitJudgedFirst: number | null
  /** 가리킨 칸 수 평균(첫 응답지 · 마지막) */
  pointedFirst: number | null
  pointedLast: number | null
  /** 가리킨 칸 가운데 「기준이 아직 불안정한 칸」 비율(모든 회차) */
  unstableShare: number | null
  /** 2주 점검 가운데 「자료 부족(insufficient)」 판정의 비율 · 점검 수 합 */
  checkInsufficient: number | null
  checks: number
  targetCut: number
  startTrue: number | null
  endTrue: number | null
  reachedTrue: number
  reachedObserved: number | null
  closure: number | null
  /** 그 일이 한 번이라도 있었던 학습자 수 */
  flags: Partial<Record<FlagCode, number>>
}

export function summarize(meta: { criterion: string; band: BandId; grade: Grade; targetGrade: Grade; assumption: AssumptionId }, runs: readonly RunResult[]): CellSummary {
  const all = runs.flatMap((r) => r.rounds.map((s) => s.precision).filter((x): x is number => x !== null))
  const firsts = runs.map((r) => r.rounds[0]?.precision).filter((x): x is number => typeof x === 'number')
  const lasts = runs.map((r) => r.rounds.at(-1)?.precision).filter((x): x is number => typeof x === 'number')
  const top3 = runs.flatMap((r) => r.rounds.map((s) => s.precisionTop3).filter((x): x is number => x !== null))
  const miss = runs.flatMap((r) => r.rounds.filter((s) => s.weakInMargin > 0).map((s) => s.missedWeak.length / s.weakInMargin))
  const missC = runs.flatMap((r) => r.rounds.filter((s) => s.clearWeakInMargin > 0).map((s) => s.missedClear.length / s.clearWeakInMargin))
  const firstPointed = runs.map((r) => r.rounds[0]?.pointed ?? []).filter((p) => p.length > 0)
  const judgedFirst = runs.flatMap((r) => (r.rounds[0]?.pointed ?? []).filter((p) => p.state !== 'insufficient' && p.trulyWeak !== null))
  const obs = runs.map((r) => r.reachedObserved).filter((x): x is boolean => x !== null)
  const flags: Partial<Record<FlagCode, number>> = {}
  for (const r of runs) for (const code of new Set(r.flags.map((f) => f.code))) flags[code] = (flags[code] ?? 0) + 1
  return {
    ...meta, learners: runs.length,
    hitFirst: r3(mean(firsts)), hitAll: r3(mean(all)), hitLast: r3(mean(lasts)), hitTop3: r3(mean(top3)), missRate: r3(mean(miss)), missClear: r3(mean(missC)),
    insufficientFirst: r3(mean(firstPointed.map((p) => p.filter((x) => x.state === 'insufficient').length / p.length))),
    hitJudgedFirst: judgedFirst.length ? r3(judgedFirst.filter((p) => p.trulyWeak).length / judgedFirst.length) : null,
    pointedFirst: r3(mean(runs.map((r) => r.rounds[0]?.pointed.length ?? 0))), pointedLast: r3(mean(runs.map((r) => r.rounds.at(-1)?.pointed.length ?? 0))),
    checks: runs.reduce((s, r) => s + Object.values(r.checkOutcomes).reduce((a, b) => a + b, 0), 0),
    checkInsufficient: (() => { const n = runs.reduce((s, r) => s + Object.values(r.checkOutcomes).reduce((a, b) => a + b, 0), 0); return n ? r3(runs.reduce((s, r) => s + (r.checkOutcomes.insufficient ?? 0), 0) / n) : null })(),
    unstableShare: r3(mean(runs.flatMap((r) => r.rounds.filter((s) => s.pointed.length > 0).map((s) => s.pointed.filter((p) => p.unstable).length / s.pointed.length)))),
    targetCut: runs[0]?.targetCut ?? gradeRange(meta.targetGrade)[0],
    startTrue: r3(mean(runs.map((r) => r.startTrueScore))), endTrue: r3(mean(runs.map((r) => r.endTrueScore))),
    reachedTrue: runs.filter((r) => r.reachedTrue).length, reachedObserved: obs.length ? obs.filter(Boolean).length : null,
    closure: r3(mean(runs.map((r) => r.closure).filter((x): x is number => x !== null))), flags,
  }
}

export interface GridInput {
  criterion: Criterion
  exams: readonly SimExam[]
  catalog: readonly ExamInfo[]
  params: ModelParams
  profiles: readonly Profile[]
  perBand: number
  start: string
  cycles: number
  weeklyMinutes: number
  targetDays: number
  seed: string
  /** 2주 점검의 칸 판정 안(S38) — 없으면 지금 그대로 */
  policy?: CheckPolicy
  /** S-6 안(S39 §1-5) */
  gapRule?: 'all' | 'weakOnly'
  /** 도달 최소선 규칙(S66 · 스위치 CSAT_MAP_REACH_RULE 와 같은 값) — 없으면 정본 */
  reachRule?: 'now' | 'few_full' | 'long_window' | 'judgeable' | 'judgeable2' | 'judgeable3'
  /** 거짓 표시 줄이기 2 — CSAT_MAP_REACH_CONFIRM 과 같은 값 */
  reachConfirm?: boolean
  bands?: readonly BandId[]
  assumptions?: readonly AssumptionId[]
}
/** 한 기준의 등급대 × 가정 격자 — 같은 학습자 · 같은 씨앗을 세 가정에 똑같이 쓴다(가정만 다르다) */
export function runGrid(g: GridInput): { summaries: CellSummary[]; runs: { band: BandId; assumption: AssumptionId; learner: LearnerSpec; result: RunResult }[] } {
  const summaries: CellSummary[] = [], runs: { band: BandId; assumption: AssumptionId; learner: LearnerSpec; result: RunResult }[] = []
  for (const band of BANDS.filter((b) => !g.bands || g.bands.includes(b.id))) {
    const learners = cohortOf(band.grade, g.exams, g.params, g.profiles, g.perBand)
    const targetGrade = (band.grade - 1) as Grade
    for (const a of ASSUMPTIONS.filter((x) => !g.assumptions || g.assumptions.includes(x.id))) {
      const results = learners.map((l) => {
        const result = runLearner({
          criterion: g.criterion, exams: g.exams, catalog: g.catalog, params: g.params, ability: { theta: l.theta, offsets: l.offsets }, assumption: a,
          targetGrade, start: g.start, cycles: g.cycles, sheetEveryWeeks: 2, weeklyMinutes: g.weeklyMinutes, targetDays: g.targetDays, seed: `${g.seed}|${g.criterion.id}|${l.id}`, policy: g.policy, gapRule: g.gapRule, ...(g.reachRule && g.reachRule !== 'now' ? { reachRule: g.reachRule } : {}), ...(g.reachConfirm ? { reachConfirm: true } : {}),
        })
        runs.push({ band: band.id, assumption: a.id, learner: l, result })
        return result
      })
      summaries.push(summarize({ criterion: g.criterion.id, band: band.id, grade: band.grade, targetGrade, assumption: a.id }, results))
    }
  }
  return { summaries, runs }
}
