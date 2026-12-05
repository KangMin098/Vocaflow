// apps/web/src/components/reading-lab/ReadingLabBoard.tsx
//
// 구문독해 동작판(지시함 3막 J) — 한 문장을 학습자가 직접 끊는다.
//   1) 낱말 사이 틈을 누르면 「/」가 서고 덩어리가 벌어진다(모션: 간격·색).
//   2) 「보기와 대 보기」 — 같은 자리·보기에만 있는 자리·내 자리만 있는 자리가 서로 다른 표시로 보인다.
//   3) 「덩어리 역할」 — 덩어리마다 하는 일(누가·어디·꾸밈 …)이 그 아래에 나타난다.
// 점수·정답률·숙달 기록은 없다(탐색/클릭의 숙달 산입 금지). 보기는 여러 끊기 중 하나라고 적는다.

'use client'

import { useEffect, useMemo, useState } from 'react'

import { track } from '@/lib/analytics/client'
import {
  ROLE_LABEL,
  chunkRole,
  chunksOf,
  compareBreaks,
  suggestBreaks,
  toggleBreak,
  wordsOf,
} from '@/lib/reading-lab/chunk'

export interface BoardSentence {
  text: string
  articleTitle: string
  readableFrom: number
}

const FOCUS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)]'

const BTN = `min-h-[44px] rounded-full border border-[var(--bd)] px-4 text-sm text-[var(--t1)] transition-colors hover:bg-[var(--bg2)] disabled:opacity-40 ${FOCUS}`

type GapMark = 'none' | 'mine' | 'same' | 'onlySuggested' | 'onlyMine'

export function ReadingLabBoard({ sentences }: { sentences: BoardSentence[] }) {
  const [index, setIndex] = useState(0)
  const [breaks, setBreaks] = useState<number[]>([])
  const [compared, setCompared] = useState(false)
  const [roles, setRoles] = useState(false)

  const current = sentences[index]!
  const words = useMemo(() => wordsOf(current.text), [current.text])
  const suggested = useMemo(() => suggestBreaks(words), [words])
  const cmp = useMemo(() => compareBreaks(breaks, suggested), [breaks, suggested])
  const shownBreaks = compared ? [...new Set([...breaks, ...suggested])] : breaks
  const chunks = useMemo(() => chunksOf(words, breaks), [words, breaks])

  useEffect(() => {
    track({ name: 'reading_lab_viewed', props: { sentences: sentences.length } })
  }, [sentences.length])

  function gapMark(at: number): GapMark {
    if (!compared) return breaks.includes(at) ? 'mine' : 'none'
    if (cmp.same.includes(at)) return 'same'
    if (cmp.onlySuggested.includes(at)) return 'onlySuggested'
    if (cmp.onlyMine.includes(at)) return 'onlyMine'
    return 'none'
  }

  function onGap(at: number) {
    const on = !breaks.includes(at)
    const next = toggleBreak(breaks, at, words.length)
    setBreaks(next)
    setCompared(false)
    track({ name: 'reading_lab_action', props: { action: on ? 'slash' : 'unslash', chunks: next.length + 1 } })
  }

  function onNext() {
    setIndex((i) => (i + 1) % sentences.length)
    setBreaks([])
    setCompared(false)
    setRoles(false)
    track({ name: 'reading_lab_action', props: { action: 'next', chunks: breaks.length + 1 } })
  }

  // 덩어리 시작 위치 — 역할 표시를 덩어리 단위로 붙이기 위해
  const starts = chunks.reduce<number[]>((acc, c, i) => [...acc, i === 0 ? 0 : acc[i - 1]! + chunks[i - 1]!.length], [])

  return (
    <section aria-label="끊어 읽기 동작판" className="mx-auto w-full max-w-3xl">
      <p className="mb-3 text-xs text-[var(--t3)] break-keep">
        {index + 1} / {sentences.length} · 「{current.articleTitle}」 · V{current.readableFrom}부터 읽혀요
      </p>

      {/* 문장 — 덩어리별로 묶어 보이고, 낱말 사이 틈이 끊는 자리 버튼이다 */}
      <div
        className="flex flex-wrap items-start gap-y-4 rounded-2xl border border-[var(--bd)] bg-[var(--bg2)] p-4 sm:p-6"
        style={{ fontFamily: 'Lora, serif' }}
      >
        {chunks.map((chunk, ci) => {
          const start = starts[ci]!
          const role = chunkRole(chunk, ci)
          return (
            <div
              key={`${start}-${chunk.length}`}
              className="flex flex-col items-start transition-[margin] duration-[var(--dur-base,200ms)] ease-out motion-reduce:transition-none"
              style={{ marginRight: breaks.length > 0 ? '0.25rem' : 0 }}
            >
              <div
                className={`flex flex-wrap items-center rounded-xl px-1 transition-colors ${
                  breaks.length > 0 ? 'bg-[var(--bg)] shadow-[var(--sh-xs)]' : ''
                }`}
              >
                {chunk.map((w, wi) => {
                  const at = start + wi
                  return (
                    <span key={at} className="flex items-center">
                      {wi > 0 ? <Gap at={at} mark={gapMark(at)} onToggle={onGap} word={w} /> : null}
                      <span className="text-lg leading-10 text-[var(--t1)] sm:text-xl">{w}</span>
                    </span>
                  )
                })}
              </div>
              {roles && breaks.length > 0 ? (
                <span className="mt-1 px-1 text-xs text-[var(--p)] break-keep" style={{ fontFamily: 'inherit' }}>
                  {ROLE_LABEL[role]}
                </span>
              ) : null}
            </div>
          )
        }).flatMap((node, ci) =>
          ci < chunks.length - 1
            ? [node, <Gap key={`g-${starts[ci + 1]}`} at={starts[ci + 1]!} mark={gapMark(starts[ci + 1]!)} onToggle={onGap} word={chunks[ci + 1]![0]!} />]
            : [node],
        )}
      </div>

      {compared ? (
        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--t2)] break-keep" aria-live="polite">
          <li><Mark kind="same" /> 같은 자리 {cmp.same.length}</li>
          <li><Mark kind="onlySuggested" /> 보기에만 {cmp.onlySuggested.length}</li>
          <li><Mark kind="onlyMine" /> 나만 {cmp.onlyMine.length}</li>
          <li className="text-[var(--t3)]">보기는 여러 끊기 중 하나예요 · 점수에 들어가지 않아요</li>
        </ul>
      ) : (
        <p className="mt-3 text-xs text-[var(--t3)] break-keep">낱말 사이를 눌러 「/」를 세워 보세요 · {breaks.length}곳</p>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          className={BTN}
          aria-pressed={compared}
          onClick={() => {
            setCompared((v) => !v)
            if (!compared) track({ name: 'reading_lab_action', props: { action: 'compare', chunks: shownBreaks.length + 1 } })
          }}
        >
          보기와 대 보기
        </button>
        <button
          type="button"
          className={BTN}
          aria-pressed={roles}
          disabled={breaks.length === 0}
          onClick={() => {
            setRoles((v) => !v)
            if (!roles) track({ name: 'reading_lab_action', props: { action: 'meaning', chunks: breaks.length + 1 } })
          }}
        >
          덩어리 역할
        </button>
        {sentences.length > 1 ? (
          <button type="button" className={BTN} onClick={onNext}>
            다음 문장
          </button>
        ) : null}
      </div>
    </section>
  )
}

function Gap({ at, mark, onToggle, word }: { at: number; mark: GapMark; onToggle: (at: number) => void; word: string }) {
  const on = mark !== 'none' && mark !== 'onlySuggested'
  return (
    <button
      type="button"
      onClick={() => onToggle(at)}
      aria-pressed={on}
      aria-label={`${word} 앞에서 ${on ? '끊기 지우기' : '끊기'}`}
      // 보이는 폭은 22px 그대로, 누르는 영역만 가상 요소로 좌우 11px 씩 넓혀 44×44 를 맞춘다.
      className={`relative z-[1] mx-0.5 inline-flex h-11 min-w-[22px] after:absolute after:inset-y-0 after:-inset-x-[11px] after:content-[''] after:rounded-md items-center justify-center rounded-md transition-all duration-[var(--dur-base,200ms)] hover:bg-[var(--p-light)] motion-reduce:transition-none ${FOCUS}`}
    >
      <Mark kind={mark} />
    </button>
  )
}

function Mark({ kind }: { kind: GapMark }) {
  switch (kind) {
    case 'mine':
      return <span aria-hidden className="text-xl font-semibold text-[var(--p)]">/</span>
    case 'same':
      return <span aria-hidden className="text-xl font-semibold text-[var(--success)]">/</span>
    case 'onlySuggested':
      return <span aria-hidden className="text-xl text-[var(--t3)] underline decoration-dotted">/</span>
    case 'onlyMine':
      return <span aria-hidden className="text-xl font-semibold text-[var(--warning)] line-through">/</span>
    default:
      return <span aria-hidden className="h-4 w-px bg-[var(--bd)]" />
  }
}
