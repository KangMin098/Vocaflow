// apps/web/src/lib/curriculum/__tests__/reading-lines.test.ts
// 낮은 구간 「두 가지 읽기」 두 줄 — 로더(중앙값)와 문구. 모르면 「집계 준비 중」, 0 으로 접지 않는다.

import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { loadBandReadAlongStats, medianOf } from '../load'
import { readingLineText, readingLines, shelfReadingLines, wantsReadingLines } from '../reading-lines'

type Row = Record<string, unknown>

function rangeClient(rows: Row[] | null, errorMessage?: string) {
  let lo = -Infinity
  let hi = Infinity
  const q = {
    select: () => q,
    eq: () => q,
    gte: (_c: string, v: number) => ((lo = v), q),
    lte: (_c: string, v: number) => ((hi = v), q),
    limit: () =>
      Promise.resolve(
        errorMessage
          ? { data: null, error: { code: '42703', message: errorMessage } }
          : { data: (rows ?? []).filter((r) => (r['read_along_from_v'] as number) >= lo && (r['read_along_from_v'] as number) <= hi), error: null },
      ),
  }
  return { from: () => q }
}

describe('medianOf', () => {
  it('홀수·짝수·빈 목록', () => {
    expect(medianOf([9, 1, 5])).toBe(5)
    expect(medianOf([1, 2, 3, 6])).toBe(3) // (2+3)/2 = 2.5 → 반올림 3
    expect(medianOf([])).toBeNull()
  })
})

describe('loadBandReadAlongStats', () => {
  it('서가에 오르는 책만 세고 새 낱말 수는 중앙값', async () => {
    const db = rangeClient([
      { read_along_from_v: 1, age_band: 'kids', new_words_at_read_along: 4 },
      { read_along_from_v: 2, age_band: 'all', new_words_at_read_along: 12 },
      { read_along_from_v: 2, age_band: 'kids', new_words_at_read_along: 7 },
      { read_along_from_v: 2, age_band: 'kids', new_words_at_read_along: null },
      { read_along_from_v: 2, age_band: 'adult', new_words_at_read_along: 99 },
      { read_along_from_v: 7, age_band: 'kids', new_words_at_read_along: 1 },
    ])
    expect(await loadBandReadAlongStats(db, 'elementary', 0, 3)).toEqual({ count: 4, newWordsMedian: 7 })
  })

  it('잰 책이 없으면 새 낱말은 null', async () => {
    const db = rangeClient([{ read_along_from_v: 1, age_band: 'kids', new_words_at_read_along: null }])
    expect(await loadBandReadAlongStats(db, 'preschool', 0, 1)).toEqual({ count: 1, newWordsMedian: null })
  })

  it('못 읽으면 null', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(await loadBandReadAlongStats(rangeClient(null, 'boom'), 'preschool', 0, 2)).toBeNull()
    spy.mockRestore()
  })
})

describe('readingLines', () => {
  it('두 줄 문구', () => {
    const [alone, along] = readingLines({ book: 3, article: 1200 }, { count: 41, newWordsMedian: 9 })
    expect(readingLineText(alone)).toBe('혼자 읽는 글·책 1,203')
    expect(readingLineText(along)).toBe('함께 읽는 그림책 41 · 새 낱말 9개')
  })

  it('모르면 「집계 준비 중」 — 한쪽만 못 읽어도 합계를 내지 않는다', () => {
    const [alone, along] = readingLines({ book: 3, article: null }, null)
    expect(readingLineText(alone)).toBe('혼자 읽는 글·책 집계 준비 중')
    expect(readingLineText(along)).toBe('함께 읽는 그림책 집계 준비 중')
  })

  it('실측 0 은 0 이고, 새 낱말을 모르면 수만', () => {
    const [alone, along] = readingLines({ book: 0, article: 0 }, { count: 0, newWordsMedian: null })
    expect(alone.value).toBe('0')
    expect(along.value).toBe('0')
  })

  it('미취학·초등만', () => {
    expect(wantsReadingLines('preschool')).toBe(true)
    expect(wantsReadingLines('elementary')).toBe(true)
    expect(wantsReadingLines('high')).toBe(false)
    expect(wantsReadingLines(null)).toBe(false)
  })
})

describe('shelfReadingLines (6막 2차 N2)', () => {
  it('진열 수 그대로 — 책만 센다', () => {
    const [alone, along] = shelfReadingLines({ alone: 1, along: 1, alongNewWordsMedian: 12 })
    expect(readingLineText(alone)).toBe('혼자 읽는 책 1')
    expect(readingLineText(along)).toBe('함께 읽는 그림책 1 · 새 낱말 12개')
  })
})
