// apps/web/src/components/csat/theater/LoopRail.tsx
//
// 한 바퀴 뼈대(B1 · CSAT_ANALYSIS_V2) — 판단 → 놓친 곳 → 대조 → 기준 → 적용 → 재확인 여섯 단계를 한 줄로 보이고
// 지금 단계만 강조한다. 단계는 화면 상태에서 계산한다(순수 함수 `loopStage`) — 저장 상태를 따로 두지 않는다.
import styles from './theater.module.css'

export type LoopStage = 'judge' | 'miss' | 'contrast' | 'criterion' | 'apply' | 'recheck' | 'summary'

export const LOOP_STAGES: ReadonlyArray<{ id: LoopStage; label: string }> = [
  { id: 'judge', label: '먼저 풀기' },
  { id: 'miss', label: '놓친 곳' },
  { id: 'contrast', label: '오답 대조' },
  { id: 'criterion', label: '풀이 기준' },
  { id: 'apply', label: '새 문항 적용' },
  { id: 'recheck', label: '재확인' },
  // 한 바퀴의 마지막 화면(3차 ⑩) — 단계 띠 끝 뒤에 선다
  { id: 'summary', label: '얻은 것' },
]

export interface LoopStageInput {
  /** 판단 단계에 들어올 문항의 갈래 — practice(처음) · transfer(적용 문항) · delayed(재확인 문항) */
  phase: 'practice' | 'transfer' | 'delayed'
  judging: boolean
  probing: boolean
  contrastOn: boolean
  criterionKept: boolean
  /** 대조 뒤 화면 단계(3차 ⑨ · LoopNextBar). 없으면 예전 규칙(담았으면 적용) */
  step?: 'contrast' | 'criterion' | 'apply' | 'summary'
}

/** 지금 단계. 적용 · 재확인 문항은 그 문항 자체가 해당 단계다(판단 · 대조를 거쳐도 단계 표시는 그대로) */
export function loopStage(i: LoopStageInput): LoopStage {
  if (i.contrastOn && i.step === 'summary') return 'summary'
  if (i.phase === 'delayed') return 'recheck'
  if (i.phase === 'transfer') return 'apply'
  if (i.judging) return 'judge'
  if (i.probing) return 'miss'
  if (i.contrastOn && i.step && i.step !== 'contrast') return i.step
  if (i.contrastOn) return i.step === 'contrast' ? 'contrast' : i.criterionKept ? 'apply' : 'contrast'
  return 'criterion'
}

export function LoopRail({ stage }: { stage: LoopStage }) {
  const at = LOOP_STAGES.findIndex((s) => s.id === stage)
  return (
    <ol className={styles.loopRail} aria-label="이 문항 한 바퀴" data-testid="loop-rail" data-stage={stage}>
      {LOOP_STAGES.map((s, i) => (
        <li key={s.id} data-state={i < at ? 'done' : i === at ? 'now' : 'todo'} aria-current={i === at ? 'step' : undefined}>
          <span className={styles.loopDot} aria-hidden>{i + 1}</span>
          <span className="break-keep">{s.label}</span>
          {i === at ? <span className="sr-only">(지금 단계)</span> : null}
        </li>
      ))}
    </ol>
  )
}
