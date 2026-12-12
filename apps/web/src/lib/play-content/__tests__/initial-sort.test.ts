// apps/web/src/lib/play-content/__tests__/initial-sort.test.ts
import { describe, expect, it } from 'vitest'
import { initialSortPractice } from '../initial-sort'
import { validWordSort } from '@/components/kids/contracts'
import { PLAY_WORDS } from '../words'

describe('첫소리 바구니', () => {
  it('builds valid word-sort items grouped by first letter from the word bank', () => {
    const items = initialSortPractice(Object.values(PLAY_WORDS), 'i', '/g.wav', 5)
    expect(items.length).toBeGreaterThan(0)
    for (const item of items) {
      if (item.kind !== 'word-sort') throw new Error(item.kind)
      expect(validWordSort(item)).toBe(true)
      item.words.forEach((word, index) => expect(word.word[0]).toBe(item.answer[index]))
    }
  })
  it('needs two initials with three words each', () => {
    expect(initialSortPractice([PLAY_WORDS.cat, PLAY_WORDS.dog], 'i', '/g.wav')).toEqual([])
  })
})
