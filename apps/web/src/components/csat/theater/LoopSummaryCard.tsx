// apps/web/src/components/csat/theater/LoopSummaryCard.tsx
//
// 「이 문항에서 얻은 것」(B1 · CSAT_ANALYSIS_V2) — 한 바퀴의 보상 화면. 대조 · 기준 · 적용 뒤 끝에 선다.
// 기준 한 줄을 가장 크게(카드 하나) → 내가 끌린 까닭 한 문장 → 정답 근거 위치 · 다음 재확인 날 표지 → 다음 행동 단추 하나.
// 재료는 순수 함수 `loopSummary`(lib/csat/attempts/loop-summary.ts)가 만든다 — 정답 여부는 제출 응답(judged)에서만 온다.
import Link from 'next/link'

import type { LoopSummary } from '@/lib/csat/attempts/loop-summary'
import { CIRCLED } from '@/lib/csat/theater'

import styles from './loop-summary.module.css'

const EMPTY = '아직 없음'

export interface LoopSummaryNext {
  href: string
  label: string
  /** pair = 같은 설계 짝 · type = 같은 유형 · wrong = 오답 목록 다음 · home = 기출 홈 */
  kind: 'pair' | 'type' | 'wrong' | 'home'
}

/** 다음 행동 하나 — 같은 설계(또는 유형)의 다른 문항 → 오답 목록 다음 문항 → 기출 홈 */
export function pickLoopNext(o: { apply: { href: string; kind: 'pair' | 'type' } | null; wrongNextHref?: string | null }): LoopSummaryNext {
  if (o.apply) return { href: o.apply.href, kind: o.apply.kind, label: o.apply.kind === 'pair' ? '같은 설계의 다른 문항으로 →' : '같은 유형의 다른 문항으로 →' }
  if (o.wrongNextHref) return { href: o.wrongNextHref, kind: 'wrong', label: '오답 목록의 다음 문항으로 →' }
  return { href: '/csat', kind: 'home', label: '기출 홈으로 →' }
}

/** 동그라미 번호 뒤 목적격 조사 — ①③⑥⑦⑧ 은 받침(일·삼·육·칠·팔) */
const objParticle = (n: number) => ([1, 3, 6, 7, 8].includes(n) ? '을' : '를')

/**
 * criterionEmpty = 기준 자료 자체가 없을 때 「아직 없음」 대신 둘 것(까닭 한 줄 + 보조 행동 · LoopEmpty)
 * onKeepCriterion = 담지 않은 기준을 그 자리에서 담는 보조 단추(검정은 다음 행동 하나 그대로) · next = 검정 단추 하나 · children = 그 아래 옅은 길
 */
export function LoopSummaryCard({ summary, criterionEmpty, onKeepCriterion, keeping, next, children }: {
  summary: LoopSummary
  criterionEmpty?: React.ReactNode
  onKeepCriterion?: (() => void) | null
  keeping?: boolean
  next?: LoopSummaryNext | null
  children?: React.ReactNode
}) {
  const { why, where, criterion, criterionKept, recheck } = summary
  return (
    <section className={styles.card} aria-labelledby="loop-summary-title" data-testid="loop-summary">
      <h3 id="loop-summary-title" className={`${styles.title} break-keep`} tabIndex={-1} data-loop-head>이 문항에서 얻은 것</h3>

      <div className={styles.criterion} data-testid="loop-summary-criterion" data-empty={!criterion} data-kept={criterion ? criterionKept : undefined}>
        <span className={`${styles.criterionLabel} break-keep`}>{criterion && !criterionKept ? '이 문항의 기준' : '기준 한 줄'}</span>
        {criterion ? <p className={`${styles.criterionText} break-keep`}>{criterion}</p> : <div className="break-keep">{criterionEmpty ?? EMPTY}</div>}
        {criterion && !criterionKept && onKeepCriterion ? (
          <button type="button" className={styles.keep} onClick={onKeepCriterion} disabled={keeping} data-testid="loop-summary-keep">내 기준에 담기</button>
        ) : null}
      </div>

      <div className={`${styles.why} break-keep`} data-testid="loop-summary-why" data-empty={!why}>
        <span className={styles.whyLabel}>{why && !why.correct ? '내가 끌린 까닭' : '내가 고른 답'}</span>
        {why ? (
          why.correct || !why.short ? (
            <p className={styles.whyLine}><b>{CIRCLED[why.choice]}</b> {why.correct ? '— 정답이었어요' : '— 오답이었어요'}</p>
          ) : (
            <>
              <p className={styles.whyLine}><b>{CIRCLED[why.choice]}</b>{objParticle(why.choice)} 고른 까닭: {why.short}</p>
              {why.line && why.line !== why.short ? (
                <details className={styles.whyMore} data-testid="loop-summary-why-more">
                  <summary>자세히</summary>
                  <p>{why.line}</p>
                </details>
              ) : null}
            </>
          )
        ) : <p className={styles.whyLine}>{EMPTY}</p>}
      </div>

      <ul className={styles.facts} aria-label="근거와 다음 재확인">
        <li className={`${styles.fact} break-keep`} data-testid="loop-summary-where" data-empty={!where}>
          <span className={styles.evidenceMark} aria-hidden />
          정답 근거 — {where ?? EMPTY}
        </li>
        <li className={`${styles.fact} break-keep`} data-testid="loop-summary-recheck" data-empty={!recheck}>
          다음 재확인 {recheck ? <><b>{recheck.date}</b> <span className={styles.dateMark}>· {recheck.days}일 뒤</span></> : EMPTY}
        </li>
      </ul>

      {next ? (
        <Link className={styles.next} href={next.href} data-testid="loop-summary-next" data-kind={next.kind}>{next.label}</Link>
      ) : null}
      {children ? <div className={styles.after} data-testid="loop-summary-after">{children}</div> : null}
    </section>
  )
}
