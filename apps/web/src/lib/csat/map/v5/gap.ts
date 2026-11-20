// apps/web/src/lib/csat/map/v5/gap.ts
//
// 격차(설계서 §2③ · 정본 §1-3) — 필요 수준표 여유 판 − 내 안정 칸 = 채울 칸. 순수 함수.
//   순서: 다음 등급으로 가는 데 필요한 칸 먼저 → (v5-canon-1.14 · S-6) **약한 칸**(흔들림 · 비어 있음) 먼저 · **확인할 칸**(자료 부족 · 안정(문항 적음)) 뒤 →
//         회당 배점이 큰 과제 먼저 → 이미 절반 이상 맞히는 칸 먼저(흔들림의 경계 0.50 과 같다 — 정확히 절반도 든다). 확인할 칸도 채울 칸에서 빼지 않는다(순서와 말만 가른다).
//   두 등급 이상 차이는 한 등급씩 단계 목표로 나눈다. 「지금 몇 등급」 은 실제 시험 점수로만 — 칸 상태로 등급을 말하지 않는다.

import { statusOf, type CellMap, type CellStatus } from './cells'
import { exactCells, marginCells, MIN_ITEMS, parseCell, SHAKY_RATE, taskOf, unstableCells, type Basis, type CellId, type Grade } from './definition'

export interface GapCell {
  cell: CellId
  /** 이 칸이 필요한 단계 목표(등급) */
  step: Grade
  status: CellStatus
  /** 순서를 정한 이유(화면에 그대로 보여 줄 수 있는 사실) */
  pointsPerExam: number
  overHalf: boolean
  /** 이 칸의 기준이 아직 불안정한가 — 표를 만든 자료의 분할에 따라 들어왔다 나갔다 했다(순서 · 채울 칸 여부는 바꾸지 않는다 · 표시만) */
  unstable: boolean
  /** weak = 약한 칸(흔들림 · 비어 있음 — 응답지에서 틀리고 있다) · confirm = 확인할 칸(자료 부족 · 안정(문항 적음) — 다음 응답지에서 확인된다) · v5-canon-1.14 */
  kind: 'weak' | 'confirm'
}
export interface GapStep {
  grade: Grade
  /** 여유 판(목표) — 채울 칸만 · 순서대로 */
  toFill: GapCell[]
  /** 여유 판의 전체 칸 수 · 그 가운데 안정인 칸 수 */
  marginTotal: number
  marginStable: number
  /** 딱 맞춘 판(최소선) — 전체 · 안정 */
  exactTotal: number
  exactStable: number
  /** 지금 표에는 없지만 분할에 따라 필요 칸에 들어오기도 한 칸 — 채울 칸은 아니다(그런 칸이 있다고만 말한다) */
  unstableOutside: CellId[]
}
export interface Gap {
  targetGrade: Grade
  /** 실제 시험 점수에서 온 지금 등급 — 없으면 null(칸 상태로 추정하지 않는다) */
  currentGrade: Grade | null
  steps: GapStep[]
  /** 모든 단계의 채울 칸을 순서대로 이은 것 */
  order: GapCell[]
  /** 목표 등급의 딱 맞춘 판이 전부 안정인가(도달 확인의 최소선 — 실제 시험 점수와 함께 본다) */
  minimumMet: boolean
  /** 최소선에서 뺀 「응답지로 확인할 수 없는 칸」(LONG_B 3단계 · reach rule judgeable 일 때만 · 없으면 키도 없다) */
  unjudgeable?: CellId[]
  /** judgeable3(skipBelow) 가 최소선에서 뺀 「지금 창 문항이 적은 자료 부족」 칸(B-W26 · 표시만 · skipBelow 규칙일 때만 키가 있다) */
  reachSkipped?: CellId[]
}

/** 확인할 칸 — 자료 부족 · 안정(문항 적음) */
export const isConfirmState = (s: CellStatus['state']) => s === 'insufficient' || s === 'stable_few'
const sortCells = (a: GapCell, b: GapCell) =>
  Number(a.kind === 'confirm') - Number(b.kind === 'confirm') || b.pointsPerExam - a.pointsPerExam || Number(b.overHalf) - Number(a.overHalf) || (b.status.rate ?? -1) - (a.status.rate ?? -1) || (a.cell < b.cell ? -1 : 1)

/** 단계 목표 등급의 목록 — 지금 등급 바로 위부터 목표까지. 지금 등급을 모르거나 이미 목표 이상이면 목표 한 단계 */
export function stepGrades(currentGrade: Grade | null, targetGrade: Grade): Grade[] {
  if (currentGrade === null || currentGrade <= targetGrade) return [targetGrade]
  const out: Grade[] = []
  for (let g = currentGrade - 1; g >= targetGrade; g--) out.push(g as Grade)
  return out
}

/**
 * 도달 최소선의 규칙(LONG_B 3단계 · 스위치 뒤 제안) — 없으면 지금 정본(딱 맞춘 판 칸이 모두 stable).
 * fewFull: 창이 다 찼을 때 stable_few 도 채운 것으로 · longMap: 안정이 아닌 칸을 긴 창 지도로 다시 본다
 */
export interface ReachCheck { fewFull?: boolean; windowFull?: boolean; longMap?: CellMap | null
  /** 긴 창으로도 문항이 MIN_ITEMS 미만인 칸을 최소선에서 뺀다(그 칸은 unjudgeable 로 따로 돌려준다) */
  skipUnjudgeable?: boolean
  /** judgeable3(지시판 B 3번 · 안 C1): 창이 덜 찼어도 stable_few 를 채운 것으로 · 지금 창 문항이 skipBelow 미만인 「부족」 칸은 최소선에서 뺀다 */
  fewAny?: boolean
  skipBelow?: number }
export function gapOf(map: CellMap, targetGrade: Grade, currentGrade: Grade | null, basis: Basis = 'kice3', reach: ReachCheck = {}): Gap {
  const taken = new Set<CellId>()
  const steps: GapStep[] = stepGrades(currentGrade, targetGrade).map((grade) => {
    const margin = marginCells(grade, basis), exact = exactCells(grade, basis)
    const shaky = unstableCells(grade, basis), shakySet = new Set<string>(shaky.inTable)
    const isStable = (c: CellId) => statusOf(map, c).state === 'stable'
    const toFill = margin.filter((c) => !isStable(c) && !taken.has(c)).map((cell): GapCell => {
      const status = statusOf(map, cell)
      return { cell, step: grade, status, pointsPerExam: taskOf(status.task).pointsPerExam, overHalf: status.n > 0 && (status.rate ?? 0) >= SHAKY_RATE, unstable: shakySet.has(cell), kind: isConfirmState(status.state) ? 'confirm' : 'weak' }
    }).sort(sortCells)
    for (const c of toFill) taken.add(c.cell)
    return { grade, toFill, marginTotal: margin.length, marginStable: margin.filter(isStable).length, exactTotal: exact.length, exactStable: exact.filter(isStable).length, unstableOutside: shaky.outOfTable }
  })
  const exactTarget = exactCells(targetGrade, basis)
  return {
    targetGrade, currentGrade, steps, order: steps.flatMap((s) => s.toFill),
    ...minimumOf(map, exactTarget, reach),
  }
}

/** 최소선(LONG_B 3단계 규칙 포함) — 규칙이 없으면 지금 정본 그대로(딱 맞춘 판 칸이 모두 stable) */
function minimumOf(map: CellMap, exact: CellId[], reach: ReachCheck): { minimumMet: boolean; unjudgeable?: CellId[]; reachSkipped?: CellId[] } {
  const skip = reach.skipBelow !== undefined
    ? exact.filter((c) => statusOf(map, c).state === 'insufficient' && statusOf(map, c).n < reach.skipBelow!)
    : reach.skipUnjudgeable && reach.windowFull && reach.longMap ? exact.filter((c) => statusOf(map, c).state === 'insufficient' && statusOf(reach.longMap!, c).n < MIN_ITEMS) : []
  const judged = exact.filter((c) => !skip.includes(c))
  const met = (c: CellId) => {
    const st = statusOf(map, c).state
    if (st === 'stable') return true
    if (reach.fewFull && reach.windowFull && st === 'stable_few') return true
    if (reach.fewAny && st === 'stable_few') return true
    return reach.longMap ? statusOf(reach.longMap, c).state === 'stable' : false
  }
  const minimumMet = judged.length > 0 && judged.every(met) && (skip.length === 0 || judged.some((c) => statusOf(map, c).state === 'stable'))
  if (reach.skipBelow !== undefined) return { minimumMet, reachSkipped: skip }
  return reach.skipUnjudgeable ? { minimumMet, unjudgeable: skip } : { minimumMet }
}

/** 점수만 넣은 학습자의 시작 점검 — 현재 등급과 목표 사이의 칸을 우선(지도가 비어 있으므로 여유 판 전체가 대상) */
export function startCheckCells(currentGrade: Grade | null, targetGrade: Grade, limit = 6): CellId[] {
  const seen = new Set<CellId>(), out: CellId[] = []
  for (const g of stepGrades(currentGrade, targetGrade)) {
    const cells = marginCells(g).map((cell) => ({ cell, points: taskOf(parseCell(cell)!.task).pointsPerExam })).sort((a, b) => b.points - a.points || (a.cell < b.cell ? -1 : 1))
    for (const c of cells) if (!seen.has(c.cell)) { seen.add(c.cell); out.push(c.cell) }
  }
  return out.slice(0, limit)
}
