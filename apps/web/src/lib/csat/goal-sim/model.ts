// apps/web/src/lib/csat/goal-sim/model.ts
//
// 목표 도달 가상 학습자(B-1) — 기준 · 등급대 · 능력 모형 · 학습자 수준표. 순수 함수(DB · 파일 · 시계 없음).
// **합성 · AI 모형이며 실제 학습자가 아니다.** 문항 난도(b)는 실제 응답 통계(선지 선택률)에서 온 값을 인자로 받는다 —
// 그 값 자체는 저장소에 두지 않는다(서버 전용 수치). 실행 도구(apps/web/scripts/csat-goal-sim/run.mts)가 재료 파일에서 읽어 넘긴다.
//   정답 확률  P = c + (1 − c) / (1 + exp(−a(θ + 과제 치우침 + 연습 효과 − b)))   — 가상 학습자 2.1판(scripts/csat/virtual/model.mjs)과 같은 식
//   등급대의 θ = 그 기준 회차들에서 기대 총점(100점 환산)이 등급 구간 안의 목표 점수가 되는 값(이분법)

import { cellId, parseCell, STABLE_RATE, type Basis, type CellId, type Grade, type Level, type TaskId } from '@/lib/csat/map/v5/definition'
import type { Track } from '@/lib/csat/map/v5/cells'

/** 시뮬레이션 문항 — task 'L0' = 고1 · 고2 학력평가 듣기(과제 구분 없는 한 덩어리 · level 은 그 회차 통계 대역) */
export interface SimItem {
  itemId: string
  examId: string
  no: number
  section: 'reading' | 'listening'
  task: TaskId | null
  level: Level | null
  points: number
  /** 변별도 · 난도(문항반응 모형) */
  a: number
  b: number
}
export interface SimExam { id: string; label: string; items: SimItem[] }

/** 기준 4 — 지도의 기준(basis)과 응답지가 들어가는 기준 키(track). 고3 학력평가와 수능 · 모의평가는 같은 「고3 · 수능」 지도에 들어간다 */
export type CriterionId = 'g1' | 'g2' | 'g3' | 'suneung'
export interface Criterion { id: CriterionId; label: string; basis: Basis; track: Track; ofExam: (examId: string) => boolean }
export const CRITERIA: readonly Criterion[] = [
  { id: 'g1', label: '고1 학력평가', basis: 'g1', track: 'g1', ofExam: (id) => /^H\d{4}G1$/.test(id) },
  { id: 'g2', label: '고2 학력평가', basis: 'g2', track: 'g2', ofExam: (id) => /^H\d{4}G2$/.test(id) },
  { id: 'g3', label: '고3 학력평가', basis: 'kice3', track: 'kice3', ofExam: (id) => /^H\d{4}G3$/.test(id) },
  { id: 'suneung', label: '수능 · 모의평가', basis: 'kice3', track: 'kice3', ofExam: (id) => /^(M\d{4}|\d{4})$/.test(id) },
]
export const criterionOf = (id: CriterionId): Criterion => CRITERIA.find((c) => c.id === id)!

/** 등급대 5 — 각 등급대는 등급 하나로 대표한다(목표 = 한 등급 위) */
export type BandId = 'top' | 'upper' | 'mid' | 'lower' | 'bottom'
export interface Band { id: BandId; label: string; grade: Grade }
export const BANDS: readonly Band[] = [
  { id: 'top', label: '상', grade: 2 },
  { id: 'upper', label: '중상', grade: 3 },
  { id: 'mid', label: '중', grade: 4 },
  { id: 'lower', label: '중하', grade: 5 },
  { id: 'bottom', label: '하', grade: 6 },
]

/** 100점 절대 등급의 점수 구간 [아래 끝, 위 끝) — 1등급 위 끝은 100 */
export function gradeRange(g: Grade): [number, number] {
  const cuts = [100, 90, 80, 70, 60, 50, 40, 30, 20, 0]
  return [cuts[g], g === 1 ? 100 : cuts[g - 1]]
}

/** 모형 매개변수 — c = 찍기 바닥(보정값을 실행 도구가 넘긴다) */
export interface ModelParams { c: number }
/** 과제 치우침(θ 에 더한다 · 가정) — `_other` = 적히지 않은 과제 */
export type Offsets = Readonly<Record<string, number>>
export interface Ability { theta: number; offsets: Offsets }
/** 연습 효과 — 칸마다 쌓인 θ 증가분(가정에서 온다) · transfer = 같은 과제의 다른 단계 칸으로 번지는 비율 */
export interface Boost { byCell: Readonly<Record<string, number>>; transfer: number }
export const NO_BOOST: Boost = { byCell: {}, transfer: 0 }

export const pCorrect = (theta: number, b: number, a: number, c: number): number => c + (1 - c) / (1 + Math.exp(-a * (theta - b)))
export const offsetOf = (offsets: Offsets, task: TaskId | null): number => (task === null ? 0 : task in offsets ? offsets[task] : offsets._other ?? 0)

/** 한 칸에 실린 연습 효과 — 그 칸 + (같은 과제 다른 단계 칸 합 × transfer) */
export function boostOf(boost: Boost, task: TaskId | null, level: Level | null): number {
  if (task === null || level === null) return 0
  const own = cellId(task, level)
  let s = boost.byCell[own] ?? 0
  if (boost.transfer > 0) for (const [c, v] of Object.entries(boost.byCell)) { if (c !== own && parseCell(c)?.task === task) s += boost.transfer * v }
  return s
}

/** 이 학습자가 이 문항을 맞힐 참 확률 */
export const itemP = (item: SimItem, ab: Ability, boost: Boost, params: ModelParams): number =>
  pCorrect(ab.theta + offsetOf(ab.offsets, item.task) + boostOf(boost, item.task, item.level), item.b, item.a, params.c)

/** 기대 총점(100점 환산) — 회차들의 평균 */
export function expectedScore(exams: readonly SimExam[], ab: Ability, boost: Boost, params: ModelParams): number {
  if (exams.length === 0) return 0
  let sum = 0
  for (const ex of exams) {
    const max = ex.items.reduce((s, it) => s + it.points, 0)
    if (max === 0) continue
    sum += (ex.items.reduce((s, it) => s + it.points * itemP(it, ab, boost, params), 0) / max) * 100
  }
  return sum / exams.length
}

/** 기대 총점이 score 가 되는 θ(이분법 · 단조 증가) — 치우침은 그대로 둔 채 θ 만 맞춘다 */
export function thetaForScore(exams: readonly SimExam[], offsets: Offsets, score: number, params: ModelParams): number {
  let lo = -6, hi = 6
  for (let i = 0; i < 50; i++) {
    const mid = (lo + hi) / 2
    if (expectedScore(exams, { theta: mid, offsets }, NO_BOOST, params) < score) lo = mid; else hi = mid
  }
  return (lo + hi) / 2
}

/** 칸마다 참 정답 확률(그 기준 회차들의 그 칸 문항 평균) — 문항이 없는 칸은 없다 */
export function trueCellRates(exams: readonly SimExam[], ab: Ability, boost: Boost, params: ModelParams): Record<string, { p: number; n: number }> {
  const acc: Record<string, { s: number; n: number }> = {}
  for (const ex of exams) for (const it of ex.items) {
    if (it.task === null || it.level === null) continue
    const c = cellId(it.task, it.level)
    const a = (acc[c] ??= { s: 0, n: 0 })
    a.s += itemP(it, ab, boost, params); a.n++
  }
  return Object.fromEntries(Object.entries(acc).map(([c, a]) => [c, { p: a.s / a.n, n: a.n }]))
}
/** 실제로 약한 칸 — 참 정답 확률이 안정 문턱(0.75) 아래 */
export const isTrulyWeak = (rates: Record<string, { p: number }>, cell: CellId): boolean | null => (rates[cell] ? rates[cell].p < STABLE_RATE : null)

/** 근거의 출처 표시 — 관측(실제 통계에서 바로) · 보정(실제 등급 비율에 맞춘 값) · 가정 */
export type SourceTag = '관측' | '보정' | '가정'
export interface LevelRow {
  criterion: CriterionId
  band: BandId
  grade: Grade
  /** 등급대 대표 점수(등급 구간 가운데)와 그때의 θ */
  score: number
  theta: number
  cells: Record<string, { p: number; n: number }>
  sources: { itemDifficulty: SourceTag; ability: SourceTag; taskOffsets: SourceTag; note: string }
}
/**
 * 학습자 수준표 — 기준 × 등급대마다 칸별 정답 확률. 균형형(치우침 없음) 학습자를 등급 구간 가운데 점수에 맞춘다.
 * 수능 · 모의평가의 θ 척도는 보정 회차의 실제 등급 비율에 맞춘 매개변수(보정) · 학력평가는 같은 매개변수를 그대로 쓴다(학평 등급 비율로 맞추지 않음 = 가정).
 */
export function levelTable(criterion: CriterionId, exams: readonly SimExam[], params: ModelParams): LevelRow[] {
  return BANDS.map((band) => {
    const [lo, hi] = gradeRange(band.grade)
    const score = (lo + hi) / 2
    const theta = thetaForScore(exams, {}, score, params)
    const ability: SourceTag = criterion === 'suneung' ? '보정' : '가정'
    return {
      criterion, band: band.id, grade: band.grade, score, theta: +theta.toFixed(3),
      cells: Object.fromEntries(Object.entries(trueCellRates(exams, { theta, offsets: {} }, NO_BOOST, params)).sort(([a], [b]) => (a < b ? -1 : 1)).map(([c, v]) => [c, { p: +v.p.toFixed(3), n: v.n }])),
      sources: {
        itemDifficulty: '관측', ability, taskOffsets: '가정',
        note: ability === '보정' ? '문항 난도 = 실제 선지 선택률 · θ 척도 = 평가원 회차 실제 등급 비율에 맞춘 매개변수(가상 학습자 2.1판)' : '문항 난도 = 실제 선지 선택률 · θ 척도 = 평가원에 맞춘 매개변수를 학력평가에 그대로 씀(학평 등급 비율로 맞추지 않음)',
      },
    }
  })
}
