// apps/web/src/lib/play-content/__tests__/shop-rotation.test.ts
import { describe, expect, it } from 'vitest'
import { cleanPaid, saleDaysLeft, salePrice, weeklySale, weekOfDay } from '../shop-rotation'
import { coinBalance, decorSpent, PRICES, priceOf } from '../coins'
import { DECORATIONS } from '../decorations'
import type { PlayGrowth } from '../growth'

function growth(plays: number): PlayGrowth {
  const s = (total: number) => ({ total, today: 0, week: 0 })
  return { skills: { listen: s(plays), speak: s(0), read: s(0), write: s(0) }, words: { known: 0, met: 0, next: 10, previous: 0 }, listening: { week: null, lastWeek: null }, daysThisWeek: 0, playDays: 0 }
}

describe('이번 주 특가', () => {
  it('같은 주는 같은 3개, 서로 다르고 이벤트 아이템이 없다', () => {
    const a = weeklySale(2900)
    expect(a).toEqual(weeklySale(2900))
    expect(a).toHaveLength(3)
    expect(new Set(a.map(item => item.id)).size).toBe(3)
    for (const item of a) {
      const decoration = DECORATIONS.find(entry => entry.id === item.id)!
      expect(decoration.rule.kind).not.toBe('event')
      expect(item.price).toBe(PRICES[decoration.tier])
      expect(item.salePrice).toBe(Math.round(item.price * 0.8))
    }
  })
  it('주가 바뀌면 진열이 돈다', () => {
    const sets = new Set(Array.from({ length: 8 }, (_, index) => weeklySale(3000 + index).map(item => item.id).join(',')))
    expect(sets.size).toBeGreaterThan(4)
  })
  it('주 번호·남은 날은 월요일 시작', () => {
    // 일 번호 4 = 1970-01-05(월)
    expect(weekOfDay(4)).toBe(weekOfDay(10))
    expect(weekOfDay(11)).toBe(weekOfDay(4) + 1)
    expect(saleDaysLeft(4)).toBe(7)
    expect(saleDaysLeft(10)).toBe(1)
  })
  it('할인가는 1 이상', () => {
    expect(salePrice(30)).toBe(24)
    expect(salePrice(1)).toBe(1)
  })
})

describe('낸 값 기록과 지갑', () => {
  it('특가로 산 아이템은 낸 값만큼만 빠진다, 기록 없는 것은 정가', () => {
    const [first, second] = DECORATIONS.filter(entry => entry.rule.kind !== 'event').map(entry => entry.id)
    const paid = { [first]: 24 }
    expect(decorSpent([first, second], paid)).toBe(24 + priceOf(second))
    expect(coinBalance(growth(500), [first, second], 0, paid)).toBe(500 - 24 - priceOf(second))
    expect(coinBalance(growth(500), [first, second])).toBe(500 - priceOf(first) - priceOf(second))
  })
  it('저장값 정리: 모르는 아이템·음수·소수는 버린다', () => {
    const id = DECORATIONS[0].id
    expect(cleanPaid({ [id]: 24, nope: 5 })).toEqual({ [id]: 24 })
    expect(cleanPaid({ [id]: -1 })).toEqual({})
    expect(cleanPaid({ [id]: 2.5 })).toEqual({})
    expect(cleanPaid([1])).toEqual({})
    expect(cleanPaid(null)).toEqual({})
  })
})
