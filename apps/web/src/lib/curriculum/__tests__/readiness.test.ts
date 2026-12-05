// apps/web/src/lib/curriculum/__tests__/readiness.test.ts
import { describe, expect, it } from 'vitest'

import { bandBySlug, BANDS, isTypical, nextBand, passedLevels, shelfRange } from '../bands'
import {
  DEFAULT_THRESHOLDS,
  emptySupply,
  mostLacking,
  parseCanDo,
  parseGraduation,
  parseThresholds,
  readinessOf,
  supplyByLevel,
  type RungSupply,
} from '../readiness'

function supply(book: number, article: number, word_set: number): RungSupply {
  const s = emptySupply()
  s.book.published = book
  s.article.published = article
  s.word_set.published = word_set
  return s
}

describe('준비 상태', () => {
  it('문턱 키가 없으면 기본값(10 · 30 · 5)', () => {
    expect(parseThresholds({ known_words_min: null })).toEqual(DEFAULT_THRESHOLDS)
    expect(parseThresholds(null)).toEqual(DEFAULT_THRESHOLDS)
    expect(parseThresholds({ readable_books_min: 3, word_sets_min: -1, published_articles_min: '12' })).toEqual({
      readable_books_min: 3,
      published_articles_min: 12,
      word_sets_min: 5,
    })
  })

  it('셋 다 문턱 이상이면 열림 · 하나라도 있으면 부분 열림 · 없으면 준비 중', () => {
    expect(readinessOf(supply(10, 30, 5), DEFAULT_THRESHOLDS)).toBe('open')
    expect(readinessOf(supply(9, 30, 5), DEFAULT_THRESHOLDS)).toBe('partial')
    expect(readinessOf(supply(0, 0, 1), DEFAULT_THRESHOLDS)).toBe('partial')
    expect(readinessOf(supply(0, 0, 0), DEFAULT_THRESHOLDS)).toBe('pending')
  })

  it('공급을 못 읽으면 0 이 아니라 준비 중', () => {
    expect(readinessOf(null, DEFAULT_THRESHOLDS)).toBe('pending')
  })

  it('RPC 행을 칸별로 묶고 범위 밖은 버린다', () => {
    const m = supplyByLevel([
      { level: 3, asset: 'book', published: 1, candidates: 0 },
      { level: 3, asset: 'word_set', published: '4', candidates: '2' },
      { level: 12, asset: 'book', published: 9, candidates: 0 },
      { level: 2, asset: 'poster', published: 9, candidates: 0 },
    ])
    expect([...m.keys()]).toEqual([3])
    expect(m.get(3)?.word_set).toEqual({ published: 4, candidates: 2 })
  })

  it('가장 모자란 칸 — 큰 순, 같으면 낮은 칸, 열린 칸·모르는 칸은 빠진다', () => {
    const rungs = [
      { level: 0, supply: supply(0, 0, 0), thresholds: DEFAULT_THRESHOLDS },
      { level: 1, supply: supply(0, 0, 4), thresholds: DEFAULT_THRESHOLDS },
      { level: 2, supply: supply(0, 0, 0), thresholds: DEFAULT_THRESHOLDS },
      { level: 7, supply: supply(12, 49, 176), thresholds: DEFAULT_THRESHOLDS },
      { level: 9, supply: null, thresholds: DEFAULT_THRESHOLDS },
    ]
    expect(mostLacking(rungs).map((r) => r.level)).toEqual([0, 2, 1])
  })
})

describe('단계 카드 자료', () => {
  it('can_do 는 배열과 영역별 객체를 모두 받는다', () => {
    expect(parseCanDo(['소리를 가려낸다', '', 3])).toEqual({ kind: 'list', items: ['소리를 가려낸다'] })
    const areas = parseCanDo({ listening: ['듣는다'], reading: [], vocabulary: ['낱말 900'] })
    expect(areas.kind).toBe('areas')
    if (areas.kind === 'areas') expect(areas.areas.map((a) => a.label)).toEqual(['듣기', '어휘'])
    expect(parseCanDo(null)).toEqual({ kind: 'list', items: [] })
  })

  it('졸업 기준 — 목표 낱말 수가 없으면 null', () => {
    expect(parseGraduation({ criteria: ['읽는다'], word_target: null })).toEqual({ criteria: ['읽는다'], wordTarget: null })
    expect(parseGraduation({ criteria: [], word_target: 900 }).wordTarget).toBe(900)
  })
})

describe('구간', () => {
  it('겹치는 범위와 흔히 서는 칸', () => {
    const high = bandBySlug('high')!
    expect([high.min, high.max]).toEqual([3, 8])
    expect(isTypical(high, 6)).toBe(true)
    expect(isTypical(high, 5)).toBe(false)
    expect(isTypical(bandBySlug('adult')!, 5)).toBe(false)
    expect(shelfRange(bandBySlug('adult')!)).toEqual({ min: 0, max: 11 })
    expect(nextBand('high')?.slug).toBe('adult')
    expect(nextBand('general')).toBeNull()
    expect(BANDS).toHaveLength(5)
  })

  it('지나온 칸 — 기록이 없으면 현재 이하, 있으면 기록과 현재', () => {
    expect(passedLevels(null, null)).toEqual([])
    expect(passedLevels(2, null)).toEqual([0, 1, 2])
    expect(passedLevels(4, [{ from_level: 2, to_level: 4 }, { from_level: 4, to_level: 6 }])).toEqual([2, 4])
  })
})
