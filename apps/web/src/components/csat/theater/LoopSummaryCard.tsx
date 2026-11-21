// apps/web/src/components/csat/theater/LoopSummaryCard.tsx
//
// 「이 문항에서 얻은 것」 한 장(B1 · CSAT_ANALYSIS_V2) — 대조 · 기준 뒤 끝에 선다.
// ① 내가 왜 골랐나 ② 정답 근거 위치 ③ 기준 한 줄 ④ 다음 재확인 날. 자료가 없는 줄은 「아직 없음」.
// 재료는 순수 함수 `loopSummary`(lib/csat/attempts/loop-summary.ts)가 만든다 — 이 컴포넌트는 보여 주기만 한다.
import type { LoopSummary } from '@/lib/csat/attempts/loop-summary'
import { CIRCLED } from '@/lib/csat/theater'

import styles from './theater.module.css'

const EMPTY = '아직 없음'

export function LoopSummaryCard({ summary }: { summary: LoopSummary }) {
  const { why, where, criterion, recheck } = summary
  const rows: { key: string; label: string; value: React.ReactNode; empty: boolean }[] = [
    {
      key: 'why',
      label: '내가 왜 골랐나',
      empty: !why,
      value: why ? (
        <>
          <b>{CIRCLED[why.choice]}</b> {why.correct ? '— 정답이었어요' : '— 오답이었어요'}
          {why.line ? <span className={styles.summaryLine}>끌린 까닭 · {why.line}</span> : null}
        </>
      ) : EMPTY,
    },
    { key: 'where', label: '정답 근거 위치', empty: !where, value: where ?? EMPTY },
    { key: 'criterion', label: '기준 한 줄', empty: !criterion, value: criterion ?? EMPTY },
    {
      key: 'recheck',
      label: '다음 재확인',
      empty: !recheck,
      value: recheck ? `${recheck.date} · ${recheck.days}일 뒤` : EMPTY,
    },
  ]
  return (
    <section className={styles.summaryCard} aria-labelledby="loop-summary-title" data-testid="loop-summary">
      <h3 id="loop-summary-title" className={`${styles.summaryTitle} break-keep`}>이 문항에서 얻은 것</h3>
      <dl className={styles.summaryList}>
        {rows.map((r, i) => (
          <div key={r.key} data-testid={`loop-summary-${r.key}`} data-empty={r.empty}>
            <dt className="break-keep"><span aria-hidden>{i + 1}</span> {r.label}</dt>
            <dd className="break-keep">{r.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
