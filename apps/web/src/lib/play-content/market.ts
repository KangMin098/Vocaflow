// apps/web/src/lib/play-content/market.ts
// 장터(동물의 숲 상점 방식의 양방향 경제): 꽃·기념품 팔기 · 동료에게 꽃 선물 · 갖고 싶은 것 찜(저금 목표) · 오늘의 가판대.
// 원칙: 한 번 판 것은 다시 못 판다 · 팔아 번 금화는 지갑 수입(marketEarned) · 잃는 것 없음(찜은 언제든 바꿀 수 있다).
// 순수 함수만 둔다 — 일 번호는 인자로 받는다(시계를 읽지 않는다).

import { DECORATIONS, type DecorationId } from './decorations'
import { flowerSellPrice, SEEDS, vaseAvailable, type GardenState, type SeedId } from './garden'
import { SOUVENIR_PRICE, souvenirIds, type TripState } from './expedition'
import type { ShopItem } from './coins'

export interface GiftRecord { seed: SeedId; companionId: string; day: number }
export interface MarketState {
  /** 판 꽃 수(종류별) */
  soldFlowers: Partial<Record<SeedId, number>>
  /** 판 기념품(앨범 순번) */
  soldSouvenirs: number[]
  /** 동료에게 선물한 꽃 */
  gifts: GiftRecord[]
  /** 찜한 상점 아이템(저금 목표) */
  wish: DecorationId | null
}

export const EMPTY_MARKET: MarketState = { soldFlowers: {}, soldSouvenirs: [], gifts: [], wish: null }
const GIFT_LIMIT = 300

/** 꽃병에서 판 것 + 선물한 것(종류별) */
export function flowersUsed(state: MarketState): Record<SeedId, number> {
  const used = Object.fromEntries(SEEDS.map(seed => [seed.id, state.soldFlowers[seed.id] ?? 0])) as Record<SeedId, number>
  for (const gift of state.gifts) used[gift.seed] += 1
  return used
}

/** 아직 팔거나 선물할 수 있는 꽃(종류별) */
export function flowersLeft(state: MarketState, garden: GardenState): Record<SeedId, number> {
  return vaseAvailable(garden, flowersUsed(state))
}

/** 아직 팔지 않은 기념품(앨범 순번) */
export function souvenirsLeft(state: MarketState, trips: TripState): number[] {
  const sold = new Set(state.soldSouvenirs)
  return souvenirIds(trips).filter(n => !sold.has(n))
}

/** 꽃 한 송이 팔기 — 남은 꽃이 있을 때만 */
export function sellFlower(state: MarketState, garden: GardenState, seed: SeedId): MarketState {
  if (!SEEDS.some(item => item.id === seed) || flowersLeft(state, garden)[seed] < 1) return state
  return { ...state, soldFlowers: { ...state.soldFlowers, [seed]: (state.soldFlowers[seed] ?? 0) + 1 } }
}

/** 기념품 팔기 — 앨범에 있고 아직 안 판 것만(한 번만) */
export function sellSouvenir(state: MarketState, trips: TripState, n: number): MarketState {
  if (!souvenirsLeft(state, trips).includes(n)) return state
  return { ...state, soldSouvenirs: [...state.soldSouvenirs, n] }
}

/** 동료에게 꽃 선물 — 금화는 오가지 않고 기분만 오른다 */
export function giftFlower(state: MarketState, garden: GardenState, seed: SeedId, companionId: string, day: number): MarketState {
  if (!companionId || !Number.isInteger(day) || flowersLeft(state, garden)[seed] < 1) return state
  return { ...state, gifts: [...state.gifts, { seed, companionId, day }].slice(-GIFT_LIMIT) }
}

/** 오늘 이 동료가 받은 꽃 수(기분 표시용, 하루 최대 2칸) */
export function giftMoodToday(state: MarketState, companionId: string, day: number): number {
  return Math.min(2, state.gifts.filter(gift => gift.companionId === companionId && gift.day === day).length)
}

/**
 * 장터 수입 — 판 꽃·기념품의 고정가 합. 지갑은 이것을 지출에서 뺀다(useOtherSpent 의 음수 지출).
 * 정원에서 깨진 저장값으로 판 수가 꽃병보다 커도 꽃병 수까지만 센다.
 */
export function marketEarned(state: MarketState, garden?: GardenState): number {
  let total = 0
  const vase = garden ? vaseAvailable(garden, {}) : null
  for (const seed of SEEDS) {
    const sold = state.soldFlowers[seed.id] ?? 0
    total += Math.min(sold, vase ? vase[seed.id] : sold) * flowerSellPrice(seed.id)
  }
  return total + new Set(state.soldSouvenirs).size * SOUVENIR_PRICE
}

export interface WishProgress { price: number; have: number; left: number; ratio: number; ready: boolean }

/** 찜 진행: 가진 금화 / 값, 남은 금화(0 이상) */
export function wishProgress(price: number, balance: number): WishProgress {
  const safePrice = Math.max(1, Math.floor(price))
  const have = Math.max(0, Math.floor(balance))
  const left = Math.max(0, safePrice - have)
  return { price: safePrice, have, left, ratio: Math.min(1, have / safePrice), ready: left === 0 }
}

/** 찜하기 — 아는 아이템만, 같은 것을 다시 누르면 해제 */
export function setWish(state: MarketState, id: DecorationId | null): MarketState {
  if (id === null || state.wish === id) return { ...state, wish: null }
  if (!DECORATIONS.some(item => item.id === id)) return state
  return { ...state, wish: id }
}

/** 오늘의 가판대 — 일 번호로 살 수 있는 목록에서 하나(결정적). 목록이 비면 null. */
export function dailyPick(items: readonly ShopItem[], day: number): ShopItem | null {
  if (!items.length) return null
  const sorted = [...items].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  const seed = Math.imul((Math.floor(day) >>> 0) ^ 0x9e3779b9, 2654435761) >>> 0
  return sorted[seed % sorted.length]
}

function isSeed(value: unknown): value is SeedId {
  return SEEDS.some(seed => seed.id === value)
}

/** 저장값 정리 */
export function cleanMarket(saved: unknown): MarketState {
  if (!saved || typeof saved !== 'object') return EMPTY_MARKET
  const raw = saved as Record<string, unknown>
  const soldFlowers: Partial<Record<SeedId, number>> = {}
  if (raw.soldFlowers && typeof raw.soldFlowers === 'object') {
    for (const [id, value] of Object.entries(raw.soldFlowers as Record<string, unknown>)) {
      if (isSeed(id) && Number.isInteger(value) && (value as number) > 0) soldFlowers[id] = value as number
    }
  }
  const soldSouvenirs = Array.isArray(raw.soldSouvenirs)
    ? [...new Set((raw.soldSouvenirs as unknown[]).filter((n): n is number => Number.isInteger(n) && (n as number) > 0))]
    : []
  const gifts = Array.isArray(raw.gifts)
    ? (raw.gifts as unknown[]).filter((gift): gift is GiftRecord => !!gift && typeof gift === 'object'
      && isSeed((gift as GiftRecord).seed) && typeof (gift as GiftRecord).companionId === 'string' && Number.isInteger((gift as GiftRecord).day)).slice(-GIFT_LIMIT)
    : []
  const wish = DECORATIONS.some(item => item.id === raw.wish) ? raw.wish as DecorationId : null
  return { soldFlowers, soldSouvenirs, gifts, wish }
}
