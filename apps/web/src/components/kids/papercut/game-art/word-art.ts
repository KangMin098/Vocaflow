// apps/web/src/components/kids/papercut/game-art/word-art.ts
/**
 * 섬 1 낱말 → 게임 그림(종이 공예) 표 — 3차 지시 §1.
 * 발행된 코스 자료의 그림 주소(PLAY_WORDS · withArt)는 바꾸지 않는다. 게임 그림 스위치가 켜졌을 때만 이 표로 바꿔 보인다.
 * 섞임 금지는 화면 단위다(2차 지시: 한 화면 안에 다른 화풍 금지): 한 고르기 화면의 보기가 모두 표에 있을 때만 새 그림으로 바꾸고,
 * 하나라도 빠지면 그 화면은 전부 옛 그림이다. 판정을 끝내 통과하지 못한 낱말(임시)은 표에서 빠진다 — 그 낱말이 나오는 화면만 옛 그림.
 * 표 본문은 art-src/game/tools/words-build.cjs 가 판정 통과 그림만으로 만든다(word-art.generated.ts).
 */
import { WORD_ART } from './word-art.generated'
import { ISLAND1_WORD_MOTION } from '../motion/word-motion'
import { wordAnimeArt } from '@/lib/play-content/flat-art'

const ISLAND1 = Object.keys(ISLAND1_WORD_MOTION)

/** 섬 1 낱말이 모두 들어왔나(기록·검사용 — 앱 켜기 조건은 화면 단위 wordArtScreen) */
export function wordArtComplete(table: Readonly<Record<string, string>> = WORD_ART): boolean {
  return ISLAND1.length > 0 && ISLAND1.every(word => typeof table[word] === 'string' && table[word].length > 0)
}

/** 섬 1 낱말 가운데 표에 없는 것(임시로 옛 그림인 낱말) */
export function wordArtMissing(table: Readonly<Record<string, string>> = WORD_ART): string[] {
  return ISLAND1.filter(word => !(typeof table[word] === 'string' && table[word].length > 0))
}

/** 게임 그림 켬일 때 낱말 하나의 새 그림 주소, 없으면 null(옛 그림 그대로) — 그림 한 장만 보이는 자리(지도 깃발)용 */
export function wordArt(word: string | undefined, on: boolean, table: Readonly<Record<string, string>> = WORD_ART): string | null {
  if (!on || !word) return null
  const src = table[word.toLowerCase()]
  return typeof src === 'string' && src.length > 0 ? wordAnimeArt(src) : null /* 64차 4B: PLAY_FRIENDS 면 애니 결 */
}

/** 한 화면의 낱말 묶음: 모두 새 그림이 있을 때만 낱말(소문자) → 주소, 하나라도 없으면 null(화면 전체 옛 그림) */
export function wordArtScreen(words: readonly (string | undefined)[], on: boolean, table: Readonly<Record<string, string>> = WORD_ART): Record<string, string> | null {
  if (!on || words.length === 0) return null
  const out: Record<string, string> = {}
  for (const word of words) {
    const src = wordArt(word, true, table)
    if (!src || !word) return null
    out[word.toLowerCase()] = src
  }
  return out
}
