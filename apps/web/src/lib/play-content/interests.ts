// apps/web/src/lib/play-content/interests.ts
// 관심사 이야기 길(설계 L5): 아이가 고른 관심사 2개로 도서관 추천 순서만 바꾼다(진도·난이도는 그대로).
// 관심사는 지금 있는 낱말 묶음에 맞춘다(바다·공룡은 낱말·책이 생기면 추가). 저장은 아이별 기기 저장 — DB 저장은 후속(쓰기 경로·인증 검토 필요).
import { WORD_GROUPS, wordGroupOf, type WordGroupId } from './word-groups'

export const INTERESTS = [
  { id: 'animal', ko: '동물' }, { id: 'food', ko: '음식' }, { id: 'sky', ko: '하늘·우주' },
  { id: 'thing', ko: '탈것·물건' }, { id: 'family', ko: '가족' }, { id: 'body', ko: '내 몸' },
] as const satisfies readonly { id: WordGroupId; ko: string }[]
export type InterestId = typeof INTERESTS[number]['id']
export const MAX_INTERESTS = 2

const key = (childId: string) => `everyen-play-interests:${childId}`
export function readInterests(childId: string): InterestId[] {
  try {
    const value = JSON.parse(localStorage.getItem(key(childId)) ?? '[]')
    return Array.isArray(value) ? value.filter((id): id is InterestId => INTERESTS.some(item => item.id === id)).slice(0, MAX_INTERESTS) : []
  } catch { return [] }
}
export function writeInterests(childId: string, ids: readonly InterestId[]): void {
  try { localStorage.setItem(key(childId), JSON.stringify(ids.slice(0, MAX_INTERESTS))) } catch { /* 저장 못 하면 기본 순서 */ }
}

/** 책의 관심사 점수: 쪽 낱말 중 고른 관심사 묶음에 드는 서로 다른 낱말 수. */
export function interestScore(words: readonly string[], interests: readonly InterestId[]): number {
  if (!interests.length) return 0
  return new Set(words.filter(word => { const group = wordGroupOf(word); return !!group && (interests as readonly string[]).includes(group) })).size
}

/** 관심사가 많이 담긴 책을 앞으로(같으면 원래 순서 유지 — 안정 정렬). */
export function orderByInterest<T>(items: readonly T[], wordsOf: (item: T) => readonly string[], interests: readonly InterestId[]): T[] {
  if (!interests.length) return [...items]
  return items.map((item, index) => ({ item, index, score: interestScore(wordsOf(item), interests) }))
    .sort((a, b) => b.score - a.score || a.index - b.index).map(entry => entry.item)
}

export const INTEREST_GROUP_COUNT = WORD_GROUPS.length
