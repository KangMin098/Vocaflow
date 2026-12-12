// apps/web/src/lib/play-content/__tests__/coins.test.ts
import { describe, expect, it } from 'vitest'
import { coinBalance, coinsEarned, economyProjection, LEARNER_PROFILES, PRICES, priceOf, shopItems } from '../coins'
import { DECORATIONS } from '../decorations'
import { CARE_ITEMS } from '../pet-care'
import { FURNITURE } from '../home'
import { SEEDS } from '../garden'
import type { PlayGrowth } from '../growth'

function growth(plays = 0, known = 0, playDays = 0): PlayGrowth {
  const s = (total: number) => ({ total, today: 0, week: 0 })
  return { skills: { listen: s(plays), speak: s(0), read: s(0), write: s(0) }, words: { known, met: known, next: 10, previous: 0 }, listening: { week: null, lastWeek: null }, daysThisWeek: 0, playDays }
}

describe('금화 — 실제 기록에서만 벌고, 고정가로 쓴다', () => {
  it('놀이 1 · 낱말 1 · 논 날 2', () => {
    expect(coinsEarned(growth(10, 5, 3))).toEqual({ plays: 10, words: 5, days: 6, total: 21 })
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

describe('금화 경제 균형 — 학습자 3유형', () => {
  const { light, typical, heavy } = LEARNER_PROFILES
  const snacks = CARE_ITEMS.filter(item => item.kind === 'snack').map(item => item.price)
  const everything = DECORATIONS.reduce((sum, d) => sum + PRICES[d.tier], 0)
    + CARE_ITEMS.reduce((sum, i) => sum + i.price, 0)
    + FURNITURE.reduce((sum, f) => sum + f.price, 0)
    + SEEDS.reduce((sum, s) => sum + s.price, 0)
  const mostExpensive = Math.max(...Object.values(PRICES), ...FURNITURE.map(f => f.price), ...CARE_ITEMS.map(i => i.price), ...SEEDS.map(s => s.price))
  const daysToAfford = (price: number) => { let d = 0; while (economyProjection(typical, d) < price) d++; return d }

  it('1·7·30일 예상치', () => {
    expect([1, 7, 30].map(d => economyProjection(light, d))).toEqual([6, 42, 180])
    expect([1, 7, 30].map(d => economyProjection(typical, d))).toEqual([11, 77, 330])
    expect([1, 7, 30].map(d => economyProjection(heavy, d))).toEqual([25, 175, 750])
  })

  it('보통 학습자는 1주 뒤 1단계 장식 하나와 간식을 살 수 있다', () => {
    expect(economyProjection(typical, 7)).toBeGreaterThanOrEqual(PRICES[1] + Math.min(...snacks) * 2)
  })

  it('누구도 7일 안에 전부 살 수 없다', () => {
    for (const p of [light, typical, heavy]) expect(economyProjection(p, 7)).toBeLessThan(everything)
  })

  it('보통 학습자가 가장 비싼 아이템을 사는 데 약 30~60일', () => {
    const days = daysToAfford(mostExpensive)
    expect(days).toBeGreaterThanOrEqual(25)
    expect(days).toBeLessThanOrEqual(60)
  })
})
