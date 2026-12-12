// apps/web/src/components/csat/theater/ProcessReveal.tsx
//
// PROCESS_V2 공개 뒤 장면 두 조각 — 제출(또는 해설 보기)로 정답 자료가 온 **뒤에만** 그린다.
//   · PickVsEvidence: 「내가 짚은 곳 ↔ 근거 자리」 나란히(§1 · §6). 점수 · 비율 · 맞음 표시 없이 번호만 나란히 둔다.
//   · FitOutBand: fit = 조건 밖 문항의 띠(§3) — 깃발 + 돌아갈 뿌리. 오류 안내(회색)와 다른 모양.
//   지문 글자는 싣지 않는다(문장 번호만 · D15).
import type { FitOut } from '@/lib/csat/method/fit-out'

import styles from './process.module.css'

const nums = (xs: readonly number[]) => (xs.length ? xs.map((x) => `${x + 1}번째`).join(' · ') : null)

export function PickVsEvidence({ mine, evidence }: { mine: readonly number[]; evidence: readonly number[] }) {
  if (!evidence.length && !mine.length) return null
  const shared = mine.filter((x) => evidence.includes(x))
  return (
    <figure className={styles.compare} data-testid="process-compare" aria-label="내가 짚은 곳과 근거 자리">
      <div className={styles.compareCol} data-testid="process-compare-mine">
        <small>내가 짚은 곳</small>
        <b className="break-keep">{nums(mine) ?? '짚은 문장 없음'}</b>
      </div>
      <span className={styles.compareArrow} aria-hidden="true">↔</span>
      <div className={styles.compareCol} data-testid="process-compare-evidence">
        <small>근거 자리</small>
        <b className="break-keep">{nums(evidence) ?? '근거 자리 없음'}</b>
      </div>
      {shared.length ? (
        <figcaption className="break-keep" data-testid="process-compare-shared">겹친 문장: {nums(shared)}</figcaption>
      ) : (
        <figcaption className="break-keep">두 줄의 번호를 문제지에서 견주어 보세요.</figcaption>
      )}
    </figure>
  )
}

export function FitOutBand({ fit }: { fit: FitOut | null }) {
  if (!fit) return null
  return (
    <aside className={styles.fitOut} data-testid="process-fit-out" data-root={fit.root} aria-label="기준의 조건 밖 문항">
      <p className="break-keep"><span aria-hidden="true">⚑ </span><b>이 문항은 기준의 조건 밖이에요</b></p>
      <p className="break-keep">돌아갈 뿌리 ▸ {fit.root} {fit.rootLabel}</p>
    </aside>
  )
}

/** 제출 전 · 답을 하나 고른 뒤 — 유형 원장의 오답 거르는 물음 두 줄(어느 선지든 같은 물음 · 정답 비노출) */
export function LureAsks({ asks, choiceLabel }: { asks: readonly string[]; choiceLabel: string }) {
  if (!asks.length) return null
  return (
    <div className={styles.lureAsks} data-testid="judge-lure-asks" role="note" aria-label="오답 거르는 물음">
      <p className="break-keep"><b>오답 거르는 물음</b> — 고른 {choiceLabel}에 대어 보세요</p>
      <ol>
        {asks.map((a, i) => (
          <li key={i} className="break-keep" data-testid={`judge-lure-ask-${i}`}>{a}</li>
        ))}
      </ol>
    </div>
  )
}
