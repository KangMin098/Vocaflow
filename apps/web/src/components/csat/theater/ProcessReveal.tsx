// apps/web/src/components/csat/theater/ProcessReveal.tsx
//
// PROCESS_V2 공개 뒤 장면 두 조각 — 제출(또는 해설 보기)로 정답 자료가 온 **뒤에만** 그린다.
//   · PickVsEvidence: 「내가 짚은 곳 ↔ 근거 자리」 나란히(§1 · §6). 점수 · 비율 · 맞음 표시 없이 번호만 나란히 둔다.
//   · FitOutBand: fit = 조건 밖 문항의 띠(§3) — 깃발 + 돌아갈 뿌리. 오류 안내(회색)와 다른 모양.
//   지문 글자는 싣지 않는다(문장 번호만 · D15). 원문 줄은 학습자 기기 문제지에서 자른 것(`lines`)만 — 서버 응답에 없다.
//   · 각인 층(seq 12 A3): 문장 길이가 오면 두 줄을 선으로 잇고 근거 줄이 한 박자에 열린다(번호 나란히는 그대로 남긴다).
import { useEffect, useRef, useState } from 'react'

import type { FitOut } from '@/lib/csat/method/fit-out'

import styles from './process.module.css'

const nums = (xs: readonly number[]) => (xs.length ? xs.map((x) => `${x + 1}번째`).join(' · ') : null)

export function PickVsEvidence({ mine, evidence, sentences, lines = null }: { mine: readonly number[]; evidence: readonly number[]; /** 문장 길이(지도) — 오면 줄 그림(선 · 열리는 근거 줄)을 그린다 */ sentences?: readonly number[]; /** 기기 문제지 원문(번호별) — 근거 줄이 열릴 때 그 글자를 보인다 */ lines?: readonly (string | null)[] | null }) {
  if (!evidence.length && !mine.length) return null
  const shared = mine.filter((x) => evidence.includes(x))
  return (
    <figure className={styles.compare} data-testid="process-compare" aria-label="내가 짚은 곳과 근거 자리">
      {sentences?.length ? <CompareLines mine={mine} evidence={evidence} sentences={sentences} lines={lines} /> : null}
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

/** 줄 그림 — 내가 짚은 첫 줄에서 첫 근거 줄로 선을 긋고, 근거 줄은 열려 원문(있으면)을 보인다. 맞음 · 틀림 표시 없음 */
function CompareLines({ mine, evidence, sentences, lines }: { mine: readonly number[]; evidence: readonly number[]; sentences: readonly number[]; lines: readonly (string | null)[] | null }) {
  const box = useRef<HTMLOListElement>(null)
  const rows = useRef<(HTMLLIElement | null)[]>([])
  const [link, setLink] = useState<{ y1: number; y2: number } | null>(null)
  const from = mine.find((x) => !evidence.includes(x)) ?? null
  const to = evidence[0] ?? null
  useEffect(() => {
    const a = from != null ? rows.current[from] : null
    const b = to != null ? rows.current[to] : null
    const g = box.current
    if (!a || !b || !g) return
    const top = g.getBoundingClientRect().top
    const ra = a.getBoundingClientRect()
    const rb = b.getBoundingClientRect()
    setLink({ y1: ra.top - top + ra.height / 2, y2: rb.top - top + Math.min(rb.height / 2, 12) })
  }, [from, to])
  const most = Math.max(1, ...sentences)
  return (
    <ol ref={box} className={styles.cmpLines} aria-hidden="true" data-testid="process-compare-lines">
      {link ? (
        <svg className={styles.cmpLink} style={{ height: Math.max(link.y1, link.y2) + 8 }} data-testid="process-compare-link">
          <path className={styles.cmpLinkPath} d={`M18 ${link.y1}C0 ${link.y1} 0 ${link.y2} 18 ${link.y2}`} />
        </svg>
      ) : null}
      {sentences.map((chars, i) => {
        const isMine = mine.includes(i)
        const isEv = evidence.includes(i)
        const text = isEv ? lines?.[i] ?? null : null
        return (
          <li key={i} ref={(el) => { rows.current[i] = el }} className={styles.cmpRow} data-mine={isMine} data-evidence={isEv} data-testid={`process-compare-row-${i}`}>
            <span className={styles.cmpNo}>{i + 1}</span>
            {text ? <span className={styles.cmpText} lang="en">{text}</span> : <span className={styles.cmpBar} style={{ width: `${Math.max(10, Math.round((100 * chars) / most))}%` }} />}
            {isMine ? <span className={styles.cmpTag}>내가 짚은 곳</span> : isEv ? <span className={styles.cmpTag}>근거 자리</span> : null}
          </li>
        )
      })}
    </ol>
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
