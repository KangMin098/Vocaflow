// apps/web/src/components/csat/goal/v2/reach-says.ts
// 목적지 글 — 도달 조건 둘(◆ 자리 · 시험 등급) 중 하나만 남았을 때, 지금 판정값을 그대로 풀어 쓴다.
// 새로 계산하지 않는다: cellsMet · scoreMet · scoreRule · 지금 점수 · 등급 · ◆ 자리 수(길 그림과 같은 값)만 옮긴다.
// 예상 점수 · 오를 것이라는 말은 하지 않는다.
import type { GoalReachView } from '@/lib/csat/map/v5/compose'

/** 머리 오른쪽 회수 — 판정에 쓴 응답지 수(records)가 회차 단추 수(all)보다 적으면 「최근 N회로 봐요」(검수 묶음12 ③) */
export function windowSays(records: number, all: number): string {
  return all > records ? `최근 ${records}회로 봐요` : `시험 결과 ${records}회`
}

export function reachSays(view: Pick<GoalReachView, 'reached' | 'current'>, gate: { stable: number; total: number }, targetGrade: number | null): string | null {
  const r = view.reached
  if (gate.total <= 0) return null
  if (r.cellsMet && r.scoreMet !== true) {
    const g = targetGrade ? `${targetGrade}등급 이상` : '목표 등급'
    const when = r.scoreRule === 'two_in_row' ? '두 번 이어서' : r.scoreRule === 'three_in_row' ? '세 번 이어서' : '다음 시험에서'
    return `◆ 자리는 다 채웠어요. 남은 건 시험 등급 — ${when} ${g}이 나와야 해요.`
  }
  if (r.scoreMet === true && !r.cellsMet) {
    const now = view.current.score !== null && view.current.grade !== null ? ` — ${view.current.score}점 · ${view.current.grade}등급` : ''
    const left = Math.max(0, gate.total - gate.stable)
    return left > 0
      ? `시험 등급은 채웠어요${now}. 남은 건 ◆ 자리 ${left}개예요.`
      : `시험 등급은 채웠어요${now}. 남은 건 ◆ 밖의 자리예요.`
  }
  return null
}
