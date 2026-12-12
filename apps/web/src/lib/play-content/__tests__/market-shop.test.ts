// apps/web/src/lib/play-content/__tests__/market-shop.test.ts
// 장터 한 곳 상점: 장부 = 지갑(들어온 합 − 쓴 합 = 잔액) · 0 줄 숨김 · 부엉이 주문서(하루 한 장, 결정적, 벌칙 없음)
import { describe, expect, it } from 'vitest'
import { coinBalance } from '../coins'
import { EMPTY_GARDEN, flowerSellPrice, gardenEarned, gardenSpent, SEEDS, type GardenState, type SeedId } from '../garden'
import { EMPTY_HOME, homeSpent, type HomeState } from '../home'
import { careSpent, type CareRecord } from '../pet-care'
import { trackCoins } from '../seasons'
import { SOUVENIR_PRICE, type TripState } from '../expedition'
import type { DecorationId } from '../decorations'
import type { PlayGrowth } from '../growth'
import {
  checkOrder, cleanMarket, deliverOrder, EMPTY_MARKET, flowersLeft, ledgerFromRecords, ledgerSide, ledgerTotals, marketEarned,
  ORDER_BONUS, orderDone, orderEarned, owlOrder, salesEarned, sellFlower, souvenirsLeft, type LedgerRecords, type MarketState,
} from '../market'

function growth(total: number, week: number, playDays: number, daysThisWeek: number, known: number): PlayGrowth {
  const s = (t: number, w: number) => ({ total: t, today: 0, week: w })
  return { skills: { listen: s(total, week), speak: s(0, 0), read: s(0, 0), write: s(0, 0) }, words: { known, met: known, next: 10, previous: 0 }, listening: { week: null, lastWeek: null }, daysThisWeek, playDays }
}

/** 지갑 정본(useWallet = coinBalance + useOtherSpent)과 같은 식 */
function wallet(records: LedgerRecords): number {
  const other = careSpent(records.care) + homeSpent(records.home) + gardenSpent(records.garden) - gardenEarned(records.garden)
    - trackCoins(records.claims) - marketEarned(records.market, records.garden)
  return coinBalance(records.growth, records.bought, other, records.paid)
}

const TODAY = 20_800
const garden: GardenState = { ...EMPTY_GARDEN, vase: ['tulip', 'tulip', 'tulip', 'daisy', 'rose'], paid: 64, refunded: 30, earned: 7 }
const home: HomeState = { ...EMPTY_HOME, owned: ['sun-rug'] }
const care: CareRecord[] = [{ item: 'cookie', day: TODAY - 20 }, { item: 'ball', day: TODAY - 9 }, { item: 'cake', day: TODAY }]
const trips: TripState = { trip: null, album: [{ place: 'word-forest', companionId: 'c', souvenir: '낱말 나뭇잎', en: 'a', ko: 'a', n: 1 }] }

function records(over: Partial<LedgerRecords> = {}): LedgerRecords {
  return {
    growth: growth(400, 24, 40, 3, 120), bought: ['star-lamp'], paid: {}, care, home, garden,
    market: { ...EMPTY_MARKET, soldFlowers: { daisy: 1 }, soldSouvenirs: [1] }, claims: ['track:spring:2027:1', 'track:spring:2027:3'], today: TODAY, ...over,
  }
}

describe('금화 장부 = 지갑', () => {
  it('들어온 합 − 쓴 합 = 잔액(이번 주 밖의 놀이·논 날·돌봄 포함)', () => {
    const r = records()
    const totals = ledgerTotals(ledgerFromRecords(r))
    expect(totals.balance).toBe(wallet(r))
    expect(totals.balance).toBeGreaterThan(0)
    const ledger = ledgerFromRecords(r)
    expect(ledger.income.find(line => line.key === 'before')?.amount).toBe((400 - 24) + (40 - 3) * 2)
    expect(ledger.spend.find(line => line.key === 'care-before')?.amount).toBe(5 + 10)
  })

  it('특가로 낸 값·주문서·수확 이득·이벤트까지 여러 경우에 늘 같다', () => {
    const cases: Partial<LedgerRecords>[] = [
      {},
      { paid: { 'star-lamp': 24 } as Partial<Record<DecorationId, number>> },
      { growth: growth(0, 0, 0, 0, 0), bought: [], care: [], home: EMPTY_HOME, garden: EMPTY_GARDEN, market: EMPTY_MARKET, claims: [] },
      { market: { ...EMPTY_MARKET, orders: [{ day: TODAY - 1, seed: 'tulip', count: 2 }, { day: TODAY, count: 1, souvenir: 1 }] } },
      { growth: growth(12, 30, 2, 5, 3) }, // 깨진 기록: 이번 주가 누적보다 크다
    ]
    for (const over of cases) {
      const r = records(over)
      expect(ledgerTotals(ledgerFromRecords(r)).balance).toBe(wallet(r))
    }
  })

  it('지갑이 0에서 멈추면 그 차이를 한 줄로 보여 식을 맞춘다', () => {
    const r = records({ growth: growth(5, 0, 0, 0, 0), bought: ['treasure'] })
    const ledger = ledgerFromRecords(r)
    expect(wallet(r)).toBe(0)
    expect(ledgerTotals(ledger).balance).toBe(0)
    expect(ledger.income.at(-1)?.key).toBe('floor')
  })

  it('금액 0 인 줄은 보이지 않는다(「-0」 없음)', () => {
    const ledger = ledgerFromRecords(records({ growth: growth(10, 0, 1, 0, 0), care: [], bought: [], home: EMPTY_HOME, garden: EMPTY_GARDEN, market: EMPTY_MARKET, claims: [] }))
    for (const tone of ['in', 'out'] as const) for (const scope of ['week', 'total'] as const) {
      expect(ledgerSide(ledger, tone, scope).every(line => line.amount > 0)).toBe(true)
    }
    expect(ledgerSide(ledger, 'out', 'week')).toEqual([])
    expect(ledgerSide(ledger, 'in', 'week')).toEqual([])
  })
})

describe('부엉이 주문서', () => {
  it('일 번호만으로 정해지고 하루 한 장이다', () => {
    expect(owlOrder(TODAY)).toEqual(owlOrder(TODAY))
    const week = Array.from({ length: 60 }, (_, i) => owlOrder(TODAY + i))
    expect(new Set(week.map(order => order.english)).size).toBeGreaterThan(10)
    expect(week.some(order => order.kind === 'souvenir')).toBe(true)
    for (const order of week) {
      expect(order.english).toMatch(/^[A-Z][A-Za-z ,']+[.?]$/)
      if (order.kind === 'flower') {
        expect(order.count).toBeGreaterThanOrEqual(1)
        expect(order.count).toBeLessThanOrEqual(3)
        expect(order.reward).toBe(order.count * flowerSellPrice(order.seed!) + ORDER_BONUS)
        if (order.count > 1) expect(order.english).toMatch(/\b(two|three|Two|Three)\b/)
      } else {
        expect(order.reward).toBe(SOUVENIR_PRICE + ORDER_BONUS)
      }
    }
  })

  const flowerDay = Array.from({ length: 200 }, (_, i) => TODAY + i).find(day => owlOrder(day).kind === 'flower' && owlOrder(day).count >= 2)!
  const souvenirDay = Array.from({ length: 200 }, (_, i) => TODAY + i).find(day => owlOrder(day).kind === 'souvenir')!

  it('틀리면 그대로(벌칙 없음), 맞으면 한 번만 납품되고 꽃이 줄고 금화가 는다', () => {
    const order = owlOrder(flowerDay)
    const seed = order.seed as SeedId
    const other = SEEDS.find(item => item.id !== seed)!.id
    const vase: GardenState = { ...EMPTY_GARDEN, vase: Array<SeedId>(3).fill(seed) }
    const market: MarketState = EMPTY_MARKET
    expect(checkOrder(market, vase, trips, order, { seed: other, count: order.count })).toBe('wrong-kind')
    expect(checkOrder(market, vase, trips, order, { seed, count: order.count === 3 ? 2 : 3 })).toBe('wrong-count')
    expect(checkOrder(market, EMPTY_GARDEN, trips, order, { seed, count: order.count })).toBe('not-enough')
    expect(deliverOrder(market, vase, trips, order, { seed: other, count: order.count })).toBe(market)
    const done = deliverOrder(market, vase, trips, order, { seed, count: order.count })
    expect(orderDone(done, flowerDay)).toBe(true)
    expect(flowersLeft(done, vase)[seed]).toBe(3 - order.count)
    expect(marketEarned(done, vase) - marketEarned(market, vase)).toBe(order.reward)
    expect(orderEarned(done, vase)).toBe(order.reward)
    expect(salesEarned(done, vase)).toBe(0)
    expect(checkOrder(done, vase, trips, order, { seed, count: order.count })).toBe('done')
    expect(deliverOrder(done, vase, trips, order, { seed, count: order.count })).toBe(done)
  })

  it('기념품 주문은 아직 안 판 기념품 하나로 납품하고, 납품한 기념품은 다시 팔 수 없다', () => {
    const order = owlOrder(souvenirDay)
    expect(checkOrder(EMPTY_MARKET, EMPTY_GARDEN, trips, order, { seed: 'daisy', count: 1 })).toBe('wrong-kind')
    expect(checkOrder({ ...EMPTY_MARKET, soldSouvenirs: [1] }, EMPTY_GARDEN, trips, order, { souvenir: 1 })).toBe('not-enough')
    const done = deliverOrder(EMPTY_MARKET, EMPTY_GARDEN, trips, order, { souvenir: 1 })
    expect(souvenirsLeft(done, trips)).toEqual([])
    expect(marketEarned(done)).toBe(SOUVENIR_PRICE + ORDER_BONUS)
  })

  it('판 꽃과 납품 꽃을 합쳐 꽃병보다 많이 세지 않는다', () => {
    const vase: GardenState = { ...EMPTY_GARDEN, vase: ['tulip', 'tulip'] }
    const sold = sellFlower(sellFlower(EMPTY_MARKET, vase, 'tulip'), vase, 'tulip')
    const forged: MarketState = { ...sold, orders: [{ day: 1, seed: 'tulip', count: 2 }] }
    expect(orderEarned(forged, vase)).toBe(0)
    expect(marketEarned(forged, vase)).toBe(2 * flowerSellPrice('tulip'))
  })

  it('저장값 정리: 하루 한 장 · 아는 꽃 · 1~3송이만', () => {
    const cleaned = cleanMarket({ orders: [{ day: 5, seed: 'tulip', count: 2 }, { day: 5, seed: 'rose', count: 1 }, { day: 6, seed: 'nope', count: 1 }, { day: 7, seed: 'daisy', count: 9 }, { day: 8, souvenir: 2, count: 1 }, 'x'] })
    expect(cleaned.orders).toEqual([{ day: 5, seed: 'tulip', count: 2 }, { day: 8, count: 1, souvenir: 2 }])
    expect('orders' in cleanMarket({})).toBe(false)
  })
})
