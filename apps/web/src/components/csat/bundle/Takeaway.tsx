'use client'

// apps/web/src/components/csat/bundle/Takeaway.tsx
//
// **가져갈 한 줄**(지시문 6 §5) — 문항의 마지막 장면. 한 줄을 보여 주지 않고 채우게 한다:
//   핵심 낱말 두 곳이 비어 있고, 낱말 조각을 골라 넣는다. 틀린 조각은 되돌아오고 자막이 왜 아닌지 한 문장 말한다(정오 색 · 벌점 없음).
//   한 줄은 두 줄(본질 · 방법)로 놓이고, 다 채우면 자막이 한 줄을 글자 그대로 말한 뒤 이번 문항 · 내가 걸린 곳 · 단, · 「오답은 이 물음으로」가 열린다
//   (가져갈 한 줄 = 본질 · 방법 · 단, · 물음 네 줄 — INBOX 18:15 ⓐ3). 채우기는 본질 · 방법에서만.
// `recall` — 다음 문항 시작: 여는 말이 한 줄을 다시 말해 주지 않고 학습자가 먼저 떠올려 고른다(같은 채우기, 한 곳만 · 사례 없음).
// 채우기는 숙달로 세지 않는다 — 기록에 남기지 않고 분석 이벤트(`take` · `recall`)만 보낸다.

import { useRef, useState } from 'react'

import { track } from '@/lib/analytics/client'
import { hashTag } from '@/lib/csat/dissect'
import { persistPrinciple } from '@/lib/csat/principle-save'
import { updateDissectionRecord } from '@/lib/csat/session/store'
import { lineParts, takeawayTagSeed, type Takeaway } from '@/lib/csat/takeaway-core'

import { Stage, useReducedMotion } from './Scenes'
import styles from './scenes.module.css'
import ui from './bundle.module.css'

export interface TakeawayCase {
  itemId: string
  /** 이번 문항에서 한 줄이 나타난 사례 한 문장(묶음 자료의 cue) */
  cue: string
  /** 내가 걸린 곳 — 고른 오답의 비튼 방식 · 함정 계열. 맞혔으면 null */
  trap: { how: string | null; name: string | null } | null
}

const START = {
  full: '자, 설명은 끝났어요. 이 문제에서 뭘 들고 나간다? 빈 곳을 채워 봐요.',
  recall: '시작 전에, 지난 문항에서 들고 나온 한 줄. 빈 곳을 먼저 떠올려 골라 봐요.',
}
const OTHER_HOLE = '그 말도 이 한 줄에 들어가요. 지금 빈 곳은 다른 자리예요.'

/** 낱말 조각 순서 — 정답 조각이 늘 같은 자리에 오지 않게 틀린 조각 사이에 섞는다(고정 순서 · 무작위 없음) */
export function bankOf(t: Takeaway, open: readonly number[]): string[] {
  const fill = t.fill
  if (!fill) return []
  const right = open.map((n) => fill.holes[n])
  const wrong = fill.decoys.map((d) => d.text)
  const out: string[] = []
  const len = Math.max(right.length, wrong.length)
  for (let i = 0; i < len; i++) {
    if (wrong[i] != null) out.push(wrong[i])
    if (right[right.length - 1 - i] != null) out.push(right[right.length - 1 - i])
  }
  return out
}

export function TakeawayScene({ typeId, takeaway, mode, itemCase, onDone, onSkip }: { typeId: string; /** 한 줄 자료 — 공개 뒤 reveal.ledger.takeaway(#16 · 판단 전 조각에 싣지 않는다) */ takeaway: Takeaway | null | undefined; mode: 'full' | 'recall'; itemCase?: TakeawayCase; onDone: () => void; onSkip?: () => void }) {
  const t = takeaway ?? null
  if (!t) return null
  return <TakeawayBody t={t} typeId={typeId} mode={mode} itemCase={itemCase} onDone={onDone} onSkip={onSkip} />
}

function TakeawayBody({ t, typeId, mode, itemCase, onDone, onSkip }: { t: Takeaway; typeId: string; mode: 'full' | 'recall'; itemCase?: TakeawayCase; onDone: () => void; onSkip?: () => void }) {
  const still = useReducedMotion()
  // 비울 곳 — 전체 장면은 두 곳, 떠올리기는 한 곳(첫 핵심 낱말)
  const open = t.fill ? (mode === 'recall' ? [0] : [0, 1]) : []
  const [n, setN] = useState(0)
  const [no, setNo] = useState<string | null>(null)
  const [caption, setCaption] = useState(t.fill ? START[mode] : `${t.line}`)
  const [saved, setSaved] = useState(false)
  const [saveFailed, setSaveFailed] = useState(false)
  const saving = useRef(false)
  const holeRefs = useRef<Record<number, HTMLSpanElement | null>>({})
  const done = n >= open.length
  const bank = t.fill ? bankOf(t, open) : []
  const used = new Set(open.slice(0, n).map((k) => t.fill!.holes[k]))

  const pick = (text: string, el: HTMLButtonElement) => {
    if (done || !t.fill) return
    const want = t.fill.holes[open[n]]
    if (text !== want) {
      setNo(text)
      const decoy = t.fill.decoys.find((d) => d.text === text)
      setCaption(decoy?.why ?? OTHER_HOLE)
      return
    }
    const from = el.getBoundingClientRect()
    const next = n + 1
    setN(next)
    setNo(null)
    if (next >= open.length) {
      // 다 채운 뒤에 한 줄을 글자 그대로 말한다
      setCaption(t.line)
      track({ name: 'csat_bundle_step', props: { step: mode === 'recall' ? 'recall' : 'take', path: 'none', item: -1, hit: null } })
    } else {
      setCaption(`좋아요. 남은 빈 곳 하나 더.`)
    }
    // 조각이 빈 곳으로 날아간다(모션 줄이기면 바로 놓인다)
    if (!still) {
      requestAnimationFrame(() => {
        const hole = holeRefs.current[open[n]]
        if (!hole || typeof hole.animate !== 'function') return
        const to = hole.getBoundingClientRect()
        hole.animate([{ transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(.7)` }, { transform: 'none' }], { duration: 600, easing: 'cubic-bezier(.2,.8,.2,1)' })
      })
    }
  }

  const save = () => {
    if (saved || !itemCase) return
    const tag = hashTag(takeawayTagSeed(typeId, t))
    void persistPrinciple({
      pending: saving,
      save: () =>
        updateDissectionRecord((r) => {
          const prev = r.formulas.find((f) => f.tag === tag)
          const next = {
            ...(prev ?? {}),
            tag,
            text: t.line,
            type: typeId,
            sources: [...new Set([...(prev?.sources ?? []), itemCase.itemId])],
            conditions: prev?.conditions ?? '',
            limit: t.but,
            from: 'theater' as const,
            cases: { ...(prev?.cases ?? {}), [itemCase.itemId]: itemCase.cue },
          }
          return { ...r, formulas: [...r.formulas.filter((x) => x.tag !== tag), next], updatedAt: Date.now() }
        }),
      onSaved: () => {
        setSaved(true)
        setSaveFailed(false)
        track({ name: 'csat_principle_saved', props: { from: 'theater' } })
      },
      onFailed: () => setSaveFailed(true),
    })
  }

  const partsOf = (text: string) => (t.fill ? lineParts(text, t.fill.holes, open) : [{ kind: 'text' as const, text }])
  const rows = [
    { k: 'core', parts: partsOf(t.core) },
    { k: 'method', parts: partsOf(t.method) },
  ]
  const trapText = itemCase?.trap ? [itemCase.trap.how, itemCase.trap.name ? `(${itemCase.trap.name})` : null].filter(Boolean).join(' ') : ''
  return (
    <div className={ui.panel} data-testid={mode === 'recall' ? 'bundle-recall' : 'bundle-take'} data-done={done}>
      <Stage testId="bundle-take-scene" label={mode === 'recall' ? '한 줄 떠올리기' : '가져갈 한 줄'} caption={caption} data={{ mode, done }}>
        <div className={styles.take}>
          <p className={`${styles.takeAsk} break-keep`}>{mode === 'recall' ? '지난 문항에서 들고 나온 한 줄 — 빈 곳을 채우세요.' : t.fill ? '이 문항에서 들고 나갈 것. 빈 곳을 채워 직접 완성하세요.' : '이 문항에서 들고 나갈 한 줄이에요.'}</p>
          <p className={`${styles.takeLine} break-keep`} data-testid="bundle-take-line">
            {rows.map((row, r) => (
              <span key={row.k} className="block" data-k={row.k}>
                {r > 0 ? <span className="sr-only"> </span> : null}
                {row.parts.map((p, i) => {
              if (p.kind === 'text') return <span key={i}>{p.text}</span>
              const k = open.indexOf(p.n)
              const filled = k < n
              return (
                <span
                  key={i}
                  ref={(el) => {
                    holeRefs.current[p.n] = el
                  }}
                  className={styles.hole}
                  data-now={!filled && k === n}
                  data-filled={filled}
                  aria-label={filled ? undefined : `빈 곳 ${k + 1}`}
                >
                  {filled ? p.text : ''}
                </span>
              )
                })}
              </span>
            ))}
          </p>
          {!done ? (
            <div className={styles.bank} role="group" aria-label="낱말 조각" data-testid="bundle-take-bank">
              {bank.map((text) => (
                <button key={text} type="button" data-testid={`bundle-take-piece-${text}`} disabled={used.has(text)} data-no={no === text} onAnimationEnd={() => setNo(null)} onClick={(e) => pick(text, e.currentTarget)}>
                  {text}
                </button>
              ))}
            </div>
          ) : null}
          {done && mode === 'full' ? (
            <dl className={`${styles.cases} break-keep`} data-testid="bundle-take-cases">
              {itemCase?.cue ? (
                <div data-k="case">
                  <dt>이번 문항</dt>
                  <dd>{itemCase.cue}</dd>
                </div>
              ) : null}
              {trapText ? (
                <div data-k="trap">
                  <dt>내가 걸린 곳</dt>
                  <dd>{trapText}</dd>
                </div>
              ) : null}
              <div data-k="but">
                <dt>단,</dt>
                <dd>{t.but}</dd>
              </div>
              <div data-k="ask">
                <dt>오답은 이 물음으로</dt>
                <dd>{t.ask}</dd>
              </div>
            </dl>
          ) : null}
        </div>
      </Stage>
      {saveFailed ? <p className={`${ui.hint} break-keep`} role="alert">이 기기에 저장하지 못했어요. 다시 눌러 주세요.</p> : null}
      <div className={ui.actions}>
        {done ? (
          <>
            {mode === 'full' && itemCase ? (
              saved ? (
                <span className={`${ui.hint} break-keep`} role="status" data-testid="bundle-take-saved">내 기준에 넣었어요.</span>
              ) : (
                <button type="button" className={ui.quiet} onClick={save} data-testid="bundle-take-save">
                  내 기준에 넣기
                </button>
              )
            ) : null}
            <button type="button" className={ui.primary} onClick={onDone} data-testid={mode === 'recall' ? 'bundle-recall-go' : 'bundle-take-next'}>
              {mode === 'recall' ? '이 기준으로 풀기' : '다음'}
            </button>
          </>
        ) : onSkip ? (
          <button type="button" className={ui.link} onClick={onSkip} data-testid={mode === 'recall' ? 'bundle-recall-skip' : 'bundle-take-skip'}>
            {mode === 'recall' ? '떠올리지 않고 시작' : '채우지 않고 넘어가기'}
          </button>
        ) : null}
      </div>
    </div>
  )
}
