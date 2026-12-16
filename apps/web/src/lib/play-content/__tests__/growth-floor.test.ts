// apps/web/src/lib/play-content/__tests__/growth-floor.test.ts
// 기억한 낱말 바닥값(Round 8): 서버 계산이 잠시 작아져도 화면의 기억 낱말·사다리·「어제보다 +N」 이 줄지 않는다.
import { describe, expect, it } from 'vitest'
import {
  applyGrowthFloor, combineGrowthFloors, computeGrowth, GROWTH_FLOOR_WORDS, isKnownMemory, isLearnedMemory, ladder, learnedCount, learnedWordList,
  mergeGrowthFloor, parseGrowthFloor, wordsSinceYesterday, type PlayGrowth,
} from '../growth'

const growth = (learned: number, known: number, learnedWords?: string[], over: Partial<PlayGrowth> = {}): PlayGrowth => ({
  skills: { listen: { total: 0, today: 0, week: 0 }, speak: { total: 0, today: 0, week: 0 }, read: { total: 0, today: 0, week: 0 }, write: { total: 0, today: 0, week: 0 } },
  words: { known, learned, fading: Math.max(0, learned - known), met: learned + 3, ...ladder(learned) }, listening: { week: null, lastWeek: null }, daysThisWeek: 0,
  ...(learnedWords ? { learnedWords } : {}), ...over,
})

describe('known / learned predicates', () => {
  it('needs the spaced (everKnown) mark when the record knows it, so known never exceeds learned', () => {
    expect(isKnownMemory({ reviews: 2, retrievability: 0.99, everKnown: false })).toBe(false)
    expect(isKnownMemory({ reviews: 2, retrievability: 0.99, everKnown: true })).toBe(true)
    expect(isKnownMemory({ reviews: 2, retrievability: 0.99 })).toBe(true) // 기기 계산(everKnown 모름)은 옛 기준
    expect(isLearnedMemory({ reviews: 3, retrievability: 0.2, everKnown: true })).toBe(true)
    expect(isLearnedMemory({ reviews: 3, retrievability: 0.99, everKnown: false })).toBe(false)
    const memory = [{ word: 'a', reviews: 3, retrievability: 0.99, everKnown: false }, { word: 'b', reviews: 3, retrievability: 0.5, everKnown: true }]
    const words = computeGrowth([], memory, new Date(Date.UTC(2026, 11, 13))).words
    expect(words).toMatchObject({ known: 0, learned: 1, fading: 1 })
    expect(learnedWordList(memory)).toEqual(['b'])
  })
})

describe('growth floor', () => {
  it('parses only the v1 shape, normalises words and never stores fewer than the word count', () => {
    expect(parseGrowthFloor(null)).toBeNull()
    expect(parseGrowthFloor({ v: 2, learned: 3, words: [] })).toBeNull()
    expect(parseGrowthFloor({ v: 1, learned: 'x', words: [] })).toBeNull()
    expect(parseGrowthFloor({ v: 1, learned: 1, words: ['Sun', 'sun', ' moon ', 3, ''] })).toEqual({ v: 1, learned: 2, words: ['moon', 'sun'] })
  })
  it('merges by max and union and never shrinks', () => {
    const floor = mergeGrowthFloor(null, growth(5, 5, ['a', 'b']))
    expect(floor).toEqual({ v: 1, learned: 5, words: ['a', 'b'] })
    const later = mergeGrowthFloor(floor, growth(3, 1, ['b', 'c']))
    expect(later).toEqual({ v: 1, learned: 5, words: ['a', 'b', 'c'] })
    expect(combineGrowthFloors({ v: 1, learned: 9, words: ['x'] }, { v: 1, learned: 4, words: ['y'] })).toEqual({ v: 1, learned: 9, words: ['x', 'y'] })
  })
  it('caps stored words at the limit but keeps the count', () => {
    const many = Array.from({ length: GROWTH_FLOOR_WORDS + 50 }, (_, i) => `w${String(i).padStart(5, '0')}`)
    const floor = mergeGrowthFloor(null, growth(many.length, 0, many))
    expect(floor.words).toHaveLength(GROWTH_FLOOR_WORDS)
    expect(floor.learned).toBe(many.length)
  })
  it('shows max(server, floor) with union words, recomputed fading and ladder', () => {
    const server = growth(8, 6, ['a', 'b'], { degraded: { missing: 4 } })
    const shown = applyGrowthFloor(server, { v: 1, learned: 12, words: ['a', 'c'] })
    expect(shown.words).toMatchObject({ known: 6, learned: 12, fading: 6, next: 30, previous: 10 })
    expect(shown.learnedWords).toEqual(['a', 'b', 'c'])
    expect(shown.degraded).toEqual({ missing: 4 })
    expect(learnedCount(shown)).toBe(12)
    // 서버가 더 크면 서버 그대로(같은 객체)
    const bigger = growth(20, 20, ['a', 'b', 'c'])
    expect(applyGrowthFloor(bigger, { v: 1, learned: 12, words: ['a'] })).toBe(bigger)
    expect(applyGrowthFloor(bigger, null)).toBe(bigger)
  })
  it('counts union words even when both counts are smaller (words moved between revisions)', () => {
    const shown = applyGrowthFloor(growth(2, 2, ['a', 'b']), { v: 1, learned: 2, words: ['c', 'd'] })
    expect(shown.words.learned).toBe(4)
    expect(shown.words.fading).toBe(2)
  })
  it('keeps 「어제보다 +N」 from going negative when the server dips', () => {
    const seen = wordsSinceYesterday(null, learnedCount(growth(12, 12)), 100).next
    const dipped = applyGrowthFloor(growth(7, 7), mergeGrowthFloor(null, growth(12, 12)))
    expect(wordsSinceYesterday(seen, learnedCount(dipped), 101).gain).toBe(0)
    expect(wordsSinceYesterday(seen, learnedCount(growth(7, 7)), 101).gain).toBe(0) // 바닥값 없이도 음수는 만들지 않는다
  })
})

describe('낱말 사다리(끝 없음)', () => {
  it('600 뒤로 800·1,000·1,300·1,600, 그 뒤 500씩', async () => {
    const { ladder } = await import('../growth')
    expect(ladder(5)).toEqual({ next: 10, previous: 0 })
    expect(ladder(600)).toEqual({ next: 800, previous: 600 })
    expect(ladder(1599)).toEqual({ next: 1600, previous: 1300 })
    expect(ladder(1600)).toEqual({ next: 2100, previous: 1600 })
    expect(ladder(2350)).toEqual({ next: 2600, previous: 2100 })
  })
})
