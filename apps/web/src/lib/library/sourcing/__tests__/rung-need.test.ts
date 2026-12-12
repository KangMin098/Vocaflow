// apps/web/src/lib/library/sourcing/__tests__/rung-need.test.ts
import { describe, expect, it } from 'vitest'
import { heldAtRung, sortByRungNeed, validRung } from '../score'

const c = (key: string, rung: number | null) => ({ key, rung })
const get = (x: { rung: number | null }) => x.rung

describe('sortByRungNeed', () => {
  const held = new Map([[2, 10], [3, 1], [4, 5]])
  const items = [c('a', 2), c('b', null), c('c', 3), c('d', 4), c('e', null), c('f', 3), c('g', 7)]

  it('보유가 적은 칸 후보가 위로 — 없는 칸은 0권, 칸 없음은 기존 순서로 뒤', () => {
    expect(sortByRungNeed(items, get, held).map((x) => x.key)).toEqual(['g', 'c', 'f', 'd', 'a', 'b', 'e'])
  })
  it('original 은 입력 순서 그대로이고 원본을 바꾸지 않는다', () => {
    const out = sortByRungNeed(items, get, held, 'original')
    expect(out.map((x) => x.key)).toEqual(['a', 'b', 'c', 'd', 'e', 'f', 'g'])
    expect(out).not.toBe(items)
  })
  it('범위 밖 칸은 칸 없음으로 본다', () => {
    expect(validRung(12)).toBeNull()
    expect(validRung(-1)).toBeNull()
    expect(validRung(2.5)).toBeNull()
    expect(validRung(0)).toBe(0)
    expect(sortByRungNeed([c('x', 99), c('y', 3)], get, held).map((x) => x.key)).toEqual(['y', 'x'])
  })
  it('Record 도 받는다', () => {
    expect(heldAtRung({ 5: 3 }, 5)).toBe(3)
    expect(heldAtRung({ 5: 3 }, 6)).toBe(0)
  })
})
