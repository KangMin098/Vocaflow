// apps/web/src/lib/csat/map/v5/basis.ts
//
// 지도의 「기준」 고르기(설계서 C1 v2 §0-보3 · S12) — 순수 함수.
//   · 기준(고1 학력평가 / 고2 학력평가 / 고3 · 수능)은 **학습자가 고른다.** 실제 학년을 묻지 않고 묶지 않는다(중학생도 고1 기준부터 시작할 수 있다).
//   · 넣은 응답지의 시험 종류로 기본값을 **제안**한다. 고른 적이 없으면 그 제안을 쓰고, 응답지도 없으면 처음에 고르게 한다.
//   · 기준을 바꾸면 앞 기준의 기록은 「지난 기준 기록」 으로 남는다. 기준 사이의 환산은 하지 않는다.

import { isBasis, type Basis, type Grade } from './definition'

/** csat_goal_basis 의 한 행 — choose = 기준을 고름 · goal = 그 기준의 목표(고1 · 고2 기준만) */
export interface BasisRow { id: number; basis: Basis; kind: 'choose' | 'goal'; targetGrade: Grade | null; targetDate: string | null; weeklyMinutes: number | null; createdAt: string }
export interface BasisInfo {
  /** 지금의 기준 — 고른 것이 있으면 그것, 없으면 응답지에서 온 제안. 둘 다 없으면 null(처음에 고르게 한다) */
  current: Basis | null
  /** 학습자가 스스로 고른 기준인가 */
  chosen: boolean
  /** 응답지에서 온 제안 — 가장 최근에 본 시험의 종류 */
  suggested: Basis | null
  /** 전에 골랐던 기준(지금 기준이 아닌 것) — 그 지도는 「지난 기준 기록」 */
  past: Basis[]
}

/** 「고3 · 수능 기준만」(S41) — 고른 기준 · 제안 · 지난 기준에서 고1 · 고2 를 지운다. 지금 기준은 늘 kice3 */
export function limitToKice3(info: BasisInfo): BasisInfo {
  return { current: 'kice3', chosen: info.chosen && info.current === 'kice3', suggested: info.suggested === 'kice3' ? 'kice3' : null, past: [] }
}

export function basisInfo(rows: readonly BasisRow[], sheets: readonly { track: Basis; takenAt: string }[]): BasisInfo {
  const chosenRows = rows.filter((r) => r.kind === 'choose' && isBasis(r.basis)).sort((a, b) => a.id - b.id)
  const chosen = chosenRows.at(-1)?.basis ?? null
  const latest = [...sheets].sort((a, b) => Date.parse(a.takenAt) - Date.parse(b.takenAt)).at(-1) ?? null
  const suggested = latest?.track ?? null
  const current = chosen ?? suggested
  return { current, chosen: chosen !== null, suggested, past: [...new Set(chosenRows.map((r) => r.basis))].filter((b) => b !== current) }
}

/** 고1 · 고2 기준의 목표 — 그 기준의 가장 늦은 goal 행. 고3 · 수능 기준의 목표는 기존 목표 표에 있다(여기서 읽지 않는다) */
export function basisGoalOf(rows: readonly BasisRow[], basis: Basis): BasisRow | null {
  if (basis === 'kice3') return null
  return rows.filter((r) => r.kind === 'goal' && r.basis === basis).sort((a, b) => a.id - b.id).at(-1) ?? null
}

/** 저장한 계획 한 판이 어느 기준의 것인가 — 계획의 goal(jsonb)에 적어 둔다. 적혀 있지 않은 앞선 판은 고3 · 수능 기준이다 */
export const basisOfPlanGoal = (goal: unknown): Basis => { const b = goal && typeof goal === 'object' ? (goal as { basis?: unknown }).basis : null; return isBasis(b) ? b : 'kice3' }
