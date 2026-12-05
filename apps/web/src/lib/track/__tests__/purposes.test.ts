// apps/web/src/lib/track/__tests__/purposes.test.ts
import { describe, expect, it } from 'vitest'

import {
  PURPOSES,
  PURPOSE_DEFS,
  countState,
  isPurpose,
  purposeReady,
  setMatches,
  setsForPurpose,
  type WordSetRow,
} from '../purposes'

function set(p: Partial<WordSetRow>): WordSetRow {
  return { id: p.slug ?? 'x', slug: null, title: 't', category: null, subcategory: null, word_count: 100, ...p }
}

describe('setMatches', () => {
  it('업무 = 분야 단어장(business) · bel_1.0 프리셋 slug', () => {
    expect(setMatches('work', set({ category: 'business', slug: 'cat-domain-medical' }))).toBe(true)
    expect(setMatches('work', set({ slug: 'band-general-business' }))).toBe(true)
    expect(setMatches('work', set({ category: 'themed', slug: 'cat-antonym' }))).toBe(false)
  })

  it('시험 = eng_test · level · 시험 어휘 프리셋', () => {
    expect(setMatches('exam', set({ category: 'eng_test' }))).toBe(true)
    expect(setMatches('exam', set({ subcategory: 'level' }))).toBe(true)
    expect(setMatches('exam', set({ slug: 'band-high-exam-outside' }))).toBe(true)
    expect(setMatches('exam', set({ category: 'library_book' }))).toBe(false)
  })

  it('원서 읽기 = 도서 동반 단어장', () => {
    expect(setMatches('books', set({ subcategory: 'companion' }))).toBe(true)
    expect(setMatches('books', set({ subcategory: 'unlock' }))).toBe(true)
    expect(setMatches('books', set({ subcategory: 'topic' }))).toBe(false)
  })

  it('목적끼리 같은 단어장을 겹쳐 잡지 않는다(대표 slug)', () => {
    const rows = [
      set({ slug: 'cat-freq-2k' }),
      set({ slug: 'band-general-business' }),
      set({ slug: 'cat-topic-food-and-drink' }),
      set({ slug: 'cat-book-pride', subcategory: 'companion' }),
    ]
    for (const r of rows) expect(PURPOSES.filter((p) => setMatches(p, r))).toHaveLength(1)
  })
})

describe('setsForPurpose', () => {
  it('낱말 수 많은 순 · 이름 없는 것 제외 · 개수 제한', () => {
    const rows = [
      set({ id: 'a', slug: 'cat-topic-culture', word_count: 100 }),
      set({ id: 'b', slug: 'cat-topic-people', word_count: 400 }),
      set({ id: 'c', slug: 'cat-phrasal', title: '  ' }),
      set({ id: 'd', slug: 'cat-topic-food-and-drink', word_count: null }),
    ]
    expect(setsForPurpose('travel', rows).map((s) => s.id)).toEqual(['b', 'a', 'd'])
    expect(setsForPurpose('travel', rows, 1).map((s) => s.id)).toEqual(['b'])
  })
})

describe('countState · purposeReady', () => {
  it('못 읽음은 0 이 아니라 모름', () => {
    expect(countState(null)).toEqual({ kind: 'unknown' })
    expect(countState(undefined)).toEqual({ kind: 'unknown' })
    expect(countState(0)).toEqual({ kind: 'empty' })
    expect(countState(7)).toEqual({ kind: 'count', n: 7 })
  })

  it('서가나 단어장이 실측으로 있어야 열림', () => {
    expect(purposeReady({ kind: 'unknown' }, 0)).toBe(false)
    expect(purposeReady({ kind: 'empty' }, 0)).toBe(false)
    expect(purposeReady({ kind: 'empty' }, 2)).toBe(true)
    expect(purposeReady({ kind: 'count', n: 3 }, 0)).toBe(true)
  })
})

describe('정의', () => {
  it('네 목적 모두 정의와 서가 주소가 있다', () => {
    for (const p of PURPOSES) {
      expect(PURPOSE_DEFS[p].id).toBe(p)
      expect(PURPOSE_DEFS[p].shelf.href.startsWith('/')).toBe(true)
    }
    expect(isPurpose('work')).toBe(true)
    expect(isPurpose('nope')).toBe(false)
  })
})
