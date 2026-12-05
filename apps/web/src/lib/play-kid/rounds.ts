// apps/web/src/lib/play-kid/rounds.ts
//
// 소리 놀이 판 만들기 — 순수 함수. 난수는 주입한다(테스트는 고정 rng).
// 점수·숙달 기록은 만들지 않는다: 맞히면 다음 판, 틀리면 다시 들려줄 뿐이다.

import type { KidWord } from './drawables'

export type Rng = () => number

export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j] as T, a[i] as T]
  }
  return a
}

export interface PickRound {
  target: KidWord
  choices: KidWord[]
}

/**
 * 듣고 짚기 · 그림–낱말 짝 공용 판: 목표 하나 + 같은 종류에서 고른 보기(총 `size`개).
 * 같은 종류가 모자라면 다른 종류로 채운다. 직전 목표(`avoid`)는 될 수 있으면 피한다.
 */
export function buildPickRound(pool: readonly KidWord[], rng: Rng, size = 3, avoid?: string): PickRound | null {
  if (pool.length < 2) return null
  const n = Math.max(2, Math.min(size, pool.length))
  const candidates = pool.length > 1 && avoid ? pool.filter((w) => w.word !== avoid) : [...pool]
  const target = candidates[Math.floor(rng() * candidates.length)] as KidWord
  const same = shuffle(pool.filter((w) => w.kind === target.kind && w.word !== target.word), rng)
  const other = shuffle(pool.filter((w) => w.kind !== target.kind), rng)
  const choices = shuffle([target, ...[...same, ...other].slice(0, n - 1)], rng)
  return { target, choices }
}

export interface ReadLine {
  words: KidWord[]
  number?: KidWord
  color?: KidWord
  shape?: KidWord
}

/** 한 줄: 「수 색 모양」(예: two red stars). 수가 one 이 아니면 모양에 s 를 붙여 읽는다. */
export function buildLine(pool: readonly KidWord[], rng: Rng): ReadLine | null {
  const pick = (k: KidWord['kind']) => {
    const xs = pool.filter((w) => w.kind === k)
    return xs.length ? (xs[Math.floor(rng() * xs.length)] as KidWord) : undefined
  }
  const number = pick('number')
  const color = pick('color')
  const shape = pick('shape')
  const words = [number, color, shape].filter((w): w is KidWord => !!w)
  if (words.length < 2) return null
  return { words, number, color, shape }
}

/** 화면·음성에 쓰는 낱말 표기. 복수 모양은 box→boxes, 나머지 +s. */
export function lineTokens(line: ReadLine): string[] {
  const plural = typeof line.number?.value === 'number' && line.number.value > 1
  return line.words.map((w) => {
    if (w.kind !== 'shape' || !plural) return w.word
    return w.word.endsWith('x') ? `${w.word}es` : `${w.word}s`
  })
}
