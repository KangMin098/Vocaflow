// apps/web/src/lib/play-content/__tests__/market.test.ts
import { describe, expect, it } from 'vitest'
import { EMPTY_GARDEN, flowerSellPrice, harvestCoins, SEEDS, type GardenState } from '../garden'
import { SOUVENIR_PRICE, type TripState } from '../expedition'
import type { ShopItem } from '../coins'
import { cleanMarket, dailyPick, EMPTY_MARKET, flowersLeft, giftFlower, giftMoodToday, marketEarned, sellFlower, sellSouvenir, setWish, souvenirsLeft, wishProgress } from '../market'

const garden: GardenState = { ...EMPTY_GARDEN, vase: ['daisy', 'rose', 'daisy'] }
const trips: TripState = { trip: null, album: [
  { place: 'word-forest', companionId: 'c', souvenir: '낱말 나뭇잎', en: 'a', ko: 'a', n: 1 },
  { place: 'star-sky', companionId: 'c', souvenir: '별 조각', en: 'b', ko: 'b', n: 2 },
] }

describe('market', () => {
  it('sells each flower only once', () => {
    let state = sellFlower(EMPTY_MARKET, garden, 'daisy')
    state = sellFlower(state, garden, 'daisy')
    const third = sellFlower(state, garden, 'daisy')
    expect(third).toBe(state)
    expect(flowersLeft(state, garden).daisy).toBe(0)
    expect(sellFlower(state, garden, 'tulip')).toBe(state)
  })

  it('sells each souvenir only once', () => {
    const state = sellSouvenir(EMPTY_MARKET, trips, 2)
    expect(sellSouvenir(state, trips, 2)).toBe(state)
    expect(sellSouvenir(state, trips, 9)).toBe(state)
    expect(souvenirsLeft(state, trips)).toEqual([1])
  })

  it('earns fixed coins and never more than the vase holds', () => {
    let state = sellFlower(EMPTY_MARKET, garden, 'daisy')
    state = sellFlower(state, garden, 'rose')
    state = sellSouvenir(state, trips, 1)
    expect(marketEarned(state, garden)).toBe(flowerSellPrice('daisy') + flowerSellPrice('rose') + SOUVENIR_PRICE)
    expect(marketEarned({ ...state, soldFlowers: { daisy: 50 } }, garden)).toBe(2 * flowerSellPrice('daisy') + SOUVENIR_PRICE)
    expect(marketEarned(EMPTY_MARKET)).toBe(0)
  })

  it('a 1-star flower sold pays back exactly its seed cost; only 3-star flowers profit', () => {
    for (const seed of SEEDS) {
      expect(harvestCoins(seed.id, 1) + flowerSellPrice(seed.id)).toBe(seed.price)
      expect(harvestCoins(seed.id, 3) + flowerSellPrice(seed.id)).toBeGreaterThan(seed.price)
    }
  })

  it('gifts use a flower but earn nothing', () => {
    const state = giftFlower(EMPTY_MARKET, garden, 'rose', 'fox', 100)
    expect(flowersLeft(state, garden).rose).toBe(0)
    expect(sellFlower(state, garden, 'rose')).toBe(state)
    expect(marketEarned(state, garden)).toBe(0)
    expect(giftMoodToday(state, 'fox', 100)).toBe(1)
    expect(giftMoodToday(state, 'fox', 101)).toBe(0)
  })

  it('wishlist progress', () => {
    expect(wishProgress(80, 20)).toEqual({ price: 80, have: 20, left: 60, ratio: 0.25, ready: false })
    expect(wishProgress(80, 200)).toMatchObject({ left: 0, ratio: 1, ready: true })
    expect(wishProgress(80, -5)).toMatchObject({ have: 0, left: 80 })
    const pinned = setWish(EMPTY_MARKET, 'crown')
    expect(pinned.wish).toBe('crown')
    expect(setWish(pinned, 'crown').wish).toBeNull()
  })

  it('daily pick is deterministic and independent of list order', () => {
    const items: ShopItem[] = [
      { id: 'crown', price: 160, affordable: false },
      { id: 'star-lamp', price: 30, affordable: true },
      { id: 'note-mobile', price: 80, affordable: false },
    ]
    for (let day = 20000; day < 20030; day++) {
      expect(dailyPick(items, day)).toEqual(dailyPick([...items].reverse(), day))
    }
    const picks = new Set(Array.from({ length: 30 }, (_, i) => dailyPick(items, 20000 + i)!.id))
    expect(picks.size).toBeGreaterThan(1)
    expect(dailyPick([], 1)).toBeNull()
  })

  it('cleans saved values', () => {
    expect(cleanMarket(null)).toEqual(EMPTY_MARKET)
    expect(cleanMarket({ soldFlowers: { daisy: 2, nope: 3, rose: -1 }, soldSouvenirs: [1, 1, 'x', 0], gifts: [{ seed: 'tulip', companionId: 'a', day: 3 }, { seed: 'x' }], wish: 'nope' }))
      .toEqual({ soldFlowers: { daisy: 2 }, soldSouvenirs: [1], gifts: [{ seed: 'tulip', companionId: 'a', day: 3 }], wish: null })
  })
})
