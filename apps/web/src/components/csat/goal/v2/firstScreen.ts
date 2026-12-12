// apps/web/src/components/csat/goal/v2/firstScreen.ts
// 길 탭 첫 화면(검수 첫화면 가치 · 2026-12-06) — 이미 있는 판정 · 표 · 교재 고르기만 읽어 화면 문장을 고른다.
// 새 계산 · 새 문턱을 만들지 않는다: 「먼저」 순서는 roadOf, 교재는 cellBookOf, 가까운 등급의 자리는 marginCells, 자료 얇음은 칸 상태의 n · marksUnknown 그대로.
import type { GoalReachView } from '@/lib/csat/map/v5/compose'
import type { GoalView } from '@/lib/csat/map/v5/load'
import type { BankView } from '@/lib/csat/map/v5/bank-server'
import type { CellOffer } from '@/lib/csat/map/v5/bank'
import { marginCells, STABLE_MIN_ITEMS, type CellId, type Grade } from '@/lib/csat/map/v5/definition'
import { statusOf } from '@/lib/csat/map/v5/cells'
import { cellBookOf, roadOf } from '@/lib/csat/map/v5/goal-evidence'

export interface TodayPick { cell: CellId; name: string; offer: CellOffer; minutes: number | null }

/**
 * 계획이 제안만 된 상태의 「오늘 할 꼭지 하나」 — 길의 「먼저」 자리부터 남은 자리 순서대로, 제안 계획에 줄이 있고(넣기 켬)
 * 그 자리 교재(정확 · 비슷한)가 있는 첫 자리. 없으면 null(지금 문장으로 떨어진다).
 * 분 = 다음 꼭지의 예상 시간(차례가 읽혔을 때) · 아니면 교재의 꼭지당 시간 · 둘 다 없으면 null
 */
export function todayPickOf(view: GoalReachView, goal: GoalView | null, bank: BankView | null): TodayPick | null {
  if (view.stage !== 'ready' || view.planFrozen || !bank || bank.failed) return null
  const road = roadOf(view, goal)
  const order = [...(road.firstCell ? [road.firstCell] : []), ...road.missing.map((c) => c.id).filter((id) => id !== road.firstCell)]
  for (const cell of order) {
    const line = view.lines.find((l) => l.cell === cell && !l.closed)
    if (!line || !line.included) continue
    const cb = cellBookOf(view, bank, cell)
    if (!cb.book || (cb.kind !== 'book' && cb.kind !== 'neighbor')) continue
    const name = road.missing.find((c) => c.id === cell)?.name ?? cell
    const minutes = cb.lesson?.estMinutes || cb.book.lessonMinutes || null
    return { cell, name, offer: cb.book, minutes }
  }
  return null
}

export interface NearGoal { grade: Grade; cells: CellId[] }

/**
 * 가까운 목적지 — 지금 등급 바로 위 등급의 목표 판(marginCells) 중 아직 안정이 아닌 자리. 다 찼으면 그다음 등급.
 * 지금 등급을 모르거나 목표 바로 아래(또는 그 이상)면 null — 길 전체를 그대로 보인다.
 */
export function nearGoalOf(view: GoalReachView, goal: GoalView | null): NearGoal | null {
  const current = view.current.grade
  const target = goal?.targetGrade ?? view.gap?.targetGrade ?? null
  if (current === null || target === null || current - 1 <= target) return null
  for (let g = current - 1; g > target; g--) {
    const cells = marginCells(g as Grade, view.basis).filter((id) => statusOf(view.map, id).state !== 'stable')
    if (cells.length > 0) return { grade: g as Grade, cells }
  }
  return null
}

/** 「먼저」 자리의 근거가 얇은가 — 센 문항이 안정 문항 수 미만이거나, 센 문항이 모두 찍음 여부를 모르는 응답. 판정은 그대로(표시만) */
export function thinEvidenceOf(view: GoalReachView, cell: CellId | null): boolean {
  if (!cell) return false
  const st = statusOf(view.map, cell)
  return st.n < STABLE_MIN_ITEMS || (st.n > 0 && st.marksUnknown === st.n)
}

/** 닫힌 자리 줄의 「지금」 — 가장 최근 회차의 맞힌 수/문항 수. 회차 줄이 없으면 합계 */
export function nowOf(c: { correct: number; n: number; sheets: { marks: boolean[] }[] }): string {
  const last = c.sheets.at(-1)
  return last ? `${last.marks.filter(Boolean).length}/${last.marks.length}` : `${c.correct}/${c.n}`
}
