// apps/web/src/lib/library/__tests__/band-shelf-level.test.ts
import { describe, expect, it } from 'vitest'

import { childLevelCeiling, countShelfReadingKinds, coveredFirst, shelfEntryLevel, shelveForBand, withinRung } from '../band-shelf-catalog'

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

describe('6막 2차 N1·N2·#14 — 진열과 머리 숫자, 학습자 칸', () => {
  it('shelfEntryLevel: 혼자·함께 읽는 칸 중 낮은 쪽, 둘 다 없으면 null', () => {
    expect(shelfEntryLevel(5, 1)).toBe(1)
    expect(shelfEntryLevel(1, null)).toBe(1)
    expect(shelfEntryLevel(null, 2)).toBe(2)
    expect(shelfEntryLevel(null, undefined)).toBeNull()
  })
  it('함께 읽는 그림책은 혼자 칸이 높아도 미취학 서가에 오른다', () => {
    type P = { id: string; age: string; r: number | null; ra: number | null }
    const ps: P[] = [
      { id: 'mango', age: 'kids', r: 1, ra: 0 },
      { id: 'picture', age: 'kids', r: 5, ra: 1 },
      { id: 'hard', age: 'kids', r: 5, ra: null },
    ]
    const out = shelveForBand('preschool', ps, (p) => p.age, (p) => shelfEntryLevel(p.r, p.ra))
    const visible = out.filter((b) => !b.shelf_hidden)
    expect(visible.map((b) => b.id)).toEqual(['mango', 'picture'])
    const c = countShelfReadingKinds(visible, 2, (p) => p.r, (p) => p.ra, () => 12)
    expect(c).toEqual({ alone: 1, along: 1, alongNewWordsMedian: 12 })
    expect(c.alone + c.along).toBe(visible.length)
  })
  it('withinRung: 진단 칸 + 1 위는 빼고 칸 모르는 책·미진단은 그대로', () => {
    const rows = [{ v: 9 }, { v: 4 }, { v: null }, { v: 5 }, { v: 6 }]
    expect(withinRung(rows, 4, (r) => r.v).map((r) => r.v)).toEqual([4, null, 5])
    expect(withinRung(rows, null, (r) => r.v)).toHaveLength(5)
  })
})

describe('6막 3차 R3-1 — 그림책 아닌 책은 함께 읽는 칸으로 서가에 오르지 않는다', () => {
  it('Fifi and Teddy(readable 7 · read_along 1 · 그림책 아님)는 V7 로 본다', () => {
    expect(shelfEntryLevel(7, 1, false)).toBe(7)
    expect(shelfEntryLevel(7, 1, true)).toBe(1)
    const out = shelveForBand('preschool', [{ id: 'fifi', age: 'kids', lv: shelfEntryLevel(7, 1, false) }], (b) => b.age, (b) => b.lv)
    expect(out[0].shelf_hidden).toBe(true)
  })
  it('coveredFirst: 표지 있는 책 먼저, 나머지 순서 유지', () => {
    const rows = [{ id: 'a', c: null }, { id: 'b', c: 'x.png' }, { id: 'c', c: '' }, { id: 'd', c: 'y.png' }]
    expect(coveredFirst(rows, (r) => r.c).map((r) => r.id)).toEqual(['b', 'd', 'a', 'c'])
  })
})
