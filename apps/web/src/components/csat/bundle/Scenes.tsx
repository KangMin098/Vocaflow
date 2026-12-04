'use client'

// apps/web/src/components/csat/bundle/Scenes.tsx
//
// 묶음의 핵심 장면 셋 — 글을 읽지 않아도 「무엇이 무엇으로 옮겨졌나」가 보이게.
//   (가) AnswerScene   근거 조각이 떠올라 정답 선지 쪽 자리에 한 박자씩 맞물린다.
//                      빈칸은 틀(cannot be · But)이 선지 위에 씌워져 방향이 뒤집히고, 삽입은 앞 고리 · 뒤 고리가 차례로 걸린다.
//   (나) LureScene     지문 조각이 선지로 가다가 바뀌는 부분만 갈라져 다른 말이 된다 — 그대로인 부분은 실선, 바뀐 부분은 점선.
//                      함정 이름표는 움직임이 끝난 뒤에 붙는다.
//   (다) ContrastOverlay 두 문항의 역할 지도를 나란히 두었다가 겹친다 — 같은 역할은 한 줄로 합쳐지고 다른 것은 갈라져 남는다.
// 박자는 강의 큐(onCue)가 오면 그 순간에, 없으면 스스로 한 박자씩 — 번호(1 · 2 · 3)가 순서를 글 없이 알린다.
// 모션 줄이기: 처음부터 모든 박자가 놓인 정지 그림(조각이 제자리에서 선으로 이어진다). 색만으로 전달하지 않는다(실선 · 점선 · 화살 방향 · 글).

import { useEffect, useState } from 'react'

import { CIRCLED_N, overlaySpine, type BundlePair, type ContrastReveal, type ItemReveal, type LurePair } from '@/lib/csat/bundles/model'

import styles from './scenes.module.css'

const BEAT_MS = 900
const circled = (n: number | null | undefined) => (n != null ? CIRCLED_N[n] ?? String(n) : '')

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false)
  useEffect(() => {
    const mq = typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null
    if (!mq) return
    setReduced(mq.matches)
    const on = (e: MediaQueryListEvent) => setReduced(e.matches)
    mq.addEventListener?.('change', on)
    return () => mq.removeEventListener?.('change', on)
  }, [])
  return reduced
}

/** 지금 몇 박자까지 놓였나 — 외부 박자(강의 큐)가 있으면 그것, 없으면 스스로 한 박자씩. 모션 줄이기면 전부 */
export function useBeats(n: number, external?: number | null): number {
  const reduced = useReducedMotion()
  const [own, setOwn] = useState(0)
  useEffect(() => {
    if (reduced || n === 0) return
    setOwn(0)
    let k = 0
    let t: ReturnType<typeof setTimeout>
    const next = () => {
      k++
      setOwn(k)
      if (k < n) t = setTimeout(next, BEAT_MS)
    }
    t = setTimeout(next, 350)
    return () => clearTimeout(t)
  }, [n, reduced])
  if (reduced) return n
  return external != null ? Math.min(n, Math.max(external, 0)) : own
}

/** 강의 큐 → 박자: 변환 조각의 큐를 짝 수만큼 고르게 나눈다(첫 큐에서 첫 박자) */
export function beatOfCue(index: number, total: number, pairs: number): number {
  if (pairs <= 0 || total <= 0) return 0
  return Math.min(pairs, Math.floor((index * pairs) / total) + 1)
}

// ── (가) 근거 → 정답 ─────────────────────────────────────────────────

function Beat({ n, on }: { n: number; on: boolean }) {
  return (
    <span className={styles.beat} data-on={on} aria-hidden="true">
      {n}
    </span>
  )
}

/** 지문 조각이 떠올라 선지 쪽 자리에 맞물린다 */
function MoveRow({ pair, n, on }: { pair: BundlePair; n: number; on: boolean }) {
  return (
    <li className={styles.move} data-on={on} aria-label={`${n}. ${pair.k}: 지문의 「${pair.from}」 → 선지의 「${pair.to}」`}>
      <Beat n={n} on={on} />
      <span className={styles.src}>
        <span className={styles.srcBar} aria-hidden="true" />
        <span className={`${styles.frag} break-keep`} lang={/[a-z]/i.test(pair.from) && !/[가-힣]/.test(pair.from) ? 'en' : undefined}>
          {pair.from}
        </span>
      </span>
      <span className={styles.track} aria-hidden="true">
        <span className={styles.trackLine} />
        {on ? <span className={styles.ghost}>{pair.from}</span> : null}
      </span>
      <span className={styles.socket}>
        <small className={styles.slotName}>{pair.k}</small>
        <span className={`${styles.frag} ${styles.to} break-keep`}>{pair.to}</span>
      </span>
    </li>
  )
}

/** 빈칸 — 틀이 선지 조각 위에 씌워지면 화살이 뒤집혀 지문 쪽 화살과 나란해진다 */
function FlipRow({ pair, n, on }: { pair: BundlePair; n: number; on: boolean }) {
  return (
    <li className={styles.flip} data-on={on} aria-label={`${n}. 「${pair.to}」 위에 ${pair.lid} 이(가) 씌워지면 방향이 뒤집혀 「${pair.from}」 과 같은 쪽을 향한다`}>
      <Beat n={n} on={on} />
      <span className={styles.flipLanes}>
        <span className={styles.flipLane} data-lane="fixed">
          <span className={styles.arrow} aria-hidden="true">→</span>
          <span className={`${styles.frag} break-keep`}>{pair.from}</span>
        </span>
        <span className={styles.flipLane} data-lane="lid">
          <span className={styles.lid} lang="en">{pair.lid}</span>
          <span className={styles.arrow} data-flip={on} aria-hidden="true">←</span>
          <span className={`${styles.frag} ${styles.to} break-keep`}>{pair.to}</span>
        </span>
      </span>
      <span className={styles.flipMatch} aria-hidden="true">{on ? '⇉' : '⇄'}</span>
    </li>
  )
}

/** 삽입 — 주어진 문장이 앞을 받는 고리와 뒤가 받아 가는 고리, 두 방향이 각각 걸린다 */
function HookRow({ back, fwd, beatBack, beatFwd, shown }: { back?: BundlePair; fwd?: BundlePair; beatBack: number; beatFwd: number; shown: number }) {
  const onB = shown >= beatBack
  const onF = shown >= beatFwd
  return (
    <li className={styles.hooks}>
      {back ? (
        <>
          <span className={styles.hookBlock} data-at="prev">
            <small>앞 문장</small>
            <span className={`${styles.frag} break-keep`}>{back.to}</span>
          </span>
          <span className={styles.hook} data-on={onB} data-dir="back" aria-label={`${beatBack}. 앞 고리: 주어진 문장의 「${back.from}」 이 앞 문장의 「${back.to}」 를 받는다`}>
            <Beat n={beatBack} on={onB} />
            <svg viewBox="0 0 64 28" aria-hidden="true"><path d="M60 14 H12 q-8 0 -8 8" /><circle cx="4" cy="24" r="3" /></svg>
          </span>
        </>
      ) : null}
      <span className={styles.hookBlock} data-at="given">
        <small>주어진 문장</small>
        {back ? <span className={`${styles.frag} break-keep`} data-end="back">{back.from}</span> : null}
        {fwd ? <span className={`${styles.frag} ${styles.to} break-keep`} data-end="fwd">{fwd.to}</span> : null}
      </span>
      {fwd ? (
        <>
          <span className={styles.hook} data-on={onF} data-dir="fwd" aria-label={`${beatFwd}. 뒤 고리: 뒤 문장의 「${fwd.from}」 이 주어진 문장의 「${fwd.to}」 를 받는다`}>
            <Beat n={beatFwd} on={onF} />
            <svg viewBox="0 0 64 28" aria-hidden="true"><path d="M4 14 H52 q8 0 8 8" /><circle cx="60" cy="24" r="3" /></svg>
          </span>
          <span className={styles.hookBlock} data-at="next">
            <small>뒤 문장</small>
            <span className={`${styles.frag} break-keep`}>{fwd.from}</span>
          </span>
        </>
      ) : null}
    </li>
  )
}

export function AnswerScene({ reveal, answer, beat = null }: { reveal: ItemReveal; answer: number | null; beat?: number | null }) {
  const pairs = reveal.pairs?.answer ?? []
  const back = pairs.find((p) => p.hook === 'back')
  const fwd = pairs.find((p) => p.hook === 'fwd')
  const lids = pairs.filter((p) => p.lid && !p.hook)
  const rest = pairs.filter((p) => !p.lid && !p.hook)
  const hookBeats = (back ? 1 : 0) + (fwd ? 1 : 0)
  const total = hookBeats + lids.length + rest.length
  const shown = useBeats(total, beat)
  const label = reveal.evidence.length ? reveal.roleLabels[reveal.roles[reveal.evidence[0]]] ?? '근거' : '근거'
  let n = hookBeats
  return (
    <figure className={styles.scene} data-testid="bundle-transform" data-beat={shown} data-total={total}>
      <figcaption className={styles.sceneHead}>
        <span className={`${styles.headSide} break-keep`}>
          <span className={styles.srcBar} aria-hidden="true" />
          지문 · {label}
        </span>
        <span className={styles.headArrow} aria-hidden="true" />
        <span className={styles.answerChip} data-testid="bundle-answer" data-lock={total > 0 && shown >= total}>
          정답 {circled(answer)}
        </span>
      </figcaption>
      {total > 0 ? (
        <ol className={styles.rows} aria-label="근거가 정답으로 옮겨진 순서">
          {back || fwd ? <HookRow back={back} fwd={fwd} beatBack={1} beatFwd={back ? 2 : 1} shown={shown} /> : null}
          {lids.map((p) => {
            n++
            return <FlipRow key={`l${n}`} pair={p} n={n} on={shown >= n} />
          })}
          {rest.map((p) => {
            n++
            return <MoveRow key={`m${n}`} pair={p} n={n} on={shown >= n} />
          })}
        </ol>
      ) : null}
    </figure>
  )
}

// ── (나) 오답이 근거에서 어긋나는 순간 ───────────────────────────────

function LureRow({ pair }: { pair: LurePair }) {
  return (
    <li className={styles.lureRow} aria-label={`${pair.keep ? `「${pair.keep}」 은 그대로, ` : ''}「${pair.from}」 이 「${pair.to}」 로 바뀌었다 — ${pair.kind}`}>
      <span className={styles.lureSide} data-side="passage">
        {pair.keep ? <span className={`${styles.frag} ${styles.keep} break-keep`}>{pair.keep}</span> : null}
        <span className={`${styles.frag} break-keep`} data-part="from">{pair.from}</span>
      </span>
      <span className={styles.lureTrack} aria-hidden="true">
        <span className={styles.stay} />
        <span className={styles.split} />
        <span className={styles.lureGhost} data-part="keep" />
        <span className={styles.lureGhost} data-part="from" />
      </span>
      <span className={styles.lureSide} data-side="choice">
        {pair.keep ? <span className={`${styles.frag} ${styles.keep} break-keep`}>{pair.keep}</span> : null}
        <span className={`${styles.frag} ${styles.changed} break-keep`} data-part="to">{pair.to}</span>
      </span>
    </li>
  )
}

export function LureScene({ choice, pairs, trap, how, size }: { choice: number; pairs: LurePair[]; trap?: string; how?: string; size: 'big' | 'small' }) {
  return (
    <figure className={styles.lure} data-size={size} data-testid={`bundle-lure-scene-${choice}`}>
      <div className={styles.lureHead}>
        <span className={styles.lureSideName}>지문</span>
        <span className={styles.lureChoice}>선지 {circled(choice)}</span>
      </div>
      <ol className={styles.rows}>
        {pairs.map((p, i) => (
          <LureRow key={i} pair={p} />
        ))}
      </ol>
      <figcaption className={styles.lureTags}>
        {[...new Set(pairs.map((p) => p.kind))].map((k) => (
          <span key={k} className={`${styles.kindTag} break-keep`}>
            {k}
          </span>
        ))}
        {trap ? (
          <span className={styles.trapTag} data-testid={size === 'big' ? 'bundle-trap-name' : undefined}>
            {trap}
          </span>
        ) : null}
        {how ? (
          <span className={`${styles.how} break-keep`} data-testid={size === 'big' ? 'bundle-lure-how' : undefined}>
            {circled(choice)}는 {how}.
          </span>
        ) : null}
      </figcaption>
    </figure>
  )
}

/** 고른 오답은 크게, 나머지 오답은 눌렀을 때 작게 */
export function LureSet({ reveal, chosen, traps, withOthers = true }: { reveal: ItemReveal; chosen: number | null; traps: Record<string, string>; withOthers?: boolean }) {
  const lures = reveal.pairs?.lures ?? {}
  const others = !withOthers ? [] : Object.keys(lures)
    .map(Number)
    .filter((n) => n !== chosen && lures[String(n)]?.length)
    .sort((a, b) => a - b)
  const [open, setOpen] = useState<number | null>(null)
  const big = chosen != null && lures[String(chosen)]?.length ? chosen : null
  return (
    <div className={styles.lureSet}>
      {big != null ? <LureScene choice={big} pairs={lures[String(big)]} trap={traps[String(big)]} how={reveal.lureHow[String(big)]} size="big" /> : null}
      {others.length ? (
        <div className={styles.otherLures} role="group" aria-label="다른 오답이 어긋난 자리">
          {others.map((n) => (
            <button key={n} type="button" className={styles.otherBtn} aria-expanded={open === n} onClick={() => setOpen((o) => (o === n ? null : n))} data-testid={`bundle-lure-other-${n}`}>
              {circled(n)}
              <span className="break-keep">어긋난 곳</span>
            </button>
          ))}
        </div>
      ) : null}
      {open != null && lures[String(open)] ? <LureScene key={open} choice={open} pairs={lures[String(open)]} trap={traps[String(open)]} size="small" /> : null}
    </div>
  )
}

// ── (다) 두 문항이 겹치는 순간 ───────────────────────────────────────

export function ContrastOverlay({ data, labels, overlaid }: { data: ContrastReveal; labels: Record<string, string>; overlaid: boolean }) {
  const [A, B] = data.maps
  if (!A || !B) return null
  const rows = overlaySpine(A.roles, B.roles)
  const marks = data.contrast.marks ?? []
  const evidenceRole = A.roles[A.evidence[0]] ?? B.roles[B.evidence[0]]
  const nameOf = (r: string) => data.roleLabels[r] ?? r
  const nameA = labels[A.itemId] ?? A.itemId
  const nameB = labels[B.itemId] ?? B.itemId
  const markAt = (item: string, at: number[] | null) => (at ? marks.filter((m) => m.item === item && at.includes(m.at)) : [])
  const cell = (side: 'a' | 'b', at: number[] | null, map: typeof A, row: (typeof rows)[number]) => {
    if (!at) return <span className={styles.cell} data-side={side} data-empty="true" aria-hidden="true" />
    const key = at.some((i) => map.evidence.includes(i))
    const pins = markAt(map.itemId, at)
    return (
      <span className={styles.cell} data-side={side} data-key={key} data-role={row.role}>
        <span className={`${styles.cellName} break-keep`}>{nameOf(row.role)}</span>
        <span className={styles.ticks} aria-hidden="true">
          {at.map((i) => (
            <span key={i} data-key={map.evidence.includes(i)} />
          ))}
        </span>
        {key && row.role === evidenceRole && map.frame ? <span className={`${styles.frame} break-keep`}>{map.frame}</span> : null}
        {pins.map((m) => (
          <span key={`${m.item}-${m.at}`} className={`${styles.pin} break-keep`} data-testid="bundle-break-mark">
            <span aria-hidden="true">↯</span> {m.note}
          </span>
        ))}
      </span>
    )
  }
  return (
    <figure className={styles.overlay} data-overlaid={overlaid} data-testid="bundle-overlay" aria-label={`${nameA} 과 ${nameB} 의 문장 역할 겹치기`}>
      <div className={styles.overlayHead}>
        <span className="break-keep">{nameA}</span>
        <span aria-hidden="true" />
        <span className="break-keep">{nameB}</span>
      </div>
      <ol className={styles.spine}>
        {rows.map((r, i) => {
          const both = r.a != null && r.b != null
          const frameSplit = both && r.role === evidenceRole && A.frame && B.frame && A.frame !== B.frame
          const state = !both ? 'split' : frameSplit ? 'differ' : 'merge'
          return (
            <li key={i} className={styles.spineRow} data-state={state} aria-label={both ? (frameSplit ? `${nameOf(r.role)} — 두 문항 모두, 다만 ${A.frame} 대 ${B.frame}` : `${nameOf(r.role)} — 두 문항 같음`) : `${nameOf(r.role)} — ${r.a ? nameA : nameB} 에만`}>
              {cell('a', r.a, A, r)}
              <span className={styles.seam} aria-hidden="true">{overlaid ? (state === 'merge' ? '' : state === 'differ' ? '≠' : '') : ''}</span>
              {cell('b', r.b, B, r)}
            </li>
          )
        })}
      </ol>
    </figure>
  )
}
