// apps/web/src/lib/play-content/gift.ts
import type { KidsWord } from '@/components/kids/contracts'
import { PLAY_WORDS } from './words'

/**
 * 놀이를 마치면 여는 깜짝 선물: 검토된 그림이 있는 낱말 카드 한 장(보고 듣기만 — 숙달·별·기록에 넣지 않는다).
 * 무작위 대신 놀이 이름과 판 번호로 고른다(같은 판은 같은 카드, 다음 판은 다른 카드).
 */
export function giftWord(mode: string, round: number, pool: Readonly<Record<string, KidsWord>> = PLAY_WORDS): KidsWord | null {
  const words = Object.values(pool).filter(word => word.picture && word.audio)
  if (!words.length) return null
  let hash = 7
  for (const char of mode) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return words[(hash + round * 17) % words.length]
}

const WORDS_KEY = 'everyen-play-gift-words'
/** 연 선물 낱말 모음(이 기기만 · 보고 듣기용). 처음 받은 낱말이면 true. */
export function recordGiftWord(word: string): boolean {
  const list = readGiftWords()
  if (list.includes(word)) return false
  try { localStorage.setItem(WORDS_KEY, JSON.stringify([...list, word])); return true } catch { return false }
}
export function readGiftWords(): string[] {
  try { const value = JSON.parse(localStorage.getItem(WORDS_KEY) ?? '[]'); return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [] } catch { return [] }
}

const ROUND_KEY = 'everyen-play-gift-round'
/** 이 기기에서 연 선물 수(다음 선물을 바꾸는 데만 쓴다). */
export function nextGiftRound(): number {
  try { const value = Number(localStorage.getItem(ROUND_KEY)) || 0; localStorage.setItem(ROUND_KEY, String(value + 1)); return value } catch { return 0 }
}
