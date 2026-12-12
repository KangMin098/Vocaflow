// apps/web/src/lib/play-content/__tests__/market-trim.test.ts
// 선물·주문 기록 길이 한도(선물 300 · 주문 400): 오래된 기록을 잘라도 쓴 꽃·기념품과 번 금화가 그대로다.
// 잘린 꽃을 다시 팔 수 없고(되팔기 구멍 없음), 주문서 수입이 줄지 않으며(지갑이 줄지 않음), 장부 식(들어온 − 쓴 = 지갑)이 맞는다.
import { describe, expect, it } from 'vitest'
import { coinBalance } from '../coins'
import { EMPTY_GARDEN, flowerSellPrice, gardenEarned, gardenSpent, SEEDS, type GardenState, type SeedId } from '../garden'
import { EMPTY_HOME, homeSpent } from '../home'
import { careSpent } from '../pet-care'
import { trackCoins } from '../seasons'
import { SOUVENIR_PRICE, type TripState } from '../expedition'
import type { PlayGrowth } from '../growth'
import {
  cleanMarket, deliverOrder, EMPTY_MARKET, flowersLeft, flowersUsed, giftFlower, ledgerFromRecords, ledgerTotals, MAIN_ORDER_BONUS, marketEarned,
  ORDER_WINDOW, orderEarned, owlOrder, sellFlower, sellSouvenir, souvenirsLeft, type LedgerRecords, type MarketState, type OrderRecord,
} from '../market'

const GIFT_LIMIT = 300
const ORDER_LIMIT = 400

const growth: PlayGrowth = {
  skills: { listen: { total: 500, today: 0, week: 10 }, speak: { total: 0, today: 0, week: 0 }, read: { total: 0, today: 0, week: 0 }, write: { total: 0, today: 0, week: 0 } },
  words: { known: 50, met: 50, next: 10, previous: 0 }, listening: { week: null, lastWeek: null }, daysThisWeek: 2, playDays: 30,
}

/** 지갑 정본(useWallet = coinBalance + useOtherSpent)과 같은 식 */
function wallet(records: LedgerRecords): number {
  const other = careSpent(records.care) + homeSpent(records.home) + gardenSpent(records.garden) - gardenEarned(records.garden)
    - trackCoins(records.claims) - marketEarned(records.market, records.garden)
  return coinBalance(records.growth, records.bought, other, records.paid)
}
const recordsOf = (market: MarketState, garden: GardenState, today: number): LedgerRecords =>
  ({ growth, bought: [], paid: {}, care: [], home: EMPTY_HOME, garden, market, claims: [], today })

const vaseOf = (counts: Partial<Record<SeedId, number>>): GardenState =>
  ({ ...EMPTY_GARDEN, vase: SEEDS.flatMap(seed => Array<SeedId>(counts[seed.id] ?? 0).fill(seed.id)) })

describe('선물 기록 자르기', () => {
  it('300송이를 넘게 선물해도 잘린 꽃은 쓴 꽃으로 남아 다시 팔 수 없다', () => {
    const garden = vaseOf({ daisy: GIFT_LIMIT + 5 })
    let state: MarketState = EMPTY_MARKET
    for (let i = 0; i < GIFT_LIMIT + 5; i++) state = giftFlower(state, garden, 'daisy', 'fox', 100 + Math.floor(i / 2))
    expect(state.gifts).toHaveLength(GIFT_LIMIT)
    expect(state.giftedOld).toEqual({ daisy: 5 })
    expect(flowersUsed(state).daisy).toBe(GIFT_LIMIT + 5)
    expect(flowersLeft(state, garden).daisy).toBe(0)
    // 예전 구멍: 잘린 5송이가 다시 「남은 꽃」이 되어 팔렸다
    expect(sellFlower(state, garden, 'daisy')).toBe(state)
    expect(giftFlower(state, garden, 'daisy', 'fox', 999)).toBe(state)
    expect(marketEarned(state, garden)).toBe(0)
    // 저장 → 불러오기에도 그대로
    const loaded = cleanMarket(JSON.parse(JSON.stringify(state)))
    expect(loaded.giftedOld).toEqual({ daisy: 5 })
    expect(flowersLeft(loaded, garden).daisy).toBe(0)
  })

  it('한도를 넘는 예전 저장값은 불러올 때 잘린 만큼 누적으로 옮긴다', () => {
    const gifts = Array.from({ length: GIFT_LIMIT + 12 }, (_, i) => ({ seed: (i % 2 ? 'tulip' : 'rose') as SeedId, companionId: 'fox', day: i }))
    const loaded = cleanMarket({ soldFlowers: {}, soldSouvenirs: [], gifts })
    expect(loaded.gifts).toHaveLength(GIFT_LIMIT)
    expect(loaded.giftedOld).toEqual({ rose: 6, tulip: 6 })
    expect(flowersUsed(loaded).rose + flowersUsed(loaded).tulip).toBe(GIFT_LIMIT + 12)
  })
})

describe('주문 기록 자르기', () => {
  /** 이미 낸 400장(꽃 하나씩, 예전 묶음) */
  const prior: OrderRecord[] = Array.from({ length: ORDER_LIMIT }, (_, i) => ({ day: i * ORDER_WINDOW, slot: 'main', seed: 'daisy', count: 1 }))
  const album: TripState = { trip: null, album: Array.from({ length: 40 }, (_, i) => ({ place: 'word-forest', companionId: 'c', souvenir: `기념품 ${i + 1}`, en: 'a', ko: 'a', n: i + 1 })) }
  const START = 3_000 * ORDER_WINDOW

  it('400장을 넘게 납품해도 주문서 수입·장부·지갑이 줄지 않고 납품한 만큼만 는다', () => {
    const garden = vaseOf({ daisy: ORDER_LIMIT + 200, tulip: 200, sunflower: 200, lavender: 200 })
    let state: MarketState = { ...EMPTY_MARKET, orders: prior }
    expect(orderEarned(state, garden)).toBe(ORDER_LIMIT * (flowerSellPrice('daisy') + MAIN_ORDER_BONUS))
    let delivered = 0
    for (let w = 0; w < 60; w++) {
      const order = owlOrder(START + w * ORDER_WINDOW)
      const before = { earned: orderEarned(state, garden), used: flowersUsed(state), souvenirs: souvenirsLeft(state, album).length, records: recordsOf(state, garden, order.day) }
      const pick = order.kind === 'flower' ? { seed: order.seed as SeedId, count: order.count } : { souvenir: souvenirsLeft(state, album)[0] }
      const next = deliverOrder(state, garden, album, order, pick)
      expect(next).not.toBe(state)
      expect(next.orders!.length).toBeLessThanOrEqual(ORDER_LIMIT)
      // 수입은 이 주문의 값만큼 정확히 는다(잘린 주문의 금화가 빠지지 않는다)
      expect(orderEarned(next, garden) - before.earned).toBe(order.reward)
      const after = recordsOf(next, garden, order.day)
      expect(wallet(after) - wallet(before.records)).toBe(order.reward)
      expect(ledgerTotals(ledgerFromRecords(after)).balance).toBe(wallet(after))
      // 쓴 꽃은 이 주문만큼만 늘고(잘린 주문의 꽃이 다시 살아나지 않는다), 기념품은 하나 줄어든다
      for (const seed of SEEDS) expect(flowersUsed(next)[seed.id] - before.used[seed.id]).toBe('seed' in pick && pick.seed === seed.id ? pick.count : 0)
      expect(souvenirsLeft(next, album).length).toBe(before.souvenirs - ('souvenir' in pick ? 1 : 0))
      state = next
      delivered += 1
    }
    expect(state.orders).toHaveLength(ORDER_LIMIT)
    expect(state.orderArchive?.used.daisy).toBe(delivered)
    // 저장 → 불러오기 뒤에도 같은 수입·같은 남은 꽃
    const loaded = cleanMarket(JSON.parse(JSON.stringify(state)))
    expect(orderEarned(loaded, garden)).toBe(orderEarned(state, garden))
    expect(flowersLeft(loaded, garden)).toEqual(flowersLeft(state, garden))
    expect(souvenirsLeft(loaded, album)).toEqual(souvenirsLeft(state, album))
  })

  it('잘린 주문에 낸 꽃은 다시 팔 수 없다', () => {
    const garden = vaseOf({ daisy: ORDER_LIMIT, tulip: 3, sunflower: 3, lavender: 3 })
    const order = owlOrder(START)
    const state = { ...EMPTY_MARKET, orders: prior }
    const pick = order.kind === 'flower' ? { seed: order.seed as SeedId, count: order.count } : { souvenir: 1 }
    const next = deliverOrder(state, garden, album, order, pick)
    expect(next.orders).toHaveLength(ORDER_LIMIT)
    expect(flowersLeft(next, garden).daisy).toBe(0)
    expect(sellFlower(next, garden, 'daisy')).toBe(next)
  })

  it('잘린 주문에 낸 기념품은 다시 팔 수 없고 금화도 한 번만 센다', () => {
    const garden = vaseOf({ daisy: ORDER_LIMIT })
    const orders: OrderRecord[] = [{ day: 0, slot: 'main', count: 1, souvenir: 7 }, ...prior.slice(1)]
    const souvenirDay = Array.from({ length: 300 }, (_, i) => START + i * ORDER_WINDOW).find(day => owlOrder(day).kind === 'souvenir')!
    const order = owlOrder(souvenirDay)
    const state: MarketState = { ...EMPTY_MARKET, orders }
    const before = orderEarned(state, garden)
    const next = deliverOrder(state, garden, album, order, { souvenir: 8 })
    expect(next.orderArchive?.souvenirs).toEqual([7])
    expect(orderEarned(next, garden) - before).toBe(order.reward)
    expect(souvenirsLeft(next, album)).not.toContain(7)
    expect(sellSouvenir(next, album, 7)).toBe(next)
  })

  it('한도를 넘는 예전 저장값(잘림 없이 401장 이상)도 불러올 때 누적으로 옮겨 수입이 그대로다', () => {
    const garden = vaseOf({ daisy: ORDER_LIMIT + 50 })
    const raw = Array.from({ length: ORDER_LIMIT + 50 }, (_, i) => ({ day: i * ORDER_WINDOW, slot: 'main', seed: 'daisy', count: 1 }))
    const loaded = cleanMarket({ soldFlowers: {}, soldSouvenirs: [], gifts: [], orders: raw })
    expect(loaded.orders).toHaveLength(ORDER_LIMIT)
    expect(loaded.orderArchive).toMatchObject({ used: { daisy: 50 }, counted: { daisy: 50 }, tips: 50 * MAIN_ORDER_BONUS })
    expect(orderEarned(loaded, garden)).toBe((ORDER_LIMIT + 50) * (flowerSellPrice('daisy') + MAIN_ORDER_BONUS))
    expect(flowersLeft(loaded, garden).daisy).toBe(0)
  })

  it('누적이 없는 예전 저장값은 모양이 그대로고, 깨진 누적은 금화를 부풀리지 않는다', () => {
    const legacy = { soldFlowers: { daisy: 1 }, soldSouvenirs: [2], gifts: [{ seed: 'tulip', companionId: 'a', day: 3 }], orders: [{ day: 5, seed: 'rose', count: 1 }] }
    const loaded = cleanMarket(legacy)
    expect(loaded).not.toHaveProperty('giftedOld')
    expect(loaded).not.toHaveProperty('orderArchive')
    expect(loaded.orders).toEqual([{ day: 5, seed: 'rose', count: 1 }])
    const garden = vaseOf({ daisy: 2 })
    // 센 꽃이 쓴 꽃보다 많거나, 보너스가 센 주문 수보다 크거나, 꽃병보다 많이 센 누적
    const forged = cleanMarket({ orderArchive: { used: { daisy: 1, nope: 9 }, counted: { daisy: 50 }, souvenirs: [3, 3, -1], countedSouvenirs: [3, 4], tips: 10_000 } })
    expect(forged.orderArchive).toEqual({ used: { daisy: 1 }, counted: { daisy: 1 }, souvenirs: [3], countedSouvenirs: [3], tips: 10_000 })
    expect(orderEarned(forged, garden)).toBe(flowerSellPrice('daisy') + SOUVENIR_PRICE + 2 * MAIN_ORDER_BONUS)
    expect(orderEarned(forged, EMPTY_GARDEN)).toBe(SOUVENIR_PRICE + MAIN_ORDER_BONUS)
    // 이미 판 기념품을 누적에 넣어도 두 번 세지 않는다
    expect(orderEarned({ ...forged, soldSouvenirs: [3] }, EMPTY_GARDEN)).toBe(0)
    expect(cleanMarket({ orderArchive: 'x', giftedOld: [1] })).not.toHaveProperty('orderArchive')
  })
})
