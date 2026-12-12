// apps/web/src/lib/play-content/market.ts
// 장터(동물의 숲 상점 방식의 양방향 경제): 꽃·기념품 팔기 · 동료에게 꽃 선물 · 저금 목표(작은 목표 · 큰 목표) · 오늘의 가판대 · 부엉이 주문서.
// 원칙: 한 번 판 것은 다시 못 판다 · 팔아 번 금화는 지갑 수입(marketEarned) · 잃는 것 없음(목표는 언제든 바꿀 수 있다).
// 부엉이 주문서: 사흘(ORDER_WINDOW)마다 바뀌는 「큰 주문」 한 장 + 지금 가진 꽃·기념품으로 채울 수 있는 「쉬운 주문」 한 장.
// 영어 주문을 듣고·읽고 맞게 납품하면 판 값 + 보너스. 틀려도 잃는 것 없이 다시 해 본다.
// 순수 함수만 둔다 — 일 번호는 인자로 받는다(시계를 읽지 않는다).

import { DECORATIONS, type DecorationId } from './decorations'
import { flowerSellPrice, gardenEarned, gardenSpent, SEEDS, seedOf, vaseAvailable, type GardenState, type SeedId } from './garden'
import { SOUVENIR_PRICE, souvenirIds, type TripState } from './expedition'
import { COIN_RULES, decorSpent, priceOf, type ShopItem } from './coins'
import { CARE_ITEMS, type CareRecord } from './pet-care'
import { FURNITURE, homeSpent, type HomeState } from './home'
import { trackCoins } from './seasons'
import type { PlayGrowth } from './growth'

export interface GiftRecord { seed: SeedId; companionId: string; day: number }
/** 큰 주문(main) · 쉬운 주문(easy). 칸이 없는 기록은 예전 하루짜리 주문서다 */
export type OrderSlot = 'main' | 'easy'
/**
 * 납품한 부엉이 주문 — 꽃이면 seed·count, 기념품이면 souvenir(앨범 순번).
 * slot 이 있으면 day 는 그 주문의 첫날(사흘 묶음의 시작). slot 이 없으면 예전 하루짜리 주문을 낸 날이다.
 */
export interface OrderRecord { day: number; seed?: SeedId; count: number; souvenir?: number; slot?: OrderSlot }
/** 저금 목표 두 칸 — 작은 목표(값이 BIG_GOAL_MIN 아래) · 큰 목표(그 이상). 꾸미기 또는 가구 id */
export interface MarketGoals { small: string | null; big: string | null }
export interface MarketState {
  /** 판 꽃 수(종류별) */
  soldFlowers: Partial<Record<SeedId, number>>
  /** 판 기념품(앨범 순번) */
  soldSouvenirs: number[]
  /** 동료에게 선물한 꽃 */
  gifts: GiftRecord[]
  /** 저금 목표(예전 찜 wish · 꿈 dream 은 cleanMarket 이 여기로 옮긴다) */
  goals: MarketGoals
  /** 납품한 부엉이 주문서 */
  orders?: OrderRecord[]
  /** 선물 기록(gifts)이 길어져 앞에서 잘려 나간 꽃 수(종류별) — 잘린 꽃도 「쓴 꽃」으로 남아 다시 팔 수 없다 */
  giftedOld?: Partial<Record<SeedId, number>>
  /** 주문 기록(orders)이 길어져 앞에서 잘려 나간 주문의 누적 — 잘라도 쓴 꽃·기념품과 번 금화가 그대로다 */
  orderArchive?: OrderArchive
}

/**
 * 잘려 나간 주문서의 누적. used·souvenirs 는 쓴 것(다시 팔 수 없다), counted·countedSouvenirs·tips 는 금화로 센 것.
 * 이름은 일부러 허브 동기화의 「쌓이는 금화 숫자」 규칙(hub-sync COUNTER)에 걸리지 않게 했다 — 두 기기가 같은 기록을
 * 잘랐을 때 더하지 않고 큰 쪽을 고른다(금화가 두 번 세지지 않게).
 */
export interface OrderArchive {
  /** 잘린 주문에 쓴 꽃(종류별, 금화로 안 센 주문도 포함) */
  used: Partial<Record<SeedId, number>>
  /** 그중 금화로 센 꽃(종류별) */
  counted: Partial<Record<SeedId, number>>
  /** 잘린 주문에 낸 기념품(앨범 순번) */
  souvenirs: number[]
  /** 그중 금화로 센 기념품 */
  countedSouvenirs: number[]
  /** 금화로 센 주문의 보너스 합 */
  tips: number
}

export const EMPTY_GOALS: MarketGoals = { small: null, big: null }
export const EMPTY_MARKET: MarketState = { soldFlowers: {}, soldSouvenirs: [], gifts: [], goals: EMPTY_GOALS }
const GIFT_LIMIT = 300
const ORDER_LIMIT = 400

/** 꽃병에서 판 것 + 선물한 것 + 주문서로 납품한 것(종류별) — 기록에서 잘려 나간 선물·주문의 누적도 더한다 */
export function flowersUsed(state: MarketState): Record<SeedId, number> {
  const used = Object.fromEntries(SEEDS.map(seed => [seed.id, (state.soldFlowers[seed.id] ?? 0) + (state.giftedOld?.[seed.id] ?? 0) + (state.orderArchive?.used[seed.id] ?? 0)])) as Record<SeedId, number>
  for (const gift of state.gifts) used[gift.seed] += 1
  for (const order of state.orders ?? []) if (order.seed) used[order.seed] += order.count
  return used
}

/** 선물 기록을 GIFT_LIMIT 까지 자르고, 잘린 꽃은 giftedOld 누적에 더한다(쓴 꽃 수가 줄지 않게) */
function trimGifts(state: MarketState, gifts: GiftRecord[]): MarketState {
  if (gifts.length <= GIFT_LIMIT) return { ...state, gifts }
  const cut = gifts.length - GIFT_LIMIT
  const giftedOld: Partial<Record<SeedId, number>> = { ...state.giftedOld }
  for (const gift of gifts.slice(0, cut)) giftedOld[gift.seed] = (giftedOld[gift.seed] ?? 0) + 1
  return { ...state, gifts: gifts.slice(cut), giftedOld }
}

/** 남은 꽃 자리(꽃병 − 판 꽃). 꽃병을 모르면 끝없음 — orderEarned 와 주문 자르기가 같은 기준을 쓴다 */
function orderRoom(state: MarketState, garden?: GardenState): Record<SeedId, number> {
  const vase = garden ? vaseAvailable(garden, {}) : null
  return Object.fromEntries(SEEDS.map(seed => [seed.id, vase ? Math.max(0, vase[seed.id] - (state.soldFlowers[seed.id] ?? 0)) : Infinity])) as Record<SeedId, number>
}

/**
 * 주문 기록을 ORDER_LIMIT 까지 자르고, 잘린 주문은 orderArchive 누적에 옮긴다.
 * 금화로 셀지는 orderEarned 의 걸음과 똑같이 정한다(앞선 누적 → 잘린 주문 순서) — 그래서 잘라도 주문서 수입이 그대로다.
 */
function trimOrders(state: MarketState, orders: OrderRecord[], garden?: GardenState): MarketState {
  if (orders.length <= ORDER_LIMIT) return { ...state, orders }
  const cut = orders.length - ORDER_LIMIT
  const prev = state.orderArchive
  const archive: OrderArchive = {
    used: { ...prev?.used }, counted: { ...prev?.counted },
    souvenirs: [...(prev?.souvenirs ?? [])], countedSouvenirs: [...(prev?.countedSouvenirs ?? [])], tips: prev?.tips ?? 0,
  }
  const room = orderRoom(state, garden)
  for (const seed of SEEDS) room[seed.id] = Math.max(0, room[seed.id] - (archive.counted[seed.id] ?? 0))
  const sold = new Set([...state.soldSouvenirs, ...archive.souvenirs])
  for (const order of orders.slice(0, cut)) {
    if (order.seed) {
      archive.used[order.seed] = (archive.used[order.seed] ?? 0) + order.count
      if (order.count > room[order.seed]) continue
      room[order.seed] -= order.count
      archive.counted[order.seed] = (archive.counted[order.seed] ?? 0) + order.count
      archive.tips += orderBonus(order.slot)
    } else if (order.souvenir) {
      if (!archive.souvenirs.includes(order.souvenir)) archive.souvenirs.push(order.souvenir)
      if (sold.has(order.souvenir)) continue
      sold.add(order.souvenir)
      archive.countedSouvenirs.push(order.souvenir)
      archive.tips += orderBonus(order.slot)
    }
  }
  return { ...state, orders: orders.slice(cut), orderArchive: archive }
}

/** 아직 팔거나 선물할 수 있는 꽃(종류별) */
export function flowersLeft(state: MarketState, garden: GardenState): Record<SeedId, number> {
  return vaseAvailable(garden, flowersUsed(state))
}

/** 아직 팔거나 납품하지 않은 기념품(앨범 순번) */
export function souvenirsLeft(state: MarketState, trips: TripState): number[] {
  const sold = new Set([...state.soldSouvenirs, ...(state.orderArchive?.souvenirs ?? []), ...(state.orders ?? []).flatMap(order => (order.souvenir ? [order.souvenir] : []))])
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
  return trimGifts(state, [...state.gifts, { seed, companionId, day }])
}

/** 오늘 이 동료가 받은 꽃 수(기분 표시용, 하루 최대 2칸) */
export function giftMoodToday(state: MarketState, companionId: string, day: number): number {
  return Math.min(2, state.gifts.filter(gift => gift.companionId === companionId && gift.day === day).length)
}

/** 판매 수입 — 판 꽃·기념품의 고정가 합. 깨진 저장값으로 판 수가 꽃병보다 커도 꽃병 수까지만 센다. */
export function salesEarned(state: MarketState, garden?: GardenState): number {
  let total = 0
  const vase = garden ? vaseAvailable(garden, {}) : null
  for (const seed of SEEDS) {
    const sold = state.soldFlowers[seed.id] ?? 0
    total += Math.min(sold, vase ? vase[seed.id] : sold) * flowerSellPrice(seed.id)
  }
  return total + new Set(state.soldSouvenirs).size * SOUVENIR_PRICE
}

/**
 * 주문서 수입 — 납품한 주문마다 판 값 + 그 칸의 보너스. 꽃은 (판 것 + 앞선 납품)을 빼고도 꽃병에 남아 있던 만큼만 센다.
 * 잘려 나간 주문의 누적(orderArchive)을 먼저 센다 — 기록을 잘라도 수입이 줄지 않는다.
 */
export function orderEarned(state: MarketState, garden?: GardenState): number {
  const room = orderRoom(state, garden)
  const sold = new Set(state.soldSouvenirs)
  let total = 0
  const archive = state.orderArchive
  if (archive) {
    let units = 0
    for (const seed of SEEDS) {
      const n = Math.min(archive.counted[seed.id] ?? 0, room[seed.id])
      room[seed.id] -= n
      units += n
      total += n * flowerSellPrice(seed.id)
    }
    for (const n of new Set(archive.countedSouvenirs)) {
      if (sold.has(n)) continue
      units += 1
      total += SOUVENIR_PRICE
    }
    for (const n of archive.souvenirs) sold.add(n)
    // 보너스는 센 주문 수를 넘을 수 없다(주문 한 장에 꽃·기념품이 하나 이상) — 깨진 저장값이 금화를 부풀리지 않게
    total += Math.min(archive.tips, units * MAIN_ORDER_BONUS)
  }
  for (const order of state.orders ?? []) {
    if (order.seed) {
      if (order.count > room[order.seed]) continue
      room[order.seed] -= order.count
      total += order.count * flowerSellPrice(order.seed) + orderBonus(order.slot)
    } else if (order.souvenir && !sold.has(order.souvenir)) {
      sold.add(order.souvenir)
      total += SOUVENIR_PRICE + orderBonus(order.slot)
    }
  }
  return total
}

/** 장터 수입 = 판매 + 주문서. 지갑은 이것을 지출에서 뺀다(useOtherSpent 의 음수 지출). */
export function marketEarned(state: MarketState, garden?: GardenState): number {
  return salesEarned(state, garden) + orderEarned(state, garden)
}

/** 장터의 상점 바로가기가 성장 허브 탭을 바꿀 때 보내는 창 이벤트(detail = 탭 id) — PlayGrowthTree GrowthTabs 가 듣는다 */
export const GROWTH_TAB_EVENT = 'everyen-play-growth-tab'
export type ShopTab = 'buddy' | 'home' | 'garden' | 'trip'

/* ── 부엉이 주문서(사흘 한 장 + 쉬운 주문 · 결정적) ─────────────────────── */

/** 주문서 한 장이 유효한 날 수 — 사흘 묶음은 일 번호로 정해진다(누구에게나 같은 날 같은 묶음) */
export const ORDER_WINDOW = 3
/** 예전 하루짜리 주문서의 보너스 — 이미 납품한 기록은 이 값 그대로 센다(지갑이 줄지 않게) */
export const LEGACY_ORDER_BONUS = 3
/** 큰 주문 보너스(사흘에 한 번) */
export const MAIN_ORDER_BONUS = 6
/** 쉬운 주문 보너스(사흘에 한 번) */
export const EASY_ORDER_BONUS = 2
/** 하루 보너스 상한 기준 — 예전 하루짜리 주문서(LEGACY_ORDER_BONUS)와 같다. 사흘 보너스 합(6 + 2 = 8)은 3 × 3 = 9 를 넘지 않는다 */
export const ORDER_BONUS_PER_DAY_CAP = LEGACY_ORDER_BONUS

export function orderBonus(slot: OrderSlot | undefined): number {
  return slot === 'main' ? MAIN_ORDER_BONUS : slot === 'easy' ? EASY_ORDER_BONUS : LEGACY_ORDER_BONUS
}

const NUMBER_WORDS = ['zero', 'one', 'two', 'three'] as const
const FLOWER_WORDS: Record<SeedId, readonly [string, string]> = {
  daisy: ['daisy', 'daisies'], tulip: ['tulip', 'tulips'], sunflower: ['sunflower', 'sunflowers'],
  lavender: ['lavender flower', 'lavender flowers'], rose: ['rose', 'roses'], starbell: ['bluebell', 'bluebells'],
}
/**
 * 큰 주문에 나오는 꽃 — 사흘 안에 키울 수 있는 짧은 꽃(데이지·튤립)이 더 자주 나온다.
 * 장미(9일)·별방울꽃(12일)은 큰 주문에 넣지 않는다 — 이미 가진 아이에게 쉬운 주문으로만 온다.
 */
const MAIN_SEEDS: readonly SeedId[] = ['daisy', 'daisy', 'tulip', 'tulip', 'sunflower', 'lavender']
/** 큰 주문의 최대 송이 수(오래 자라는 꽃은 적게) */
const MAX_MAIN: Partial<Record<SeedId, number>> = { daisy: 3, tulip: 2, sunflower: 2, lavender: 1 }
/** 쉬운 주문의 최대 송이 수 */
const MAX_EASY = 2

export interface OwlOrder {
  /** 이 주문의 첫날(사흘 묶음의 시작 일 번호) */
  day: number
  /** 이 주문의 마지막 날(day + ORDER_WINDOW − 1) */
  until: number
  slot: OrderSlot
  kind: 'flower' | 'souvenir'
  /** 꽃 주문이면 꽃 종류 */
  seed: SeedId | null
  count: number
  /** 영어 주문(듣기·읽기) */
  english: string
  /** 납품 뒤에 보여 주는 뜻 */
  korean: string
  /** 맞게 납품하면 받는 금화(판 값 + 보너스) */
  reward: number
}

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/** 32비트 섞기(murmur3 fmix) — 이웃한 묶음도 주문이 고르게 달라진다 */
function mix(n: number): number {
  let hash = ((n >>> 0) ^ 0x9e3779b9) >>> 0
  hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b)
  hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35)
  return (hash ^ (hash >>> 16)) >>> 0
}

/** 이 날이 든 사흘 묶음의 첫날 */
export function orderWindowStart(day: number): number {
  const d = Math.floor(Number.isFinite(day) ? day : 0)
  return d - (((d % ORDER_WINDOW) + ORDER_WINDOW) % ORDER_WINDOW)
}

/** 이 주문을 낼 수 있는 남은 날(오늘 포함, 1~3) */
export function orderDaysLeft(order: Pick<OwlOrder, 'until'>, today: number): number {
  return Math.max(0, order.until - Math.floor(today) + 1)
}

type OrderWant = { seed: SeedId; count: number } | { souvenir: true }

/** 주문 한 장 만들기 — 영어 문장 꼴(style 0~2)은 묶음 번호로 정한다 */
function makeOrder(start: number, slot: OrderSlot, want: OrderWant, style: number): OwlOrder {
  const base = { day: start, until: start + ORDER_WINDOW - 1, slot }
  if ('souvenir' in want) {
    const english = ['A souvenir from your trip, please.', 'Can I have a souvenir from your trip?', 'I would like a souvenir from your trip.'][style]
    return { ...base, kind: 'souvenir', seed: null, count: 1, english, korean: '탐험 기념품 하나 주세요.', reward: SOUVENIR_PRICE + orderBonus(slot) }
  }
  const { seed, count } = want
  const noun = FLOWER_WORDS[seed][count === 1 ? 0 : 1]
  const amount = count === 1 ? 'a' : NUMBER_WORDS[count]
  const english = style === 0 ? `${capital(NUMBER_WORDS[count])} ${noun}, please.` : style === 1 ? `Can I have ${amount} ${noun}?` : `I would like ${amount} ${noun}.`
  return { ...base, kind: 'flower', seed, count, english, korean: `${seedOf(seed).flower} ${count}송이 주세요.`, reward: count * flowerSellPrice(seed) + orderBonus(slot) }
}

/** 큰 주문 — 이 날이 든 사흘 묶음 번호만으로 정해진다(누구에게나 같은 묶음에 같은 주문). 여섯 묶음에 한 번쯤 기념품 주문. */
export function owlOrder(day: number): OwlOrder {
  const start = orderWindowStart(day)
  const hash = mix(start / ORDER_WINDOW)
  const style = (hash >>> 12) % 3
  if (hash % 6 === 5) return makeOrder(start, 'main', { souvenir: true }, style)
  const seed = MAIN_SEEDS[(hash >>> 3) % MAIN_SEEDS.length]
  const count = 1 + ((hash >>> 8) % (MAX_MAIN[seed] ?? 1))
  return makeOrder(start, 'main', { seed, count }, style)
}

/**
 * 쉬운 주문 — 지금 가진 꽃(left)·기념품(souvenirs)으로 바로 채울 수 있는 것 하나(결정적: 같은 묶음·같은 가진 것이면 같은 주문).
 * 큰 주문에 쓸 것과 겹치지 않는 것을 먼저 고른다. 가진 것이 없으면 null.
 */
export function easyOrder(day: number, left: Readonly<Record<SeedId, number>>, souvenirs: readonly number[]): OwlOrder | null {
  const start = orderWindowStart(day)
  const main = owlOrder(start)
  const hash = mix((start / ORDER_WINDOW) ^ 0x5bd1e995)
  const style = (hash >>> 12) % 3
  type Option = { want: OrderWant; clash: boolean }
  const options: Option[] = [
    ...SEEDS.filter(seed => (left[seed.id] ?? 0) >= 1).map(seed => ({ want: { seed: seed.id, count: 1 }, clash: main.seed === seed.id })),
    ...(souvenirs.length ? [{ want: { souvenir: true as const }, clash: main.kind === 'souvenir' }] : []),
  ]
  const free = options.filter(option => !option.clash)
  const pool = free.length ? free : options
  if (!pool.length) return null
  const pick = pool[hash % pool.length].want
  if ('souvenir' in pick) return makeOrder(start, 'easy', pick, style)
  const count = Math.min(left[pick.seed] ?? 1, 1 + ((hash >>> 8) % MAX_EASY))
  return makeOrder(start, 'easy', { seed: pick.seed, count }, style)
}

/** 납품한 기록으로 주문 한 장을 다시 만든다(납품 완료 칸에 무엇을 냈는지 보여 줄 때) */
export function orderFromRecord(record: OrderRecord): OwlOrder | null {
  const slot: OrderSlot = record.slot ?? 'main'
  const start = record.slot ? record.day : orderWindowStart(record.day)
  const style = (mix(start / ORDER_WINDOW) >>> 12) % 3
  if (record.seed) return makeOrder(start, slot, { seed: record.seed, count: record.count }, style)
  if (record.souvenir) return makeOrder(start, slot, { souvenir: true }, style)
  return null
}

/** 이 칸(큰·쉬운)의 이번 묶음 납품 기록. 예전 하루짜리 기록은 그날이 든 묶음의 큰 주문으로 센다(보너스를 두 번 받지 않게) */
export function orderRecord(state: MarketState, day: number, slot: OrderSlot = 'main'): OrderRecord | null {
  const start = orderWindowStart(day)
  return (state.orders ?? []).find(order => order.slot
    ? order.slot === slot && order.day === start
    : slot === 'main' && orderWindowStart(order.day) === start) ?? null
}

/** 이번 묶음의 이 칸 주문서를 이미 납품했나 */
export function orderDone(state: MarketState, day: number, slot: OrderSlot = 'main'): boolean {
  return orderRecord(state, day, slot) !== null
}

export type OrderPick = { seed: SeedId; count: number } | { souvenir: number }
export type OrderCheck = 'ok' | 'done' | 'wrong-kind' | 'wrong-count' | 'not-enough'

/** 납품 확인 — 고른 것이 주문과 맞는지(종류 → 수 → 가진 수 순서). 벌칙 없음: 틀리면 그대로 다시 고른다 */
export function checkOrder(state: MarketState, garden: GardenState, trips: TripState, order: OwlOrder, pick: OrderPick): OrderCheck {
  if (orderDone(state, order.day, order.slot)) return 'done'
  if ('souvenir' in pick) {
    if (order.kind !== 'souvenir') return 'wrong-kind'
    return souvenirsLeft(state, trips).includes(pick.souvenir) ? 'ok' : 'not-enough'
  }
  if (order.kind !== 'flower' || pick.seed !== order.seed) return 'wrong-kind'
  if (pick.count !== order.count) return 'wrong-count'
  return flowersLeft(state, garden)[pick.seed] >= pick.count ? 'ok' : 'not-enough'
}

/** 납품 — 맞을 때만 기록한다(금화는 orderEarned 로 지갑에 더해진다). 아니면 같은 상태를 돌려준다 */
export function deliverOrder(state: MarketState, garden: GardenState, trips: TripState, order: OwlOrder, pick: OrderPick): MarketState {
  if (checkOrder(state, garden, trips, order, pick) !== 'ok') return state
  const record: OrderRecord = 'souvenir' in pick
    ? { day: order.day, slot: order.slot, count: 1, souvenir: pick.souvenir }
    : { day: order.day, slot: order.slot, seed: pick.seed, count: pick.count }
  return trimOrders(state, [...(state.orders ?? []), record], garden)
}

/* ── 저금 목표(작은 목표 · 큰 목표) ─────────────────────────────── */

export type GoalSlot = keyof MarketGoals
/** 이 값부터 큰 목표 — 보통 학습자(하루 11)로 아흐레쯤. 그 아래는 일주일 안쪽의 작은 목표 */
export const BIG_GOAL_MIN = 100

/** 목표로 고를 수 있는 물건의 값(꾸미기 또는 가구). 모르는 id 면 null */
export function goalPrice(id: unknown): number | null {
  if (typeof id !== 'string') return null
  if (DECORATIONS.some(item => item.id === id)) return priceOf(id as DecorationId)
  return FURNITURE.find(item => item.id === id)?.price ?? null
}

/** 값으로 정해지는 칸 — 같은 물건이 두 칸에 함께 들어갈 수 없다 */
export function goalSlotOf(price: number): GoalSlot {
  return price >= BIG_GOAL_MIN ? 'big' : 'small'
}

/** 목표 정하기 — 값에 맞는 칸에 넣는다. 같은 것을 다시 누르면 그 칸을 비운다. 모르는 물건은 무시 */
export function setGoal(state: MarketState, id: string): MarketState {
  const price = goalPrice(id)
  if (price === null) return state
  const slot = goalSlotOf(price)
  return { ...state, goals: { ...state.goals, [slot]: state.goals[slot] === id ? null : id } }
}

/** 한 칸 비우기 */
export function clearGoal(state: MarketState, slot: GoalSlot): MarketState {
  return state.goals[slot] === null ? state : { ...state, goals: { ...state.goals, [slot]: null } }
}

export interface GoalProgress { price: number; have: number; left: number; ratio: number; ready: boolean }

/** 목표 진행: 가진 금화 / 값, 남은 금화(0 이상) */
export function goalProgress(price: number, balance: number): GoalProgress {
  const safePrice = Math.max(1, Math.floor(price))
  const have = Number.isFinite(balance) ? Math.max(0, Math.floor(balance)) : 0
  const left = Math.max(0, safePrice - have)
  return { price: safePrice, have, left, ratio: Math.min(1, have / safePrice), ready: left === 0 }
}

export interface GoalItem { id: string; name: string; price: number; kind: 'furniture' | 'decor' }

const byPrice = (a: GoalItem, b: GoalItem) => a.price - b.price || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)

/** 한 칸에 맞는 후보(값 순) */
export function goalPool(items: readonly GoalItem[], slot: GoalSlot): GoalItem[] {
  return items.filter(item => Number.isFinite(item.price) && item.price > 0 && goalSlotOf(item.price) === slot).sort(byPrice)
}

/**
 * 한 칸에 보여 줄 고르기 칩 — 결정적.
 * 작은 목표: 지금 금화로 못 사는 가장 싼 것부터 n개(모자라면 바로 아래 값으로 채운다).
 * 큰 목표: 못 사는 가장 싼 것 하나 + 가장 비싼 것들(꿈) — n개, 값 순.
 */
export function goalChoices(items: readonly GoalItem[], slot: GoalSlot, balance: number, n: number): GoalItem[] {
  const pool = goalPool(items, slot)
  const have = Number.isFinite(balance) ? Math.max(0, Math.floor(balance)) : 0
  const from = pool.findIndex(item => item.price > have)
  if (slot === 'small') {
    const start = from < 0 ? Math.max(0, pool.length - n) : Math.max(0, Math.min(from, pool.length - n))
    return pool.slice(start, start + n)
  }
  const picks = [...(from < 0 ? [] : [pool[from]]), ...[...pool].reverse()]
  const out: GoalItem[] = []
  for (const item of picks) if (out.length < n && !out.some(entry => entry.id === item.id)) out.push(item)
  return out.sort(byPrice)
}

/**
 * 추천 목표 — 아직 안 가진 물건 중 지금 금화로는 못 사는 가장 싼 것(같은 값이면 id 순, 결정적).
 * 다 살 수 있으면 null.
 */
export function recommendGoal(items: readonly GoalItem[], balance: number): GoalItem | null {
  const have = Number.isFinite(balance) ? Math.max(0, Math.floor(balance)) : 0
  return items.filter(item => Number.isFinite(item.price) && item.price > have).sort(byPrice)[0] ?? null
}

/** 이 속도면 며칠 — 남은 금화 / 하루 평균(올림). 이미 모았으면 0, 하루 수입이 없으면 null */
export function daysToGoal(price: number, balance: number, perDay: number): number | null {
  const left = Math.max(0, Math.ceil(price) - Math.max(0, Math.floor(balance)))
  if (left === 0) return 0
  if (!Number.isFinite(perDay) || perDay <= 0) return null
  return Math.ceil(left / perDay)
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

/**
 * 목표 정리 — goals 가 있으면 그것을(값에 맞는 칸만), 없으면 예전 찜(wish · wishes)과 꿈(dream)을 옮긴다.
 * 옮길 때 작은 칸은 찜을 먼저, 큰 칸은 꿈을 먼저 본다. 값으로 칸이 갈리므로 같은 물건이 두 칸에 들어가지 않는다.
 */
function cleanGoals(raw: Record<string, unknown>): MarketGoals {
  const fits = (id: unknown, slot: GoalSlot): id is string => {
    const price = goalPrice(id)
    return price !== null && goalSlotOf(price) === slot
  }
  if (raw.goals && typeof raw.goals === 'object' && !Array.isArray(raw.goals)) {
    const goals = raw.goals as Record<string, unknown>
    return { small: fits(goals.small, 'small') ? goals.small : null, big: fits(goals.big, 'big') ? goals.big : null }
  }
  // 예전 찜은 하나만: 목록 저장(wishes 배열·wish 배열)은 첫 번째 아는 꾸미기만 본다
  const isDecor = (value: unknown): value is DecorationId => DECORATIONS.some(item => item.id === value)
  const legacy = Array.isArray(raw.wish) ? raw.wish as unknown[] : Array.isArray(raw.wishes) ? raw.wishes as unknown[] : []
  const wish = isDecor(raw.wish) ? raw.wish : legacy.find(isDecor) ?? null
  const dream = typeof raw.dream === 'string' && raw.dream.length > 0 && raw.dream.length < 40 ? raw.dream : null
  return {
    small: [wish, dream].find((id): id is string => fits(id, 'small')) ?? null,
    big: [dream, wish].find((id): id is string => fits(id, 'big')) ?? null,
  }
}

const isCount = (value: unknown): value is number => Number.isInteger(value) && (value as number) > 0

/** 종류별 꽃 수 정리(아는 꽃 · 양의 정수만) */
function cleanSeedCounts(value: unknown): Partial<Record<SeedId, number>> {
  const out: Partial<Record<SeedId, number>> = {}
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    for (const [id, n] of Object.entries(value as Record<string, unknown>)) if (isSeed(id) && isCount(n)) out[id] = n
  }
  return out
}

/** 잘린 주문 누적 정리 — 센 꽃은 쓴 꽃을, 센 기념품은 낸 기념품을 넘지 않게 맞춘다. 비면 undefined */
function cleanOrderArchive(value: unknown): OrderArchive | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined
  const raw = value as Record<string, unknown>
  const used = cleanSeedCounts(raw.used)
  const counted: Partial<Record<SeedId, number>> = {}
  for (const [id, n] of Object.entries(cleanSeedCounts(raw.counted)) as [SeedId, number][]) {
    const capped = Math.min(n, used[id] ?? 0)
    if (capped > 0) counted[id] = capped
  }
  const ids = (list: unknown) => (Array.isArray(list) ? [...new Set((list as unknown[]).filter(isCount))] : [])
  const souvenirs = ids(raw.souvenirs)
  const countedSouvenirs = ids(raw.countedSouvenirs).filter(n => souvenirs.includes(n))
  const tips = isCount(raw.tips) ? raw.tips : 0
  if (!Object.keys(used).length && !souvenirs.length) return undefined
  return { used, counted, souvenirs, countedSouvenirs, tips }
}

/** 저장값 정리 — 길이 한도를 넘는 선물·주문 기록은 잘라서 누적으로 옮긴다(쓴 꽃·번 금화가 줄지 않게) */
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
      && isSeed((gift as GiftRecord).seed) && typeof (gift as GiftRecord).companionId === 'string' && Number.isInteger((gift as GiftRecord).day))
    : []
  // 주문 한 칸에 한 장: 예전 기록은 하루 한 장(d:일), 새 기록은 묶음·칸마다 한 장(main:첫날 · easy:첫날)
  const seen = new Set<string>()
  const orders = (Array.isArray(raw.orders) ? raw.orders as unknown[] : []).flatMap((value): OrderRecord[] => {
    if (!value || typeof value !== 'object') return []
    const order = value as Partial<OrderRecord>
    if (!Number.isInteger(order.day)) return []
    // 모르는 칸 값은 버린다(예전 기록으로 잘못 세어 한 묶음에 보너스를 두 번 받지 않게)
    if (order.slot !== undefined && order.slot !== 'main' && order.slot !== 'easy') return []
    const slot = order.slot
    const day = slot ? orderWindowStart(order.day as number) : order.day as number
    const key = slot ? `${slot}:${day}` : `d:${day}`
    if (seen.has(key)) return []
    const tag = slot ? { slot } : {}
    if (isSeed(order.seed) && Number.isInteger(order.count) && (order.count as number) >= 1 && (order.count as number) <= 3) {
      seen.add(key)
      return [{ day, ...tag, seed: order.seed, count: order.count as number }]
    }
    if (Number.isInteger(order.souvenir) && (order.souvenir as number) > 0) {
      seen.add(key)
      return [{ day, ...tag, count: 1, souvenir: order.souvenir as number }]
    }
    return []
  })
  const giftedOld = cleanSeedCounts(raw.giftedOld)
  const orderArchive = cleanOrderArchive(raw.orderArchive)
  const base: MarketState = {
    soldFlowers, soldSouvenirs, gifts: [], goals: cleanGoals(raw),
    ...(Object.keys(giftedOld).length ? { giftedOld } : {}),
    ...(orderArchive ? { orderArchive } : {}),
  }
  // 예전 저장값이 한도를 넘으면 여기서 누적으로 옮긴다(꽃병을 모르므로 금화로 셀지는 orderEarned 가 꽃병으로 다시 맞춘다)
  const trimmed = trimOrders(trimGifts(base, gifts), orders)
  if (!trimmed.orders?.length) delete trimmed.orders
  return trimmed
}

/* ── 금화 장부 · 부엉이 인사 ─────────────────────────────── */

/** 장부 한 줄: scope 가 week 면 이번 주 값, total 이면 시점 기록이 없어 「지금까지」 값 */
export type LedgerScope = 'week' | 'total'
export interface LedgerLine { key: string; label: string; amount: number; scope: LedgerScope }
export interface CoinLedger { income: LedgerLine[]; spend: LedgerLine[] }

export interface LedgerInput {
  /** 이번 주 놀이 수(네 기능 week 합) */
  playsWeek: number
  /** 이번 주 논 날 수 */
  daysWeek: number
  /** 처음부터 논 놀이 수(네 기능 total 합 — 지갑 coinsEarned 와 같은 기준) */
  playsTotal: number
  /** 처음부터 논 날 수(growth.playDays) */
  daysTotal: number
  /** 지금까지 기억한 낱말 수(주별 기록 없음) */
  wordsTotal: number
  /** 장터 판매 수입(판매 시점 기록 없음) */
  marketTotal: number
  /** 부엉이 주문서 수입 */
  orderTotal?: number
  /** 이벤트 보상 길 금화(받은 시점 기록 없음) */
  eventTotal: number
  /** 돌봄 기록(일 번호 있음) */
  care: readonly { price: number; day: number }[]
  /** 이번 주 첫날 일 번호 */
  weekStart: number
  decorTotal: number
  homeTotal: number
  gardenTotal: number
  /** 정원 수확 이득(거둘 때 씨앗값보다 더 받은 금화 · 시점 기록 없음) — 옛 호출은 생략 → 0 */
  gardenEarned?: number
}

/** 이번 주 첫날(성장 기록과 같은 기준: today − ((today + 3) mod 7)) */
export function weekStartOf(today: number): number {
  const day = Math.floor(today)
  return day - (((day + 3) % 7) + 7) % 7
}

const nonNeg = (n: number) => (Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0)

/**
 * 장부 계산 — 기록에 있는 값만 쓴다(지어낸 값 없음). 이번 주(week)와 그 밖(total)은 겹치지 않게 나눈다:
 * 놀이·논 날·돌봄은 「이번 주」 + 「지난주까지」로 쪼개고, 시점 기록이 없는 항목은 total 에 둔다.
 * 그래서 들어온 합 − 쓴 합 = 지갑 잔액(coinBalance)이다. 지갑은 0 아래로 내려가지 않으므로,
 * 쓴 것이 더 많게 기록돼 있으면 그 차이를 「0에서 멈춘 금화」 줄로 보여 식이 늘 맞게 한다.
 */
export function coinLedger(input: LedgerInput, rules: { play: number; word: number; day: number }): CoinLedger {
  const inWeek = (day: number) => day >= input.weekStart && day < input.weekStart + 7
  const careWeek = input.care.filter(record => inWeek(record.day)).reduce((sum, record) => sum + nonNeg(record.price), 0)
  const careAll = input.care.reduce((sum, record) => sum + nonNeg(record.price), 0)
  // 이번 주 값이 누적보다 크게 들어와도(깨진 기록) 누적을 넘지 않게 — 두 칸의 합이 늘 누적과 같다
  const playsTotal = nonNeg(input.playsTotal)
  const daysTotal = nonNeg(input.daysTotal)
  const playsWeek = Math.min(nonNeg(input.playsWeek), playsTotal)
  const daysWeek = Math.min(nonNeg(input.daysWeek), daysTotal)
  const income: LedgerLine[] = [
    { key: 'plays', label: '놀이', amount: playsWeek * rules.play, scope: 'week' },
    { key: 'days', label: '논 날', amount: daysWeek * rules.day, scope: 'week' },
    { key: 'before', label: '지난주까지 놀이·논 날', amount: (playsTotal - playsWeek) * rules.play + (daysTotal - daysWeek) * rules.day, scope: 'total' },
    { key: 'words', label: '기억한 낱말', amount: nonNeg(input.wordsTotal) * rules.word, scope: 'total' },
    { key: 'market', label: '장터 판매', amount: nonNeg(input.marketTotal), scope: 'total' },
    { key: 'orders', label: '부엉이 주문서', amount: nonNeg(input.orderTotal ?? 0), scope: 'total' },
    { key: 'events', label: '이벤트 보상', amount: nonNeg(input.eventTotal), scope: 'total' },
    { key: 'harvest', label: '정원 수확', amount: nonNeg(input.gardenEarned ?? 0), scope: 'total' },
  ]
  const spend: LedgerLine[] = [
    { key: 'care', label: '돌봄', amount: careWeek, scope: 'week' },
    { key: 'care-before', label: '지난주까지 돌봄', amount: careAll - careWeek, scope: 'total' },
    { key: 'decor', label: '꾸미기', amount: nonNeg(input.decorTotal), scope: 'total' },
    { key: 'home', label: '집', amount: nonNeg(input.homeTotal), scope: 'total' },
    { key: 'garden', label: '정원', amount: nonNeg(input.gardenTotal), scope: 'total' },
  ]
  const short = spend.reduce((sum, line) => sum + line.amount, 0) - income.reduce((sum, line) => sum + line.amount, 0)
  if (short > 0) income.push({ key: 'floor', label: '0에서 멈춘 금화', amount: short, scope: 'total' })
  return { income, spend }
}

/** 장부 합계 — 들어온 합 − 쓴 합 = 잔액(항상 0 이상) */
export function ledgerTotals(ledger: CoinLedger): { income: number; spend: number; balance: number } {
  const income = ledger.income.reduce((sum, line) => sum + line.amount, 0)
  const spend = ledger.spend.reduce((sum, line) => sum + line.amount, 0)
  return { income, spend, balance: income - spend }
}

/** 학습 행동으로 번 금화 줄 — 영어 놀이 · 논 날 · 기억한 낱말 */
export const LEARNING_KEYS: readonly string[] = ['plays', 'days', 'before', 'words']

export interface LedgerHeadline {
  /** 이번 주 가장 많이 번 곳(이번 주 기록이 있는 줄 중 가장 큰 것 · 같으면 앞 줄). 없으면 null */
  top: LedgerLine | null
  /** 이번 주 학습 행동으로 번 금화 */
  learnWeek: number
  /** 지금까지 학습 행동으로 번 금화 */
  learnTotal: number
  /** 지금까지 번 금화(「0에서 멈춘 금화」 맞춤 줄은 뺀다) */
  earnedTotal: number
}

/** 장부 맨 위 한 문장 요약 — 장부 줄 값만으로 계산한다 */
export function ledgerHeadline(ledger: CoinLedger): LedgerHeadline {
  const learn = (line: LedgerLine) => LEARNING_KEYS.includes(line.key)
  const week = ledger.income.filter(line => line.scope === 'week' && line.amount > 0)
  const top = week.reduce<LedgerLine | null>((best, line) => (!best || line.amount > best.amount ? line : best), null)
  const earned = ledger.income.filter(line => line.key !== 'floor')
  const sum = (lines: readonly LedgerLine[]) => lines.reduce((total, line) => total + line.amount, 0)
  return { top, learnWeek: sum(week.filter(learn)), learnTotal: sum(earned.filter(learn)), earnedTotal: sum(earned) }
}

/** 장부에 쓰는 기록 묶음 — 지갑(useWallet)이 보는 저장값과 같은 것 */
export interface LedgerRecords {
  growth: PlayGrowth
  bought: readonly DecorationId[]
  paid: Partial<Record<DecorationId, number>>
  care: readonly CareRecord[]
  /** 기기에 남기지 않고 접어 둔 옛 돌봄 금화(pet-care foldedCoins) — 지난주까지 돌봄에 더한다 */
  careFolded?: number
  home: HomeState
  garden: GardenState
  market: MarketState
  /** 이벤트 보상 길 기록(track:…) */
  claims: readonly string[]
  /** 오늘 일 번호 */
  today: number
}

/** 기록 → 장부. 지갑 잔액 정본(coinBalance + useOtherSpent)과 같은 함수·같은 입력으로 계산한다 */
export function ledgerFromRecords(records: LedgerRecords, rules: { play: number; word: number; day: number } = COIN_RULES): CoinLedger {
  const { growth } = records
  const skills = growth.skills
  return coinLedger({
    playsWeek: skills.listen.week + skills.speak.week + skills.read.week + skills.write.week,
    daysWeek: growth.daysThisWeek,
    playsTotal: skills.listen.total + skills.speak.total + skills.read.total + skills.write.total,
    daysTotal: growth.playDays ?? 0,
    wordsTotal: growth.words.known,
    marketTotal: salesEarned(records.market, records.garden),
    orderTotal: orderEarned(records.market, records.garden),
    eventTotal: trackCoins(records.claims),
    care: [
      ...(records.careFolded ? [{ day: Number.NEGATIVE_INFINITY, price: records.careFolded }] : []),
      ...records.care.map(record => ({ day: record.day, price: CARE_ITEMS.find(item => item.id === record.item)?.price ?? 0 })),
    ],
    weekStart: weekStartOf(records.today),
    decorTotal: decorSpent(records.bought, records.paid),
    homeTotal: homeSpent(records.home),
    gardenTotal: gardenSpent(records.garden),
    gardenEarned: gardenEarned(records.garden),
  }, rules)
}

/** 막대 비율(같은 묶음의 가장 큰 값 기준, 0~1) */
export function ledgerRatios(lines: readonly LedgerLine[]): number[] {
  const max = Math.max(0, ...lines.map(line => line.amount))
  return lines.map(line => (max > 0 ? line.amount / max : 0))
}

/** 장부 한 기준(scope)의 줄 — 들어온·쓴 금화를 같은 눈금(그 기준의 최댓값)으로 잰다 */
export interface ScaledLine extends LedgerLine { tone: 'in' | 'out'; ratio: number }
export function ledgerByScope(ledger: CoinLedger, scope: LedgerScope): ScaledLine[] {
  const lines: Array<LedgerLine & { tone: 'in' | 'out' }> = [
    ...ledger.income.filter(line => line.scope === scope).map(line => ({ ...line, tone: 'in' as const })),
    ...ledger.spend.filter(line => line.scope === scope).map(line => ({ ...line, tone: 'out' as const })),
  ]
  const ratios = ledgerRatios(lines)
  return lines.map((line, i) => ({ ...line, ratio: ratios[i] }))
}

/** 부엉이 인사 — 시각(0~23)은 주입 */
export function owlGreeting(hour: number): string {
  const h = ((Math.floor(hour) % 24) + 24) % 24
  if (h >= 5 && h < 11) return '좋은 아침이에요! 아침 이슬 맺힌 꽃이 제일 예뻐요.'
  if (h >= 11 && h < 17) return '어서 와요! 오늘 장터는 햇살이 가득해요.'
  if (h >= 17 && h < 21) return '저녁 장터에 온 걸 환영해요. 노을빛 물건을 골라 봐요.'
  return '밤 부엉이 장터예요. 조용히 둘러봐요, 호-호.'
}

/**
 * 장부 한 편(들어온 금화 또는 쓴 금화)의 한 기준(scope) 줄 — 막대는 그 편·그 기준 안의 최댓값으로만 잰다.
 * 들어온 것과 쓴 것, 이번 주와 지금까지를 한 눈금에 섞지 않아 길이 비교가 잘못 읽히지 않는다.
 */
export function ledgerSide(ledger: CoinLedger, tone: 'in' | 'out', scope: LedgerScope): ScaledLine[] {
  // 0 인 줄은 숨긴다(「-0」 줄이 보이지 않게)
  const lines = (tone === 'in' ? ledger.income : ledger.spend).filter(line => line.scope === scope && line.amount > 0)
  const ratios = ledgerRatios(lines)
  return lines.map((line, i) => ({ ...line, tone, ratio: ratios[i] }))
}

/** 장부 한 편의 합계(그 기준만) */
export function ledgerSum(ledger: CoinLedger, tone: 'in' | 'out', scope: LedgerScope): number {
  return (tone === 'in' ? ledger.income : ledger.spend).filter(line => line.scope === scope).reduce((sum, line) => sum + line.amount, 0)
}
