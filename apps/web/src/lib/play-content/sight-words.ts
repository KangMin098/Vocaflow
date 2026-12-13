// apps/web/src/lib/play-content/sight-words.ts
// 자주 쓰는 낱말(사이트 워드) 소리 목록. scripts/kids/sight-words.mts --write 가 실제 파일 해시를 확인해 채운다.
// 소리가 확인된 낱말만 쓴다 — 목록이 비면 터뜨리기 놀이는 나오지 않는다.
import type { KidsActivity } from '@/components/kids/contracts'
import manifest from './sight-words.json'

/** tier: 1(가장 쉬움)~5. 목록은 쉬운 단계부터 정렬돼 있다(scripts/kids/sight-words.mts SIGHT_TIERS). */
export type SightWord = { word: string; audio: string; tier?: number }
const WORDS = manifest.words as Record<string, { audio: string; sha256: string; tier?: number }>
export const SIGHT_WORD_LIST: readonly SightWord[] = Object.entries(WORDS).map(([word, item]) => ({ word, audio: item.audio, ...(item.tier ? { tier: item.tier } : {}) }))

const seed = (value: string) => [...value].reduce((sum, char) => sum + char.charCodeAt(0), 0)

/** 터뜨리기 한 판: 들은 낱말 풍선 + 다른 낱말 3개. 보기 순서는 낱말마다 고정. 낱말이 4개 미만이면 null. */
export function sightPopActivity(target: SightWord, list: readonly SightWord[], id: string, instructionAudio: string): Extract<KidsActivity, { kind: 'sight-pop' }> | null {
  const others = list.filter(item => item.word !== target.word)
  if (others.length < 3) return null
  const start = seed(target.word) % others.length
  const picks = [0, 1, 2].map(step => others[(start + step) % others.length])
  const bubbles = [target, ...picks].map(item => item.word).sort((a, b) => seed(a + target.word) % 7 - seed(b + target.word) % 7 || a.localeCompare(b))
  return { id, kind: 'sight-pop', instruction: '소리를 듣고 그 낱말 풍선을 터뜨려요.', instructionAudio, audio: target.audio, bubbles, answer: target.word }
}
