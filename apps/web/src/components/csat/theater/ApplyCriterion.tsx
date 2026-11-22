// apps/web/src/components/csat/theater/ApplyCriterion.tsx
//
// 적용 단계(CSAT_ANALYSIS_V2 · 한 바퀴 ⑤) — 대조 · 기준 뒤 짝 문항(`?phase=transfer&src=<출발 slug>`)으로 넘어오면
// 판단 전에 「방금 담은 기준」 한 줄을 문항 위에 두고, 제출 응답(채점) 뒤에는 그 기준이 통했는지 한 줄로 말한다.
//   기준은 학습자 기록(`DissectionRecord.formulas` — 내 기준)에서 읽는다. 정답은 이 컴포넌트에 들어오지 않는다 —
//   결과 줄은 제출 응답의 정오 · 근거 일치만 받는다.
//   단추는 두지 않는다(화면의 검정 주 단추는 판단 제출 하나).
import type { CriterionView } from '@/lib/csat/criteria/my-criteria'

import styles from './apply-criterion.module.css'

/** 제출 응답에서 결과 줄이 쓰는 것만 — 정답 번호는 받지 않는다 */
export interface ApplyOutcome {
  isCorrect: boolean
  /** 짚은 문장이 정답 근거와 같은가(문장을 안 짚었으면 null) */
  evidenceMatch: boolean | null
}

export interface ApplyOutcomeLine {
  worked: boolean
  head: string
  /** 안 통했을 때 어디서 갈렸는지 — 통했으면 근거까지 맞았는지 한마디 */
  where: string
}

/** 결과 한 줄 — 통함/안 통함 · 어디서 갈렸나(순수 함수) */
export function applyOutcomeLine(o: ApplyOutcome): ApplyOutcomeLine {
  if (o.isCorrect) {
    return {
      worked: true,
      head: '기준이 통했어요',
      where: o.evidenceMatch === false ? '답은 맞았지만 짚은 문장은 근거와 달라요 — 대조에서 근거 문장을 확인해 보세요' : '같은 설계에서 같은 기준으로 답을 골랐어요',
    }
  }
  return {
    worked: false,
    head: '이번엔 안 통했어요',
    where:
      o.evidenceMatch === false
        ? '어디서 갈렸나 — 기준을 댄 문장이 정답 근거와 달라요. 대조에서 근거 문장부터 보세요'
        : o.evidenceMatch === true
          ? '어디서 갈렸나 — 근거 문장은 맞게 짚었는데 선지로 옮기는 데서 갈렸어요. 대조에서 내가 고른 선지를 보세요'
          : '어디서 갈렸나 — 대조에서 내가 고른 선지와 정답 근거를 나란히 보세요',
  }
}

/** 판단 전 — 「방금 담은 기준을 여기서 써 보세요」 + 내 기준 카드 */
export function ApplyCriterionCard({ criterion, srcLabel }: { criterion: CriterionView; srcLabel: string | null }) {
  return (
    <aside className={`${styles.card} break-keep`} aria-label="이 문항에 쓸 내 기준" data-testid="apply-criterion">
      <p className={styles.lead}>방금 담은 기준을 여기서 써 보세요</p>
      <p className={styles.text} data-testid="apply-criterion-text">{criterion.text}</p>
      {srcLabel ? <p className={styles.src}>{srcLabel}에서 담은 기준</p> : null}
    </aside>
  )
}

/** 제출 응답 뒤 — 기준이 통했는지 한 줄 */
export function ApplyOutcomeNote({ outcome, criterion }: { outcome: ApplyOutcome; criterion: CriterionView | null }) {
  const line = applyOutcomeLine(outcome)
  return (
    <p className={`${styles.outcome} break-keep`} role="status" data-testid="apply-outcome" data-worked={line.worked}>
      <b>{line.head}</b>
      {criterion ? <span className={styles.quote}>「{criterion.text}」</span> : null}
      <span>{line.where}</span>
    </p>
  )
}
