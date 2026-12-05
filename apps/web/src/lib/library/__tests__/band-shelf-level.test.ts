// apps/web/src/lib/library/__tests__/band-shelf-level.test.ts
import { describe, expect, it } from 'vitest'

import { childLevelCeiling, shelveForBand } from '../band-shelf-catalog'

type B = { id: string; age: string | null; v: number | null }
const age = (b: B) => b.age
const lvl = (b: B) => b.v
const items: B[] = [
  { id: 'cat', age: 'kids', v: 1 },
  { id: 'proposal', age: 'all', v: 8 },
  { id: 'trifles', age: 'teen', v: 9 },
  { id: 'unknown-v', age: 'kids', v: null },
  { id: 'mid', age: 'all', v: 5 },
]

describe('shelveForBand 칸 상한 (6막 결함 #3)', () => {
  it('미취학: all 이어도 V2 위는 기본 서가에서 숨긴다 · teen 은 뺀다', () => {
    const out = shelveForBand('preschool', items, age, lvl)
    expect(out.map((b) => b.id)).toEqual(['cat', 'proposal', 'unknown-v', 'mid'])
    expect(out.filter((b) => !b.shelf_hidden).map((b) => b.id)).toEqual(['cat'])
  })
  it('초등: V6 까지는 기본 서가', () => {
    const out = shelveForBand('elementary', items, age, lvl)
    expect(out.filter((b) => !b.shelf_hidden).map((b) => b.id)).toEqual(['cat', 'mid'])
  })
  it('levelOf 없이 부르면 예전처럼 연령대만', () => {
    const out = shelveForBand('preschool', items, age)
    expect(out.filter((b) => !b.shelf_hidden).map((b) => b.id)).toEqual(['cat', 'proposal', 'unknown-v', 'mid'])
  })
  it('중등 이상은 칸으로 거르지 않는다', () => {
    expect(childLevelCeiling('middle')).toBeNull()
    expect(childLevelCeiling('preschool')).toBe(2)
    const out = shelveForBand('general', items, age, lvl)
    expect(out.find((b) => b.id === 'proposal')?.shelf_hidden).toBeUndefined()
  })
})
