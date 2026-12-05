// apps/web/src/lib/learner/__tests__/band-shelf.test.ts
import { describe, expect, it } from 'vitest'
import { applyBandShelf, isOnShelf, type AgeBand } from '@/lib/learner/band-shelf'

const items: { id: string; age_band: AgeBand | null }[] = [
  { id: 'k', age_band: 'kids' },
  { id: 'a', age_band: 'all' },
  { id: 't', age_band: 'teen' },
  { id: 'x', age_band: 'adult' },
  { id: 'n', age_band: null },
]
const ids = (r: { id: string }[]) => r.map((i) => i.id)

describe('band-shelf', () => {
  it('미취학·초등은 kids·all 만, kids 먼저', () => {
    expect(ids(applyBandShelf('preschool', items))).toEqual(['k', 'a'])
    expect(ids(applyBandShelf('elementary', items, 'search'))).toEqual(['k', 'a'])
  })
  it('중등은 adult 를 빼고 teen·all 을 앞에, 미판정은 맨 뒤', () => {
    expect(ids(applyBandShelf('middle', items))).toEqual(['a', 't', 'k', 'n'])
  })
  it('고등은 기본 목록에서 kids·adult 를 빼고 검색에서는 kids 를 연다', () => {
    expect(ids(applyBandShelf('high', items))).toEqual(['a', 't', 'n'])
    expect(ids(applyBandShelf('high', items, 'search'))).toEqual(['a', 't', 'k', 'n'])
  })
  it('adult 는 일반만', () => {
    expect(ids(applyBandShelf('general', items))).toEqual(['a', 't', 'x', 'n'])
    expect(isOnShelf('high', 'adult', 'search')).toBe(false)
    expect(isOnShelf('general', 'kids', 'search')).toBe(true)
  })
})
