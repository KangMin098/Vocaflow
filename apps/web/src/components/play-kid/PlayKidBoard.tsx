// apps/web/src/components/play-kid/PlayKidBoard.tsx
//
// 소리 놀이(미취학 V0~V1) 동작판 세 개 — 듣고 짚기 · 그림–낱말 짝 · 한 줄 따라 읽기.
// 한 화면 한 행동. 점수·숙달 기록 없음: 맞히면 다음 판, 틀리면 다시 들려준다.
// 소리는 브라우저 음성 합성(「임시 음성」 표기) — 없으면 낱말을 크게 보여 준다.

'use client'

import { useChoiceMotion } from '@/components/curriculum/useChoiceMotion'
import { Volume2 } from 'lucide-react'
import { CourseHead } from '@/components/curriculum/Atlas'
import atlas from '@/components/curriculum/atlas.module.css'
import { useCallback, useEffect, useMemo, useState } from 'react'

import { track } from '@/lib/analytics/client'
import type { KidWord } from '@/lib/play-kid/drawables'
import { buildLine, buildPickRound, lineTokens, type PickRound, type ReadLine } from '@/lib/play-kid/rounds'

import { Figure } from './Figure'
import { useSpeech } from './useSpeech'
import './play-kid.css'

type BoardId = 'hear' | 'pair' | 'line'

const BOARDS: { id: BoardId; title: string; hint: string }[] = [
  { id: 'hear', title: '듣고 짚기', hint: '듣고 그림을 짚어요' },
  { id: 'pair', title: '그림–낱말 짝', hint: '그림에 맞는 낱말을 짚어요' },
  { id: 'line', title: '한 줄 따라 읽기', hint: '들으며 따라 읽어요' },
]

// 글자·면·선은 디자인 토큰만 쓴다 — 예전 값(surface·ink-2·line 변수)은 토큰에 없는 이름이라
// 스킨 글자색(옅은 보라)을 그대로 물려받아 대비가 낮았다(검수 판정 ①). --t1 은 --bg 위 17:1,
// --t2 는 6.8:1(tokens.css 주석) — 둘 다 4.5:1 이상.
const INK = 'text-[var(--t1)]'
const INK_2 = 'text-[var(--t2)]'
/** 안내 글은 한 줄 이하(검수 판정 ③) — 넘치면 줄바꿈 대신 말줄임. */
const ONE_LINE = 'max-w-full truncate whitespace-nowrap'

const btn =
  `min-h-[44px] min-w-[44px] rounded-2xl border-2 border-[var(--bd)] bg-[var(--bg)] ${INK} ` +
  'focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)]'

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
  // 틀린 카드를 다시 눌러도 다시 흔들리게 — 두 애니메이션 이름을 번갈아 쓴다(play-kid.css).
  const [wrongTick, setWrongTick] = useState(0)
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
      setWrongTick((t) => t + 1)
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
            <Volume2 className="inline-block" size={22} aria-hidden /> 다시 듣기
            {!speech.available && (
              <span className="ml-3 font-[Lora,serif] text-2xl" lang="en">
                {round.target.word}
              </span>
            )}
          </button>
        ) : (
          <div className="flex flex-col items-center gap-2" aria-label={`그림: ${round.target.ko}`} role="img">
            <Figure word={round.target} size={160} />
            <span className={`break-keep text-base ${INK_2}`}>{round.target.ko}</span>
          </div>
        )}
      </div>

      {/* 아이 손가락 기준 — 폰에서 카드 줄이 화면 폭의 대부분(그림 2열 정사각 · 낱말 1열 넓은 띠). */}
      <ul
        className={`grid w-full max-w-2xl gap-4 ${mode === 'hear' ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-1 sm:grid-cols-3'}`}
        role="list"
      >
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
                data-feedback={isRight ? 'right' : isWrong ? 'wrong' : undefined}
                className={`${btn} flex w-full flex-col items-center justify-center gap-1 p-4 ${
                  mode === 'hear' ? 'aspect-square' : 'min-h-[96px]'
                } ${isRight ? 'kid-right border-[var(--success)] bg-[var(--success-light)]' : ''} ${
                  isWrong ? `${wrongTick % 2 ? 'kid-wrong-a' : 'kid-wrong-b'} border-[var(--error)]` : ''
                }`}
              >
                {mode === 'hear' ? (
                  <Figure word={c} className="h-auto w-full max-w-[160px]" />
                ) : (
                  <span className="py-2 font-[Lora,serif] text-4xl" lang="en">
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
          <button type="button" onClick={advance} className={`${btn} min-h-[56px] px-8 py-3 text-xl font-semibold`} autoFocus>
            다음 →
          </button>
        ) : wrong ? (
          <p className={`${ONE_LINE} ${INK_2}`}>다시 들어 봐요</p>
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

      <p className={`flex flex-wrap justify-center gap-3 font-[Lora,serif] text-4xl ${INK}`} lang="en">
        {tokens.map((t, i) => (
          <span
            key={`${t}-${i}`}
            aria-current={i === at ? 'true' : undefined}
            className={`rounded-xl px-2 transition-colors duration-[var(--dur-2,200ms)] ${
              i === at ? 'bg-[var(--warning-light,#F2E6B0)]' : ''
            }`}
          >
            {t}
          </span>
        ))}
      </p>

      <div className="flex gap-3">
        <button type="button" onClick={play} disabled={playing} className={`${btn} px-6 py-3 text-lg disabled:opacity-60`}>
          <Volume2 className="inline-block" size={22} aria-hidden /> 들으며 따라가기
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

  const panel = useChoiceMotion<HTMLDivElement>(BOARDS.findIndex(b => b.id === board))
  const pick = (id: BoardId) => {
    setBoard(id)
    track({ name: 'play_kid_action', props: { board: id, act: 'board' } })
  }

  return (
    <section className={atlas.stage}>
      <CourseHead slug="preschool" title="소리 놀이">
        <p>{speech.available ? '임시 음성 · 기기 목소리' : '임시 음성 · 글자로 보여요'}</p>
      </CourseHead>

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
            className={`${btn} break-keep px-2 py-3 text-base ${board === b.id ? 'border-[var(--t1)] font-semibold' : ''}`}
          >
            {b.title}
          </button>
        ))}
      </div>

      <div ref={panel} role="tabpanel" id={`panel-${board}`} aria-labelledby={`tab-${board}`}>
        <p className={`mb-4 text-center ${ONE_LINE} ${INK_2}`}>{BOARDS.find((b) => b.id === board)?.hint}</p>
        {board === 'line' ? (
          <LineBoard key="line" pool={words} speech={speech} />
        ) : (
          <PickBoard key={board} pool={words} mode={board} speech={speech} />
        )}
      </div>
    </section>
  )
}
