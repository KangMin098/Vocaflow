// apps/web/src/lib/play-content/initial-sort.ts
// 첫소리 분류(설계 7-4 R2): 낱말을 듣고 같은 첫소리 바구니에 넣는다 — 파닉스(음소 인식)의 첫걸음.
// 기존 word-sort 틀을 그대로 쓴다(바구니 2개, 낱말 3~4개). 놀이터 연습이라 기록하지 않는다.
import type { KidsActivity, KidsWord } from '@/components/kids/contracts'

/** 첫 글자로 묶을 수 있는 낱말(영문 소문자 낱말만 — 첫 글자 소리가 이름과 같은 자음만 쓴다). */
const CONSONANT = /^[bdfhjklmnprstvwz]/
export function initialSortPractice(pool: readonly KidsWord[], id: string, instructionAudio: string, limit = 5): KidsActivity[] {
  const byInitial = new Map<string, KidsWord[]>()
  for (const word of new Map(pool.filter(item => /^[a-z]+$/.test(item.word) && CONSONANT.test(item.word) && item.audio).map(item => [item.word, item])).values()) {
    const list = byInitial.get(word.word[0]) ?? []
    list.push(word); byInitial.set(word.word[0], list)
  }
  const ready = [...byInitial.entries()].filter(([, words]) => words.length >= 3).sort(([a], [b]) => a.localeCompare(b))
  if (ready.length < 2) return []
  const out: KidsActivity[] = []
  for (let index = 0; index < limit && index < ready.length; index++) {
    const [a, b] = [ready[index], ready[(index + 1) % ready.length]]
    if (a[0] === b[0]) break
    const items = [a[1][1], b[1][1], a[1][2], b[1][2]].map((word, k) => ({ word, group: k % 2 === 0 ? a[0] : b[0] }))
    const order = index % 2 === 0 ? items : [items[1], items[0], items[3], items[2]]
    out.push({ id: `${id}-${index}`, kind: 'word-sort', instruction: '낱말을 듣고 같은 첫소리 바구니에 넣어요.', instructionAudio, groups: [a, b].map(([letter, words]) => ({ id: letter, ko: `${letter.toUpperCase()} 소리로 시작`, example: words[0] })), words: order.map(item => item.word), answer: order.map(item => item.group) })
  }
  return out
}
