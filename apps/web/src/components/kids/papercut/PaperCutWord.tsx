// apps/web/src/components/kids/papercut/PaperCutWord.tsx
// 오린 글자(PLAY_ART_DIRECTION_DESIGN §4.4 「글자가 연기한다」) — 옛 PaperWord(글자마다 다른 색)를 오린 종이 재료로 다시 입힌다.
// 글자마다 강조색 종이 한 장 · 모두 같은 크기 · 같은 먹색 글자(여섯 색 모두 먹색과 대비 4.5:1 이상) · 종이 두께와 그림자. 얼굴·눈은 붙이지 않는다.
// 낱말 소리가 나는 동안(speaking) 소리를 글자 수로 나눠 차례로 한 글자씩 연기한다(재생 위치가 있으면 그것으로, 없으면 고르게 나눈 시간으로):
//   긴 모음은 옆으로 늘어나고(scaleX 1.25), 터지는 소리(p b t d k g)는 튀고(−18px), 이어지는 소리(s m n f)는 떤다(±3px).
// 움직임 줄이기에서는 연기하는 글자의 색만 밝아진다(CSS). 글자를 누르면 그 글자가 연기하며 5음 사다리의 제 음을 낸다.
// 화면 읽기에는 숨긴다 — 낱말은 부모의 상태 문장·라벨에 있다.
'use client'
import { useEffect, useRef, useState } from 'react'
import { CutPaper } from './CutPaper'
import { seedOf } from './cut-shapes'
import { sfxStep } from '@/lib/play-content/sfx'
import { useGameArtOn } from './game-art/context'

export type LetterSound = 'stretch' | 'pop' | 'hum' | 'plain'

/** 강조색 묶음 — 먹색(#2A2340) 글자와 4.5:1 이상이 되도록 보라·파랑은 한 단계 밝힌 종이를 쓴다 */
export const CUT_LETTER_PAPERS: readonly string[] = ['#FF4F8B', '#FF8A1F', '#FFC93C', '#22B573', '#4F95F0', '#A47BF2']

/** 소리 길이를 모를 때 낱말 하나를 나눌 시간(ms) */
export const WORD_SPEAK_MS = 900
/** 누른 글자가 연기하는 시간(ms) */
export const LETTER_TAP_ACT_MS = 420

const VOWELS = 'aeiou'
const PLOSIVES = 'pbtdkg'
const CONTINUANTS = 'smnf'

/** 글자 하나가 소리를 어떻게 연기하는가. 끝의 묵음 e(자음 뒤, 앞에 모음이 있을 때)는 가만히 있다. */
export function letterSoundsOf(word: string): LetterSound[] {
  const w = word.toLowerCase()
  return [...w].map((ch, i) => {
    if (ch === 'e' && i === w.length - 1 && i > 1 && !VOWELS.includes(w[i - 1]) && [...w.slice(0, i - 1)].some(c => VOWELS.includes(c))) return 'plain'
    if (VOWELS.includes(ch) || (ch === 'y' && i > 0)) return 'stretch'
    if (PLOSIVES.includes(ch)) return 'pop'
    if (CONTINUANTS.includes(ch)) return 'hum'
    return 'plain'
  })
}

/** 소리의 지금 위치(ms)로 연기할 글자 — 소리 길이를 글자 수로 고르게 나눈다 */
export function actingLetterAt(elapsedMs: number, letters: number, speakMs = WORD_SPEAK_MS): number {
  if (letters <= 0) return -1
  return Math.max(0, Math.min(letters - 1, Math.floor(elapsedMs / (speakMs / letters))))
}

export interface PaperCutWordProps {
  word: string
  /** 낱말 소리가 나는 중 — 글자가 차례로 소리를 연기한다 */
  speaking?: boolean
  /** 소리의 재생 위치(초) — 있으면 그것으로 연기할 글자를 고른다 */
  position?: () => number
  /** 소리 길이(ms) — 모르면 WORD_SPEAK_MS */
  speakMs?: number
  /** 처음 나타날 때 글자가 하나씩 일어서는 시작(ms)과 간격(ms) */
  standDelay?: number
  standStep?: number
  /** 땅에 선 받침 종이 */
  base?: boolean
  className?: string
}

export function PaperCutWord({ word, speaking = false, position, speakMs = WORD_SPEAK_MS, standDelay = 0, standStep = 60, base = false, className }: PaperCutWordProps) {
  const artOn = useGameArtOn()
  const seed = seedOf(word)
  const sounds = letterSoundsOf(word)
  const letters = [...word]
  const [acting, setActing] = useState(-1)
  const [tapped, setTapped] = useState(-1)
  const positionRef = useRef(position)
  useEffect(() => { positionRef.current = position })
  // 소리가 나는 동안 지금 연기할 글자를 따라간다(재생 위치 → 없으면 시작부터 흐른 시간)
  useEffect(() => {
    if (!speaking) { setActing(-1); return }
    const start = performance.now()
    let frame = 0
    const tick = () => {
      const pos = positionRef.current?.() ?? 0
      const elapsed = pos > 0 ? pos * 1000 : performance.now() - start
      setActing(actingLetterAt(elapsed, letters.length, speakMs))
      frame = window.requestAnimationFrame(tick)
    }
    tick()
    return () => window.cancelAnimationFrame(frame)
  }, [speaking, letters.length, speakMs])
  useEffect(() => {
    if (tapped < 0) return
    const t = window.setTimeout(() => setTapped(-1), LETTER_TAP_ACT_MS)
    return () => window.clearTimeout(t)
  }, [tapped])

  return (
    <span className={`pc-cutword${className ? ` ${className}` : ''}`} lang="en" aria-hidden="true" data-word={word} data-speaking={speaking}
      style={{ ['--pc-cut-n' as string]: word.length }}>
      <span className="pc-cutword-row">
        {letters.map((letter, i) => {
          if (letter === ' ') return <span key={i} className="pc-cutword-space" />
          return (
            <span key={i} className="pc-cutword-slot pc-stand" style={{ ['--pc-stand-i' as string]: i, animationDelay: `${standDelay + i * standStep}ms` }}>
              <span className="pc-cutword-act" data-sound={sounds[i]} data-acting={acting === i || tapped === i || undefined}>
                <CutPaper kind="pebble" seed={seed + i * 13} fill={CUT_LETTER_PAPERS[(seed + i) % CUT_LETTER_PAPERS.length]} aspect={0.86} lift={2} className="pc-cutletter"
                  onPointerDown={() => { setTapped(-1); window.requestAnimationFrame(() => setTapped(i)); sfxStep('paper-tick', i % 5) }}>
                  <span className="pc-word pc-cutletter-glyph">{letter}</span>
                </CutPaper>
              </span>
            </span>
          )
        })}
      </span>
      {/* 게임 그림 켬: 벡터 받침(평면 조각 — 3차 §2)은 빼고 오린 글자 조약돌만 선다 */}
      {base && !artOn && (
        <svg className="pc-cutword-base" viewBox="0 0 100 12" preserveAspectRatio="none" aria-hidden="true" focusable="false">
          <polygon points="3,0 97,0 100,12 0,12" fill="var(--pc-ground-deep)" />
          <path d="M2 3.5 L98 3.5" stroke="var(--pc-ink)" strokeOpacity="0.25" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        </svg>
      )}
    </span>
  )
}
