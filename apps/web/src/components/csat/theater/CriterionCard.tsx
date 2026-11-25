// apps/web/src/components/csat/theater/CriterionCard.tsx
'use client'
//
// 기준 카드(B3 · 설계서 §3-3) — 기준 한 줄 + 통하는/안 통하는 조건을 카드 한 장에 두고, 「내 말로 고쳐 쓰기」 뒤 담는다.
// 입력의 처음 값은 원문 그대로다(고치지 않고 담아도 된다). 저장은 호출부가 한다 — `onKeep(고쳐 쓴 글)`.
//   저장 규칙: `lib/csat/criteria/my-criteria.ts` 의 keepCriterion(원문과 같으면 `mine` 칸을 두지 않는다).
import Link from 'next/link'
import { useId, useState } from 'react'

import type { Criterion } from '@/lib/csat/attempts/criterion'
import { MINE_MAX } from '@/lib/csat/criteria/my-criteria'

import styles from './criterion-card.module.css'

export interface CriterionCardProps {
  criterion: Criterion
  /** 이미 담았는가 — 담은 뒤에는 입력을 닫고 「내 기준」 으로 가는 길을 보인다 */
  kept: boolean
  /** 담기 — 입력에 적힌 글(정리 전). 원문을 그대로 두었으면 원문이 온다 */
  onKeep: (text: string) => void
}

export function CriterionCard({ criterion, kept, onKeep }: CriterionCardProps) {
  const [text, setText] = useState(criterion.statement)
  const [boundary, setBoundary] = useState<'when' | 'limit'>(criterion.when.length ? 'when' : 'limit')
  const id = useId()
  const empty = !text.trim()
  // ⑮ 유형 공통 기준은 옅은 한 줄 — 문항별 기준(카드)과 모양을 가른다. 고쳐 쓰기 없이 그대로 담는다
  if (criterion.source === 'type') {
    return (
      <section className={styles.typeLine} aria-labelledby={`${id}-label`} data-testid="criterion-card" data-source="type">
        <p className="break-keep">
          <span id={`${id}-label`} className={styles.typeLabel} tabIndex={-1} data-loop-head>{criterion.label}</span> {criterion.statement}
        </p>
        <button type="button" className={styles.typeKeep} onClick={() => onKeep(criterion.statement)} disabled={kept} data-testid="criterion-keep">
          {kept ? '담았어요' : '담기'}
        </button>
        {kept ? <Link href="/csat/criteria" className={styles.typeLink} data-testid="criterion-kept-link">내 기준 모아 보기</Link> : null}
      </section>
    )
  }
  return (
    <section className={styles.card} aria-labelledby={`${id}-label`} data-testid="criterion-card" data-source={criterion.source}>
      <h3 id={`${id}-label`} className={styles.label} tabIndex={-1} data-loop-head>{criterion.label}</h3>
      <p className={`${styles.text} break-keep`}>{criterion.statement}</p>
      {criterion.when.length || criterion.whenNot.length ? (
        <div className={styles.boundary} data-testid="criterion-boundary" data-boundary={boundary}>
          <div className={styles.boundaryTabs} aria-label="기준의 적용 범위">
            {criterion.when.length ? <button type="button" aria-pressed={boundary==='when'} onClick={() => setBoundary('when')}>통하는 조건</button> : null}
            {criterion.whenNot.length ? <button type="button" aria-pressed={boundary==='limit'} onClick={() => setBoundary('limit')}>안 통하는 조건</button> : null}
          </div>
        <dl className={styles.when}>
          {criterion.when.length ? (
            <div hidden={boundary!=='when'}>
              <dt>통하는 조건</dt>
              <dd className="break-keep">{criterion.when.join(' · ')}</dd>
            </div>
          ) : null}
          {criterion.whenNot.length ? (
            <div hidden={boundary!=='limit'}>
              <dt>안 통하는 조건</dt>
              <dd className="break-keep">{criterion.whenNot.join(' · ')}</dd>
            </div>
          ) : null}
        </dl>
        </div>
      ) : null}
      <div className={styles.edit}>
        {kept ? null : (
          <>
            <label htmlFor={`${id}-mine`} className={`${styles.editLabel} break-keep`}>내 말로 고쳐 쓰기 — 다음 문항에서 떠올릴 말로</label>
            <textarea
              id={`${id}-mine`}
              className={`${styles.input} break-keep`}
              value={text}
              maxLength={MINE_MAX}
              onChange={(e) => setText(e.target.value)}
              data-testid="criterion-mine"
            />
          </>
        )}
        <div className={styles.row}>
          <button type="button" className={styles.keep} onClick={() => onKeep(text)} disabled={kept || empty} data-testid="criterion-keep">
            {kept ? '내 기준에 담았어요' : '내 기준에 담기'}
          </button>
          {kept ? (
            <p className={`${styles.note} break-keep`} data-testid="criterion-kept-where">
              <Link href="/csat/criteria" data-testid="criterion-kept-link">내 기준 모아 보기</Link>
            </p>
          ) : empty ? (
            <p className={`${styles.note} break-keep`}>한 줄 이상 적어야 담을 수 있어요.</p>
          ) : null}
        </div>
      </div>
    </section>
  )
}
