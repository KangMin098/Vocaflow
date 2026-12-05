// apps/web/src/lib/learner/__tests__/hub-book-pick.test.ts
import { describe, expect, it } from 'vitest'

import { cefrRank, pickHubBooks, vLevelToCefrRank, bookRung, rungOrFilter } from '../hub-book-pick'

const book = (id: string, cefr: string | null) => ({ id, cefr })
// 최신 발행 순 입력
const recent = [
  book('decameron', 'C1'),
  book('zarathustra', 'C1'),
  book('morte', 'C2'),
  book('b2a', 'B2'),
  book('b1a', 'B1'),
  book('a2a', 'A2'),
  book('none', null),
  book('a1a', 'A1'),
  book('b1b', 'B1'),
]
const ids = (xs: { id: string }[]) => xs.map((x) => x.id)

describe('cefrRank / vLevelToCefrRank', () => {
  it('maps CEFR and V-Level bands', () => {
    expect(cefrRank('b1')).toBe(2)
    expect(cefrRank('X9')).toBeNull()
    expect(cefrRank(null)).toBeNull()
    expect(vLevelToCefrRank(null)).toBeNull()
    expect(vLevelToCefrRank(-1)).toBeNull()
    expect(vLevelToCefrRank(0)).toBe(0) // V0 진단자 — A1 띠
    expect(vLevelToCefrRank(1)).toBe(0)
    expect(vLevelToCefrRank(2)).toBe(1)
    expect(vLevelToCefrRank(4)).toBe(2)
    expect(vLevelToCefrRank(7)).toBe(3)
    expect(vLevelToCefrRank(9)).toBe(4)
    expect(vLevelToCefrRank(11)).toBe(5)
  })
})

describe('pickHubBooks', () => {
  it('new learner: A2–B1 first (recent order), then by distance, unknown last', () => {
    expect(ids(pickHubBooks(recent, null))).toEqual([
      'b1a', 'a2a', 'b1b', // band, recency kept
      'b2a', 'a1a', // distance 1
      'decameron', 'zarathustra', // distance 2
      'morte', // distance 3
      'none',
    ])
  })

  it('known level: nearest band first, ±1 next', () => {
    // V6 = B2 — 칸 + 1(V7)을 넘는 C1(V8)·C2 는 빠진다(6막 3차 R3-2)
    expect(ids(pickHubBooks(recent, 6))).toEqual(['b2a', 'b1a', 'b1b', 'a2a', 'a1a'])
    // V9 = C1
    expect(ids(pickHubBooks(recent, 9)).slice(0, 4)).toEqual(['decameron', 'zarathustra', 'morte', 'b2a'])
  })

  it('keeps the count limit and does not mutate input', () => {
    const copy = [...recent]
    expect(pickHubBooks(recent, null, 3)).toHaveLength(3)
    expect(pickHubBooks([], 4)).toEqual([])
    expect(recent).toEqual(copy)
  })
})

describe('pickHubBooks 학습자 칸 (6막 2차 #14)', () => {
  const rows = [
    { id: 'avonlea', cefr: 'B1', readableFromV: 7 },
    { id: 'tales', cefr: 'B1', readableFromV: 6 },
    { id: 'short', cefr: 'A2', readableFromV: 4 },
    { id: 'unknown', cefr: null },
  ]
  it('진단 칸 + 1 을 넘는 책과 칸을 전혀 모르는 책은 뺀다(6막 3차 R3-2)', () => {
    expect(ids(pickHubBooks(rows, 4))).toEqual(['short'])
  })
  it('미진단이면 거르지 않는다', () => {
    expect(pickHubBooks(rows, null)).toHaveLength(4)
  })
})

describe('6막 3차 R3-2 — readable_from_v 없으면 book_v_level', () => {
  it('Canterbury Tales(C1 · readable null · V9)는 V4 학습자에게 서지 않는다', () => {
    const rows = [
      { id: 'canterbury', cefr: 'C1', readableFromV: null, bookVLevel: 9 },
      { id: 'easy', cefr: 'A2', readableFromV: null, bookVLevel: 3 },
    ]
    expect(ids(pickHubBooks(rows, 4))).toEqual(['easy'])
    expect(pickHubBooks([rows[0]], 4)).toEqual([])
  })
  it('bookRung: readable 우선 · 없으면 book_v_level · 둘 다 없으면 null', () => {
    expect(bookRung({ readableFromV: 5, bookVLevel: 9 })).toBe(5)
    expect(bookRung({ readableFromV: null, bookVLevel: 9 })).toBe(9)
    expect(bookRung({ cefr: 'C1' })).toBe(8)
    expect(bookRung({})).toBeNull()
  })
  it('rungOrFilter: 질의 안에서 칸 + 1 상한 · 미진단이면 null', () => {
    expect(rungOrFilter(4)).toBe('readable_from_v.lte.5,and(readable_from_v.is.null,book_v_level.lte.5)')
    expect(rungOrFilter(null)).toBeNull()
  })
})
