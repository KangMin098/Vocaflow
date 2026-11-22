// apps/web/src/components/csat/theater/LoopNextBar.tsx
//
// 한 바퀴 다음 행동 붙박이(3차 ⑨ · CSAT_ANALYSIS_V2) — 대조 뒤 「기준 → 적용 → 얻은 것」 을 판 아래 같은 자리의 단추 하나로 잇는다.
// 단계 순서 · 단추 글은 순수 함수(`nextLoopStep` · `loopNextLabel`)가 정한다. 지금 단계의 주 행동이 따로 있으면(기준을 아직 안 담음)
// 이 단추는 검정이 아니다 — 화면의 검정 단추는 늘 하나다.
import styles from './loop-next-bar.module.css'

/** 대조 뒤 한 바퀴의 화면 단계 — summary 가 마지막 화면(「이 문항에서 얻은 것」) */
export type LoopStep = 'contrast' | 'criterion' | 'apply' | 'summary'

export const LOOP_STEP_ORDER: readonly LoopStep[] = ['contrast', 'criterion', 'apply', 'summary']

/** 다음 단계. 기준이 없는 문항은 기준 단계를 건너뛴다. 마지막이면 null */
export function nextLoopStep(step: LoopStep, o: { hasCriterion: boolean }): LoopStep | null {
  const at = LOOP_STEP_ORDER.indexOf(step)
  for (let i = at + 1; i < LOOP_STEP_ORDER.length; i++) {
    const s = LOOP_STEP_ORDER[i]
    if (s === 'criterion' && !o.hasCriterion) continue
    return s
  }
  return null
}

/** 단추 글 — 다음 단계의 이름을 학습자 말로. 기준을 담지 않고 넘어가면 그렇다고 말한다 */
export function loopNextLabel(next: LoopStep, o: { skippingKeep?: boolean } = {}): string {
  if (o.skippingKeep) return '담지 않고 다음으로 →'
  if (next === 'criterion') return '다음: 이 문항의 기준 한 줄 →'
  if (next === 'apply') return '다음: 같은 설계의 문항에 적용 →'
  return '다음: 이 문항에서 얻은 것 →'
}

export function LoopNextBar({ step, hasCriterion, criterionKept, onNext }: {
  step: LoopStep
  hasCriterion: boolean
  criterionKept: boolean
  onNext: (next: LoopStep) => void
}) {
  const next = nextLoopStep(step, { hasCriterion })
  if (!next) return null
  // 기준 단계에서 아직 담지 않았으면 「내 기준에 담기」 가 주 행동이다 — 이 단추는 보조(테두리)로 물러난다
  const skippingKeep = step === 'criterion' && !criterionKept
  return (
    <div className={styles.bar} data-testid="loop-next-bar" data-step={step}>
      <button
        type="button"
        className={skippingKeep ? styles.quiet : styles.primary}
        onClick={() => onNext(next)}
        data-testid="loop-next"
        data-next={next}
      >
        {loopNextLabel(next, { skippingKeep })}
      </button>
    </div>
  )
}
