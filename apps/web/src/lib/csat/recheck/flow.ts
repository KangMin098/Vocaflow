// apps/web/src/lib/csat/recheck/flow.ts
//
// 재확인 끝의 **맞음/틀림 흐름**(B4) — 한 원 문항의 처음 → 적용 → 재확인 세 단계를 점 셋으로 보이기 위한 순수 계산.
//   자료는 서버 시도 기록(`item-answer` 첫 독립 시도)만 쓴다. 저장하지 않는다.
//   처음 = 원 문항의 practice · 적용 = 원 문항에서 출발한 첫 transfer · 재확인 = 원 문항에서 출발한 첫 delayed.
//   기록이 없는 단계는 null(화면은 빈 점 + 「아직」). 방금 낸 재확인은 제출 응답이 덮어쓴다(정답은 제출 응답으로만).
import type { ItemAnswer } from '../attempts/item-answer'

export type FlowMark = boolean | null

export interface RecheckFlow {
  first: FlowMark
  apply: FlowMark
  recheck: FlowMark
}

const ms = (iso: string) => Date.parse(iso)

/** 원 문항 하나의 흐름. attempts 는 시각과 무관한 순서여도 된다(단계마다 가장 이른 시도를 쓴다) */
export function recheckFlowOf(srcRef: string, attempts: readonly ItemAnswer[]): RecheckFlow {
  const valid = attempts.filter((a) => Number.isFinite(ms(a.answeredAt)))
  const earliest = (xs: readonly ItemAnswer[]) => xs.reduce<ItemAnswer | null>((m, a) => (m && ms(m.answeredAt) <= ms(a.answeredAt) ? m : a), null)
  const first = earliest(valid.filter((a) => a.itemRef === srcRef && a.phase === 'practice'))
  const derived = valid.filter((a) => a.src === srcRef && a.itemRef !== srcRef)
  const apply = earliest(derived.filter((a) => a.phase === 'transfer'))
  const recheck = earliest(derived.filter((a) => a.phase === 'delayed'))
  return { first: first?.isCorrect ?? null, apply: apply?.isCorrect ?? null, recheck: recheck?.isCorrect ?? null }
}

/** 방금 제출한 재확인 결과(제출 응답)를 흐름에 얹는다 — 응답이 없으면 기록 그대로 */
export function withRecheckResult(flow: RecheckFlow | null, isCorrect: boolean | null): RecheckFlow {
  const base = flow ?? { first: null, apply: null, recheck: null }
  return isCorrect == null ? base : { ...base, recheck: isCorrect }
}
