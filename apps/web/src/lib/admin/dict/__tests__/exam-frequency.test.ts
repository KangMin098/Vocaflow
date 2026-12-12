// apps/web/src/lib/admin/dict/__tests__/exam-frequency.test.ts
import { describe, expect, it } from 'vitest'
import {
  kidSafeLabel,
  matchesExamFilter,
  parseExamFilter,
  parseKidSafeFilter,
  parsePresenceFilter,
  sumExamOccurrences,
} from '../exam-frequency'

describe('sumExamOccurrences', () => {
  it('학년을 합쳐 종류별·전체 출현을 낸다', () => {
    const m = sumExamOccurrences([
      { word: 'sky', kind: 'hakpyeong', occurrences: 3 },
      { word: 'sky', kind: 'hakpyeong', occurrences: 2 },
      { word: 'sky', kind: 'suneung', occurrences: 4 },
      { word: 'sea', kind: 'mock', occurrences: 1 },
      { word: 'sea', kind: 'other', occurrences: 2 },
      { word: 'zero', kind: 'mock', occurrences: 0 },
    ])
    expect(m.get('sky')).toEqual({ total: 9, hakpyeong: 5, mock: 0, suneung: 4 })
    expect(m.get('sea')).toEqual({ total: 3, hakpyeong: 0, mock: 1, suneung: 0 })
    expect(m.has('zero')).toBe(false)
  })
})

describe('필터 해석', () => {
  it('시험 출현 필터', () => {
    const t = { total: 4, hakpyeong: 0, mock: 4, suneung: 0 }
    expect(matchesExamFilter(t, 'any')).toBe(true)
    expect(matchesExamFilter(t, 'none')).toBe(false)
    expect(matchesExamFilter(t, 'mock')).toBe(true)
    expect(matchesExamFilter(t, 'suneung')).toBe(false)
    expect(matchesExamFilter(undefined, 'none')).toBe(true)
    expect(matchesExamFilter(undefined, 'any')).toBe(false)
  })
  it('URL 값은 허용 목록만', () => {
    expect(parseExamFilter('suneung')).toBe('suneung')
    expect(parseExamFilter('x')).toBeUndefined()
    expect(parseKidSafeFilter('unknown')).toBe('unknown')
    expect(parseKidSafeFilter('true')).toBeUndefined()
    expect(parsePresenceFilter('has')).toBe('has')
    expect(parsePresenceFilter('')).toBeUndefined()
  })
  it('kid_safe 라벨', () => {
    expect(kidSafeLabel(true)).toBe('예')
    expect(kidSafeLabel(false)).toBe('아니오')
    expect(kidSafeLabel(null)).toBe('미판정')
  })
})
