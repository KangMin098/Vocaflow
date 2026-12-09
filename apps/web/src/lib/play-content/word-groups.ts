// apps/web/src/lib/play-content/word-groups.ts
// 낱말 분류 놀이의 뜻 묶음. 저작한 표시 정의다(사전 승인이 아니다) — 실제 쓰는 낱말은 런타임에 아이가 만난 낱말로만 고른다.
// 한 낱말은 한 묶음에만 둔다(애매한 낱말은 넣지 않는다: 예) egg 는 음식·물건 어느 쪽인지 갈려 뺀다).
import type { KidsWord } from '@/components/kids/contracts'

export const WORD_GROUPS = [
  { id: 'animal', ko: '동물', words: ['bear', 'bird', 'cat', 'cow', 'dog', 'fish', 'horse', 'mouse'] },
  { id: 'body', ko: '몸', words: ['hand', 'foot', 'ear', 'eye', 'head', 'mouth', 'arm', 'leg', 'hair'] },
  { id: 'family', ko: '가족', words: ['mom', 'dad', 'brother', 'sister', 'baby'] },
  { id: 'food', ko: '먹을 것', words: ['bread', 'rice', 'milk', 'water', 'cake'] },
  { id: 'action', ko: '움직임', words: ['run', 'sit', 'eat', 'sleep'] },
  { id: 'color', ko: '색깔', words: ['red', 'blue', 'yellow', 'green', 'orange', 'pink', 'brown', 'black', 'white'] },
  { id: 'number', ko: '수', words: ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'] },
  { id: 'sky', ko: '하늘', words: ['sun', 'moon', 'star', 'rain'] },
  { id: 'thing', ko: '물건', words: ['bag', 'bed', 'box', 'door', 'book', 'cup', 'hat', 'shoe', 'car'] },
] as const

export type WordGroupId = typeof WORD_GROUPS[number]['id']
const GROUP_OF = new Map<string, WordGroupId>(WORD_GROUPS.flatMap(group => group.words.map(word => [word, group.id] as const)))
export const wordGroupOf = (word: string): WordGroupId | null => GROUP_OF.get(word) ?? null

/** pool 을 묶음별로. 묶음 순서는 표 순서. */
export function groupPool(pool: readonly KidsWord[]): Map<WordGroupId, KidsWord[]> {
  const out = new Map<WordGroupId, KidsWord[]>()
  for (const word of new Map(pool.map(item => [item.word, item])).values()) {
    const group = wordGroupOf(word.word)
    if (group) out.set(group, [...(out.get(group) ?? []), word])
  }
  return new Map(WORD_GROUPS.flatMap(group => out.has(group.id) ? [[group.id, out.get(group.id)!] as const] : []))
}
