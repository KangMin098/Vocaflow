// apps/web/src/lib/play-content/__tests__/coins.test.ts
import { describe, expect, it } from 'vitest'
import { coinBalance, coinsEarned, PRICES, priceOf, shopItems } from '../coins'
import type { PlayGrowth } from '../growth'

function growth(plays = 0, known = 0, playDays = 0): PlayGrowth {
  const s = (total: number) => ({ total, today: 0, week: 0 })
  return { skills: { listen: s(plays), speak: s(0), read: s(0), write: s(0) }, words: { known, met: known, next: 10, previous: 0 }, listening: { week: null, lastWeek: null }, daysThisWeek: 0, playDays }
}

describe('금화 — 실제 기록에서만 벌고, 고정가로 쓴다', () => {
  it('놀이 1 · 낱말 2 · 논 날 5', () => {
    expect(coinsEarned(growth(10, 5, 3))).toEqual({ plays: 10, words: 10, days: 15, total: 35 })
    expect(coinsEarned(growth())).toMatchObject({ total: 0 })
  })

  it('산 만큼 줄고, 음수가 되지 않는다', () => {
    expect(coinBalance(growth(100), ['star-lamp'])).toBe(100 - PRICES[1])
    expect(coinBalance(growth(10), ['treasure'])).toBe(0)
  })

  it('상점은 잠긴 일반 아이템만, 싼 것부터, 살 수 있는지 표시', () => {
    const items = shopItems(growth(40), [], [])
    expect(items.length).toBeGreaterThan(0)
    expect(items.every((item, index) => index === 0 || items[index - 1].price <= item.price)).toBe(true)
    expect(items.some(item => item.id === 'straw-hat')).toBe(false)
    expect(items.find(item => item.price === PRICES[1])?.affordable).toBe(true)
    expect(items.find(item => item.price === PRICES[4])?.affordable).toBe(false)
    expect(shopItems(growth(40), [], ['star-lamp']).some(item => item.id === 'star-lamp')).toBe(false)
    expect(priceOf('treasure')).toBe(PRICES[4])
  })
})
