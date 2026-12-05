// apps/web/src/components/play-kid/PlayKidBoard.tsx
//
// 소리 놀이(미취학 V0~V1) 동작판 세 개 — 듣고 짚기 · 그림–낱말 짝 · 한 줄 따라 읽기.
// 한 화면 한 행동. 점수·숙달 기록 없음: 맞히면 다음 판, 틀리면 다시 들려준다.
// 소리는 브라우저 음성 합성(「임시 음성」 표기) — 없으면 낱말을 크게 보여 준다.

'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'

import { track } from '@/lib/analytics/client'
import type { KidWord } from '@/lib/play-kid/drawables'
import { buildLine, buildPickRound, lineTokens, type PickRound, type ReadLine } from '@/lib/play-kid/rounds'

import { Figure } from './Figure'
import { useSpeech } from './useSpeech'

type BoardId = 'hear' | 'pair' | 'line'

const BOARDS: { id: BoardId; title: string; hint: string }[] = [
  { id: 'hear', title: '듣고 짚기', hint: '소리를 듣고 맞는 그림을 짚어요' },
  { id: 'pair', title: '그림–낱말 짝', hint: '그림을 보고 맞는 낱말을 짚어요' },
  { id: 'line', title: '한 줄 따라 읽기', hint: '한 줄을 들으며 낱말을 따라가요' },
]

const btn =
  'min-h-[44px] min-w-[44px] rounded-2xl border-2 border-[var(--line,#d8d2c8)] bg-[var(--surface,#fff)] ' +
  'focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-[var(--p,#3A6BC8)] ' +
  'transition-transform duration-[var(--dur-2,200ms)] motion-reduce:transition-none'

function useRound<T>(make: () => T | null) {
  const [round, setRound] = useState<T | null>(null)
  useEffect(() => setRound(make()), []) // eslint-disable-line react-hooks/exhaustive-deps -- 첫 판은 클라이언트에서만(난수)
  return [round, () => setRound(make())] as const
}

function PickBoard({
  pool,
  mode,
  speech,
}: {
  pool: KidWord[]
  mode: 'hear' | 'pair'
  speech: ReturnType<typeof useSpeech>
}) {
  const [last, setLast] = useState<string | undefined>()
  const [round, next] = useRound<PickRound>(() => buildPickRound(pool, Math.random, mode === 'hear' ? 4 : 3, last))
  const [wrong, setWrong] = useState<string | null>(null)
  const [right, setRight] = useState(false)

  const say = useCallback(() => {
    if (!round) return
    speech.speak(round.target.word)
    track({ name: 'play_kid_action', props: { board: mode, act: 'listen' } })
  }, [round, speech, mode])

  if (!round) return null

  const choose = (w: KidWord) => {
    if (right) return
    if (w.word === round.target.word) {
      setRight(true)
      speech.speak(w.word)
      track({ name: 'play_kid_action', props: { board: mode, act: 'right' } })
    } else {
      setWrong(w.word)
      speech.speak(round.target.word)
      track({ name: 'play_kid_action', props: { board: mode, act: 'retry' } })
    }
  }
  const advance = () => {
    setLast(round.target.word)
    setWrong(null)
    setRight(false)
    next()
  }

  return (
    <div className="flex flex-col items-center gap-6">
      <div className="flex min-h-[120px] items-center justify-center">
        {mode === 'hear' ? (
          <button type="button" onClick={say} className={`${btn} px-8 py-4 text-xl`} aria-label="소리 듣기">
            🔊 다시 듣기
            {!speech.available && (
              <span className="ml-3 font-[Lora,serif] text-2xl" lang="en">
                {round.target.word}
              </span>
            )}
          </button>
        ) : (
          <div className="flex flex-col items-center gap-2" aria-label={`그림: ${round.target.ko}`} role="img">
            <Figure word={round.target} size={120} />
            <span className="break-keep text-sm text-[var(--ink-2,#6b645c)]">{round.target.ko}</span>
          </div>
        )}
      </div>

      <ul className="grid w-full max-w-xl grid-cols-2 gap-4 sm:grid-cols-4" role="list">
        {round.choices.map((c) => {
          const isRight = right && c.word === round.target.word
          const isWrong = wrong === c.word && !right
          return (
            <li key={c.word}>
              <button
                type="button"
                onClick={() => choose(c)}
                aria-pressed={isRight}
                aria-label={mode === 'hear' ? c.ko : c.word}
                className={`${btn} flex w-full flex-col items-center justify-center gap-1 p-3 ${
                  isRight ? 'scale-105 border-[#2E7D5A] motion-reduce:scale-100' : ''
                } ${isWrong ? 'opacity-50' : ''}`}
              >
                {mode === 'hear' ? (
                  <Figure word={c} size={72} />
                ) : (
                  <span className="py-4 font-[Lora,serif] text-3xl" lang="en">
                    {c.word}
                  </span>
                )}
              </button>
            </li>
          )
        })}
      </ul>

      <div className="min-h-[56px]" aria-live="polite">
        {right ? (
          <button type="button" onClick={advance} className={`${btn} px-6 py-3 text-lg`} autoFocus>
            맞아요 · 다음 →
          </button>
        ) : wrong ? (
          <p className="break-keep text-[var(--ink-2,#6b645c)]">다시 들어 보고 골라 봐요.</p>
        ) : null}
      </div>
    </div>
  )
}

function LineBoard({ pool, speech }: { pool: KidWord[]; speech: ReturnType<typeof useSpeech> }) {
  const [line, next] = useRound<ReadLine>(() => buildLine(pool, Math.random))
  const [at, setAt] = useState(-1)
  const [playing, setPlaying] = useState(false)
  const tokens = useMemo(() => (line ? lineTokens(line) : []), [line])

  useEffect(() => setAt(-1), [line])

  // 음성이 없으면 낱말마다 0.8초씩 짚어 간다.
  useEffect(() => {
    if (!playing || speech.available) return
    if (at >= tokens.length - 1) {
      setPlaying(false)
      return
    }
    const t = setTimeout(() => setAt((i) => i + 1), 800)
    return () => clearTimeout(t)
  }, [playing, at, tokens.length, speech.available])

  if (!line) return null

  const play = () => {
    setAt(0)
    setPlaying(true)
    if (speech.available) {
      speech.speak(tokens.join(' '), {
        onWord: (i) => setAt(i),
        onEnd: () => {
          setAt(tokens.length - 1)
          setPlaying(false)
        },
      })
    }
    track({ name: 'play_kid_action', props: { board: 'line', act: 'listen' } })
  }
  const advance = () => {
    track({ name: 'play_kid_action', props: { board: 'line', act: 'line_done' } })
    next()
  }

  const count = typeof line.number?.value === 'number' ? line.number.value : 1
  const shape = line.shape
  const tint = line.color ? String(line.color.value) : undefined

  return (
    <div className="flex flex-col items-center gap-6">
      <div className="flex min-h-[96px] flex-wrap items-center justify-center gap-2" role="img" aria-label={tokens.join(' ')}>
        {shape
          ? Array.from({ length: count }, (_, i) => <Figure key={i} word={shape} tint={tint} size={count > 5 ? 48 : 72} />)
          : line.color && <Figure word={line.color} size={72} />}
      </div>

      <p className="flex flex-wrap justify-center gap-3 font-[Lora,serif] text-4xl" lang="en">
        {tokens.map((t, i) => (
          <span
            key={`${t}-${i}`}
            aria-current={i === at ? 'true' : undefined}
            className={`rounded-xl px-2 transition-colors duration-[var(--dur-2,200ms)] ${
              i === at ? 'bg-[#F2E6B0]' : ''
            }`}
          >
            {t}
          </span>
        ))}
      </p>

      <div className="flex gap-3">
        <button type="button" onClick={play} disabled={playing} className={`${btn} px-6 py-3 text-lg disabled:opacity-50`}>
          🔊 들으며 따라가기
        </button>
        <button type="button" onClick={advance} className={`${btn} px-6 py-3 text-lg`}>
          다른 줄 →
        </button>
      </div>
    </div>
  )
}

export function PlayKidBoard({ words }: { words: KidWord[] }) {
  const speech = useSpeech()
  const [board, setBoard] = useState<BoardId>('hear')

  useEffect(() => {
    // 음성 목록은 늦게 오므로 잠깐 기다린 뒤 한 번만 보낸다.
    const t = setTimeout(
      () => track({ name: 'play_kid_viewed', props: { words: words.length, voice: 'speechSynthesis' in window && window.speechSynthesis.getVoices().some((v) => v.lang?.toLowerCase().startsWith('en')) } }),
      1200,
    )
    return () => clearTimeout(t)
  }, [words.length])

  const pick = (id: BoardId) => {
    setBoard(id)
    track({ name: 'play_kid_action', props: { board: id, act: 'board' } })
  }

  return (
    <section className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="break-keep text-2xl font-semibold">소리 놀이</h1>
        <span className="break-keep rounded-full border border-[var(--line,#d8d2c8)] px-3 py-1 text-sm text-[var(--ink-2,#6b645c)]">
          {speech.available ? '임시 음성 · 기기 목소리' : '임시 음성 · 이 기기에 영어 목소리가 없어 글자로 보여요'}
        </span>
      </header>

      <div role="tablist" aria-label="놀이 고르기" className="grid grid-cols-3 gap-3">
        {BOARDS.map((b) => (
          <button
            key={b.id}
            type="button"
            role="tab"
            id={`tab-${b.id}`}
            aria-selected={board === b.id}
            aria-controls={`panel-${b.id}`}
            onClick={() => pick(b.id)}
            className={`${btn} break-keep px-2 py-3 text-base ${board === b.id ? 'border-[var(--p,#3A6BC8)] font-semibold' : ''}`}
          >
            {b.title}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`panel-${board}`} aria-labelledby={`tab-${board}`}>
        <p className="mb-4 break-keep text-center text-[var(--ink-2,#6b645c)]">{BOARDS.find((b) => b.id === board)?.hint}</p>
        {board === 'line' ? (
          <LineBoard key="line" pool={words} speech={speech} />
        ) : (
          <PickBoard key={board} pool={words} mode={board} speech={speech} />
        )}
      </div>
    </section>
  )
}
