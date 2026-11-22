// apps/web/src/components/csat/theater/RecheckFlow.tsx
//
// 재확인 끝의 맞음/틀림 흐름(B4) — 처음 → 적용 → 재확인 점 셋. 색만으로 말하지 않는다:
//   맞음 = 채운 점 + ○ + 「맞음」 · 틀림 = 각진 점 + ✕ + 「틀림」 · 기록 없음 = 빈 점 + 「아직」.
//   재확인 결과는 제출 응답으로만 채운다(부르는 쪽이 withRecheckResult 로 얹는다).
import type { FlowMark, RecheckFlow as Flow } from '@/lib/csat/recheck/flow'

import styles from './recheck-flow.module.css'

const STEPS: readonly { key: keyof Flow; label: string }[] = [
  { key: 'first', label: '처음' },
  { key: 'apply', label: '적용' },
  { key: 'recheck', label: '재확인' },
]

const word = (m: FlowMark) => (m == null ? '아직' : m ? '맞음' : '틀림')
const state = (m: FlowMark) => (m == null ? 'none' : m ? 'right' : 'wrong')

export function RecheckFlow({ flow }: { flow: Flow }) {
  const summary = STEPS.map((s) => `${s.label} ${word(flow[s.key])}`).join(' · ')
  return (
    <section className={styles.flow} aria-label="이 문항의 맞음 틀림 흐름" data-testid="recheck-flow">
      <h3 className={`${styles.head} break-keep`}>처음 → 적용 → 재확인</h3>
      <ol className={styles.dots} aria-label={summary}>
        {STEPS.map((s) => {
          const m = flow[s.key]
          return (
            <li key={s.key} className={styles.step} data-step={s.key} data-state={state(m)}>
              <span className={styles.dot} aria-hidden="true">{m == null ? '' : m ? '○' : '✕'}</span>
              <span className={styles.label}>{s.label}</span>
              <span className={styles.word}>{word(m)}</span>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
