// apps/web/src/lib/csat/map/v5/past-rounds.ts
// 판정 창 밖(지금 길 계산에 들지 않는 더 옛) 본인 응답지의 본 시각 목록 — 읽기만 한다(계산 · 판정과 무관).
// 지나온 길 단추가 그 시각으로 ?asOf= 를 부르면 서버가 같은 계산을 그 시각으로 다시 부른다(goal-reach route pastView).
import type { GoalReachView } from './compose'
import { recordsForBasis, type LearnerRecord } from './cells'

/** 시각 순(옛 → 새) · 같은 기준의 시험 응답지 · 판정 창 시작보다 앞선 것만. 창이 없으면 [] */
export function pastRoundTimesOf(records: LearnerRecord[], view: GoalReachView): { at: string; date: string }[] {
  const from = view.map.window.from
  if (!from) return []
  const fromT = Date.parse(from)
  return recordsForBasis(records, view.basis)
    .filter((r) => r.kind === 'exam' && Date.parse(r.takenAt) < fromT)
    .map((r) => ({ at: r.takenAt, date: r.takenAt.slice(0, 10) }))
    .sort((a, b) => a.at.localeCompare(b.at))
}
