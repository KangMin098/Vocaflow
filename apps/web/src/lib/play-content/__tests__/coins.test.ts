// apps/web/src/lib/play-content/__tests__/coins.test.ts
import { describe, expect, it } from 'vitest'
import { coinBalance, coinsEarned, economyProjection, LEARNER_PROFILES, PRICES, priceOf, shopItems } from '../coins'
import { DECORATIONS } from '../decorations'
import { CARE_ITEMS } from '../pet-care'
import { FURNITURE } from '../home'
import { SEEDS } from '../garden'
import { computeGrowth, type GrowthMemory, type GrowthReceipt, type PlayGrowth } from '../growth'
import { EMPTY_HOME } from '../home'
import { EMPTY_GARDEN } from '../garden'
import { buyGood, EMPTY_MARKET, ledgerFromRecords, ledgerTotals, sellFlower, type LedgerRecords } from '../market'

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

describe('시간만 흐를 때 — 금화 잔액은 줄지 않는다', () => {
  const DAY = 86_400_000
  const now = new Date(Date.UTC(2026, 11, 12, 3))
  const later = new Date(now.getTime() + 30 * DAY)
  // 지난 열흘 동안 하루 6판(듣기·읽기) — 기록 자체는 그대로 둔다
  const receipts: GrowthReceipt[] = Array.from({ length: 60 }, (_, i) => ({ kind: i % 2 ? 'listen-find' : 'read-pick', correct: true, assisted: false, at: new Date(now.getTime() - Math.floor(i / 6) * DAY) }))
  const remembered: GrowthMemory[] = Array.from({ length: 25 }, () => ({ retrievability: 0.95, reviews: 3, everKnown: true }))
  // 30일 뒤에는 복습을 안 해서 지금 기억 확률이 떨어졌다(쉬면 known 은 준다) — 한 번 기억한 사실(everKnown)은 그대로
  const faded: GrowthMemory[] = remembered.map(item => ({ ...item, retrievability: 0.4 }))

  it('같은 증거 + 30일 뒤: 번 금화가 같다(낱말 금화는 누적 기억 낱말 기준)', () => {
    const today = computeGrowth(receipts, remembered, now)
    const month = computeGrowth(receipts, faded, later)
    expect(month.words.known).toBeLessThan(today.words.known)
    expect(coinsEarned(month)).toEqual(coinsEarned(today))
    expect(coinsEarned(today).total).toBeGreaterThan(0)
  })

  it('같은 증거 + 30일 뒤: 지갑(장부 잔액)이 같다 — 이번 주 칸이 지나가도 들어온·쓴 합은 그대로', () => {
    const growthNow = computeGrowth(receipts, remembered, now)
    const growthLater = computeGrowth(receipts, faded, later)
    const garden = { ...EMPTY_GARDEN, vase: ['daisy' as const], paid: 6, refunded: 5, earned: 1, harvests: 1 }
    const market = buyGood(sellFlower(EMPTY_MARKET, garden, 'daisy'), 'story-1', 1_000)
    const day = Math.floor(now.getTime() / DAY)
    const base: Omit<LedgerRecords, 'growth' | 'today'> = {
      bought: ['star-lamp'], paid: {}, care: [{ item: 'cookie', day }, { item: 'ball', day: day - 3 }], careFolded: 15, home: EMPTY_HOME, garden, market, claims: [],
    }
    const before = ledgerTotals(ledgerFromRecords({ ...base, growth: growthNow, today: day }))
    const after = ledgerTotals(ledgerFromRecords({ ...base, growth: growthLater, today: day + 30 }))
    expect(after).toEqual(before)
    // 지갑 정본 식: 돌봄(5 + 10 + 접힌 15) + 정원 순지출(6 − 5) − 수확 이득 1 − 장터 순수입(판 데이지 1 − 그림책 40)
    expect(after.balance).toBe(coinBalance(growthLater, ['star-lamp'], 5 + 10 + 15 + (6 - 5) - 1 - (1 - 40)))
  })
})
