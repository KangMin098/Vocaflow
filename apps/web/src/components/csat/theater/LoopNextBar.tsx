// apps/web/src/components/csat/theater/LoopNextBar.tsx
//
// 한 바퀴 다음 행동 붙박이(3차 ⑨ · CSAT_ANALYSIS_V2) — 대조 뒤 「기준 → 적용 → 얻은 것」 을 판 아래 같은 자리의 단추 하나로 잇는다.
// 단계 순서 · 단추 글은 순수 함수(`nextLoopStep` · `loopNextLabel`)가 정한다. 지금 단계의 주 행동이 따로 있으면(기준을 아직 안 담음)
// 이 단추는 검정이 아니다 — 화면의 검정 단추는 늘 하나다.
import Link from 'next/link'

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

export function LoopNextBar({ step, hasCriterion, criterionKept, applyReady = false, onNext }: {
  step: LoopStep
  hasCriterion: boolean
  criterionKept: boolean
  /** 적용 단계에 갈 문항이 있다 — 그 링크가 주 행동이고 이 단추는 「건너뛰기」 로 물러난다 */
  applyReady?: boolean
  onNext: (next: LoopStep) => void
}) {
  const next = nextLoopStep(step, { hasCriterion })
  if (!next) return null
  // 기준 단계에서 아직 담지 않았으면 「내 기준에 담기」 가 주 행동이다 — 이 단추는 보조(테두리)로 물러난다
  const skippingKeep = step === 'criterion' && !criterionKept
  const skippingApply = step === 'apply' && applyReady
  return (
    <div className={styles.bar} data-testid="loop-next-bar" data-step={step}>
      <button
        type="button"
        className={skippingKeep || skippingApply ? styles.quiet : styles.primary}
        onClick={() => onNext(next)}
        data-testid="loop-next"
        data-next={next}
      >
        {skippingApply ? '건너뛰고 얻은 것 보기 →' : loopNextLabel(next, { skippingKeep })}
      </button>
    </div>
  )
}

/** 단계가 바뀐 뒤 포커스를 새 단계의 머리(`data-loop-head`)로 — 이미 머리에 있으면 그대로 둔다. 머리가 없으면 아무것도 안 한다 */
export function focusLoopHead(root: ParentNode | null | undefined): HTMLElement | null {
  const head = root?.querySelector<HTMLElement>('[data-loop-head]') ?? null
  if (!head) return null
  if (head.ownerDocument?.activeElement !== head) head.focus({ preventScroll: true })
  return head
}

/** 빈 상태의 까닭 — 짝 문항 없음 · 출발 문항 모름(따라가 보기 불가) · 기준을 담지 않음 · 기준이 아직 없음 */
export type LoopEmptyReason = 'no-pair' | 'no-source' | 'not-kept' | 'no-criterion'

/** 왜 없는지 한 줄(학습자 말) */
export const LOOP_EMPTY_TEXT: Record<LoopEmptyReason, string> = {
  'no-pair': '이 문항과 같은 설계로 짝지은 문항은 아직 준비 중이에요.',
  'no-source': '어느 문항에서 넘어왔는지 알 수 없어서, 처음 문항으로 되짚어 가는 길을 열 수 없어요.',
  'not-kept': '기준을 담지 않고 지나와서 여기에 적을 한 줄이 없어요.',
  'no-criterion': '이 문항은 기준 한 줄이 아직 정리되지 않았어요.',
}

/** 빈 상태 — 까닭 한 줄 + 대신 할 수 있는 보조 행동 하나(링크 또는 단추 · 검정 주 단추 아님) */
export function LoopEmpty({ reason, action }: {
  reason: LoopEmptyReason
  action?: { label: string; href: string } | { label: string; onClick: () => void; dialog?: boolean } | null
}) {
  return (
    <div className={styles.emptyState} data-testid={`loop-empty-${reason}`} data-reason={reason}>
      <p className={`${styles.empty} break-keep`}>{LOOP_EMPTY_TEXT[reason]}</p>
      {action ? (
        'href' in action ? (
          <Link className={`${styles.emptyAction} break-keep`} href={action.href} data-testid="loop-empty-action">{action.label}</Link>
        ) : (
          <button type="button" className={`${styles.emptyAction} break-keep`} onClick={action.onClick} aria-haspopup={action.dialog ? 'dialog' : undefined} data-testid="loop-empty-action">
            {action.label}
          </button>
        )
      ) : null}
    </div>
  )
}
