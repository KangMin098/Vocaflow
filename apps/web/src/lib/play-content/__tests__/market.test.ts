// apps/web/src/lib/play-content/__tests__/market.test.ts
import { describe, expect, it } from 'vitest'
import { EMPTY_GARDEN, flowerSellPrice, harvestCoins, SEEDS, type GardenState } from '../garden'
import { SOUVENIR_PRICE, type TripState } from '../expedition'
import type { ShopItem } from '../coins'
import { BIG_GOAL_MIN, clearGoal, cleanMarket, dailyPick, EMPTY_MARKET, flowersLeft, giftFlower, giftMoodToday, goalPrice, goalProgress, goalSlotOf, marketEarned, sellFlower, sellSouvenir, setGoal, souvenirsLeft } from '../market'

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

  it('goal progress', () => {
    expect(goalProgress(80, 20)).toEqual({ price: 80, have: 20, left: 60, ratio: 0.25, ready: false })
    expect(goalProgress(80, 200)).toMatchObject({ left: 0, ratio: 1, ready: true })
    expect(goalProgress(80, -5)).toMatchObject({ have: 0, left: 80 })
    expect(goalProgress(80, Number.NaN)).toMatchObject({ have: 0, left: 80 })
  })

  it('saving goals: price decides the slot, so one item never sits in both', () => {
    expect(goalSlotOf(BIG_GOAL_MIN - 1)).toBe('small')
    expect(goalSlotOf(BIG_GOAL_MIN)).toBe('big')
    expect(goalPrice('star-lamp')).toBe(30)
    expect(goalPrice('aquarium')).toBe(120)
    expect(goalPrice('nope')).toBeNull()
    let state = setGoal(EMPTY_MARKET, 'star-lamp')
    state = setGoal(state, 'treasure')
    expect(state.goals).toEqual({ small: 'star-lamp', big: 'treasure' })
    // 같은 칸의 다른 물건은 바꿔 끼운다 · 같은 것을 다시 누르면 비운다
    expect(setGoal(state, 'sun-rug').goals).toEqual({ small: 'sun-rug', big: 'treasure' })
    expect(setGoal(state, 'treasure').goals).toEqual({ small: 'star-lamp', big: null })
    expect(setGoal(state, 'nope')).toBe(state)
    expect(clearGoal(state, 'small').goals).toEqual({ small: null, big: 'treasure' })
    expect(clearGoal(EMPTY_MARKET, 'big')).toBe(EMPTY_MARKET)
  })

  it('migrates the old wish and dream keys into the two goal slots', () => {
    // 찜(작은 값) + 꿈(큰 값) → 두 칸
    expect(cleanMarket({ wish: 'star-lamp', dream: 'word-globe' }).goals).toEqual({ small: 'star-lamp', big: 'word-globe' })
    // 찜과 꿈이 같은 물건(보석 보관함)이면 값에 맞는 한 칸에만 들어간다
    expect(cleanMarket({ wish: 'treasure', dream: 'treasure' }).goals).toEqual({ small: null, big: 'treasure' })
    // 둘 다 큰 값이면 큰 칸은 꿈이 먼저
    expect(cleanMarket({ wish: 'crown', dream: 'aquarium' }).goals).toEqual({ small: null, big: 'aquarium' })
    // 둘 다 작은 값이면 작은 칸은 찜이 먼저
    expect(cleanMarket({ wish: 'star-lamp', dream: 'sun-rug' }).goals).toEqual({ small: 'star-lamp', big: null })
    // 예전 목록 저장(wishes 배열 · wish 배열)은 첫 번째 아는 꾸미기
    expect(cleanMarket({ wishes: ['nope', 'crown', 'hat'] }).goals).toEqual({ small: null, big: 'crown' })
    expect(cleanMarket({ wish: ['star-lamp', 'crown'] }).goals).toEqual({ small: 'star-lamp', big: null })
    // 새 goals 가 있으면 예전 키는 다시 읽지 않는다(서버 합치기로 남은 wish 가 되살아나지 않게) · 칸에 안 맞는 값은 버린다
    expect(cleanMarket({ wish: 'star-lamp', goals: { small: null, big: null } }).goals).toEqual({ small: null, big: null })
    expect(cleanMarket({ goals: { small: 'treasure', big: 'treasure' } }).goals).toEqual({ small: null, big: 'treasure' })
    expect(cleanMarket({ goals: { small: 'sun-rug', big: 'nope' } }).goals).toEqual({ small: 'sun-rug', big: null })
    // 저장 → 다시 읽기가 같은 값
    const saved = cleanMarket({ wish: 'star-lamp', dream: 'word-globe' })
    expect(cleanMarket(JSON.parse(JSON.stringify(saved)))).toEqual(saved)
    expect('wish' in saved || 'dream' in saved).toBe(false)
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
      .toEqual({ soldFlowers: { daisy: 2 }, soldSouvenirs: [1], gifts: [{ seed: 'tulip', companionId: 'a', day: 3 }], goals: { small: null, big: null } })
  })
})
