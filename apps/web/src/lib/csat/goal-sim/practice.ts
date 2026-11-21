// apps/web/src/lib/csat/goal-sim/practice.ts
//
// 연습 효과 세 가정(낙관 · 중간 · 비관) — **전부 가정값이다.** 실제 학습자의 연습 효과를 잰 자료는 없다.
//   한 주 동안 계획한 칸을 운영 기준량(주당 8문항 · 교재면 꼭지)대로 하면 그 칸의 능력값 θ 가 perWeek 만큼 오른다.
//   transfer = 같은 과제의 다른 단계 칸으로 번지는 비율. ceiling = 한 칸에 쌓일 수 있는 최대 증가분(끝없이 오르지 않게).
// 중간값 0.15 는 앞선 흐름 시뮬(goal-flow-sim.mts)의 가정을 그대로 가져왔다.

import type { CellId } from '@/lib/csat/map/v5/definition'

export type AssumptionId = 'optimistic' | 'middle' | 'pessimistic'
export interface Assumption { id: AssumptionId; label: string; perWeek: number; transfer: number; ceiling: number }
export const ASSUMPTIONS: readonly Assumption[] = [
  { id: 'optimistic', label: '낙관', perWeek: 0.3, transfer: 0.3, ceiling: 1.5 },
  { id: 'middle', label: '중간', perWeek: 0.15, transfer: 0.1, ceiling: 1.0 },
  { id: 'pessimistic', label: '비관', perWeek: 0.05, transfer: 0, ceiling: 0.4 },
]
export const assumptionOf = (id: AssumptionId): Assumption => ASSUMPTIONS.find((a) => a.id === id)!

/** 한 주 연습 — 한 칸마다 perWeek 만큼(ceiling 까지). 새 객체를 돌려준다 */
export function practiceWeek(byCell: Readonly<Record<string, number>>, cells: readonly CellId[], a: Assumption): Record<string, number> {
  const next = { ...byCell }
  for (const c of new Set(cells)) next[c] = Math.min(a.ceiling, (next[c] ?? 0) + a.perWeek)
  return next
}
