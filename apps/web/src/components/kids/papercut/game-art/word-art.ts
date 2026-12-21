// apps/web/src/components/kids/papercut/game-art/word-art.ts
/**
 * 섬 1 낱말 → 게임 그림(종이 공예) 표 — 3차 지시 §1.
 * 발행된 코스 자료의 그림 주소(PLAY_WORDS · withArt)는 바꾸지 않는다. 게임 그림 스위치가 켜졌을 때만 이 표로 바꿔 보인다.
 * 섞임 금지: 섬 1 낱말 74개가 모두 통과해 표에 들어 있을 때만 켠다(한 장이라도 빠지면 전부 옛 그림).
 * 표 본문은 art-src/game/tools/words-build.cjs 가 판정 통과 그림만으로 만든다(word-art.generated.ts).
 */
import { WORD_ART } from './word-art.generated'
import { ISLAND1_WORD_MOTION } from '../motion/word-motion'

const ISLAND1 = Object.keys(ISLAND1_WORD_MOTION)

/** 섬 1 낱말이 모두 들어왔나(하나라도 빠지면 false — 섞어 보이지 않는다) */
export function wordArtComplete(table: Readonly<Record<string, string>> = WORD_ART): boolean {
  return ISLAND1.length > 0 && ISLAND1.every(word => typeof table[word] === 'string' && table[word].length > 0)
}

const READY = wordArtComplete()

/** 게임 그림 켬 + 표 완성일 때만 새 그림 주소, 아니면 null(옛 그림 그대로) */
export function wordArt(word: string | undefined, on: boolean, table: Readonly<Record<string, string>> = WORD_ART, ready = READY): string | null {
  if (!on || !ready || !word) return null
  return table[word.toLowerCase()] ?? null
}
