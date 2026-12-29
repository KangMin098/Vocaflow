// apps/web/src/lib/play-content/market.ts
// 장터(동물의 숲 상점 방식의 양방향 경제): 꽃·기념품 팔기 · 동료에게 꽃 선물 · 저금 목표(작은 목표 · 큰 목표) · 오늘의 가판대 · 부엉이 주문서.
// 원칙: 한 번 판 것은 다시 못 판다 · 팔아 번 금화는 지갑 수입(marketEarned) · 잃는 것 없음(목표는 언제든 바꿀 수 있다).
// 부엉이 주문서: 사흘(ORDER_WINDOW)마다 바뀌는 「큰 주문」 한 장 + 지금 가진 꽃·기념품으로 채울 수 있는 「쉬운 주문」 한 장.
// 영어 주문을 듣고·읽고 맞게 납품하면 판 값 + 보너스. 틀려도 잃는 것 없이 다시 해 본다.
// 기념품 주문(2026-12-13): 아이가 지금 가진 기념품 종류 중 하나를 영어 이름으로 주문한다 — 쉬운 주문은 이름만(관사 a/an),
// 큰 주문은 이름 + 수(one/two, 같은 종류를 둘 가졌을 때만 two). 다른 종류를 내면 'wrong-kind'(벌칙 없음).
// 배움 가게(중후반 소비처): 영어 그림책 한 쪽 열기 · 동료 재주 수업 — 정해진 순서·고정가, 연 것은 다시 듣고 읽는다(뽑기 없음).
// 수입 장부(2026-12-13): 이미 번 판매·주문서 수입은 꽃병 수로 다시 계산해 줄지 않는다 — 판 순간 꽃병이 증명한 판매 수(keptSold)와
// 납품 순간의 주문서 수입(orderFloor)을 남겨, 뒤에 꽃병이 줄어도(옮김·동기화) 그 아래로 내려가지 않는다(lockIncome 이 옛 기록도 고정).
// 순수 함수만 둔다 — 일 번호는 인자로 받는다(시계를 읽지 않는다).

import { DECORATIONS, type DecorationId } from './decorations'
import { flowerSellPrice, gardenEarned, gardenSpent, SEEDS, seedOf, vaseAvailable, type GardenState, type SeedId } from './garden'
import { cardSouvenir, PLACES, SOUVENIR_PRICE, souvenirIds, type Souvenir, type TripState } from './expedition'
import { COIN_RULES, decorSpent, priceOf, type ShopItem } from './coins'
import { CARE_ITEMS, type CareRecord } from './pet-care'
import { FURNITURE, homeSpent, type HomeState } from './home'
import { trackCoins } from './seasons'
import type { PlayGrowth } from './growth'
import { learnedCount } from './growth'

export interface GiftRecord { seed: SeedId; companionId: string; day: number }
/** 큰 주문(main) · 쉬운 주문(easy). 칸이 없는 기록은 예전 하루짜리 주문서다 */
export type OrderSlot = 'main' | 'easy'
/**
 * 납품한 부엉이 주문 — 꽃이면 seed·count, 기념품이면 souvenir(앨범 순번).
 * slot 이 있으면 day 는 그 주문의 첫날(사흘 묶음의 시작). slot 이 없으면 예전 하루짜리 주문을 낸 날이다.
 * want 는 이름으로 주문한 기념품 종류(expedition 기념품 id) — 납품 완료 칸에 들은 문장을 그대로 다시 보여 준다(옛 기록에는 없다).
 * 기념품 기록의 count 는 보여 주기용이다: 두 개짜리 큰 주문의 두 번째 기념품은 납품 때 soldSouvenirs 로 옮겨 판매 수입으로 센다
 * (주문서 수입 계산은 기념품 기록 한 장을 늘 기념품 하나 + 보너스로 센다 — 장부 함수는 그대로).
 */
export interface OrderRecord { day: number; seed?: SeedId; count: number; souvenir?: number; slot?: OrderSlot; want?: string }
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
  /** 배움 가게에서 연 상품(그림책 쪽 · 재주 수업 id) — 한 번 연 것은 다시 사지 않고, 값은 지갑에서 빠진다(goodsSpent) */
  goods?: string[]
  /**
   * 수입 장부: 판 순간 꽃병이 증명한 판매 수(종류별, 판 수 이하) — 뒤에 꽃병이 줄어도 이만큼은 판매 수입으로 센다.
   * 이름은 허브 동기화의 쌓기 규칙 낱말을 피했다(두 기기 값은 큰 쪽).
   */
  keptSold?: Partial<Record<SeedId, number>>
  /** 수입 장부: 납품 순간까지 센 주문서 수입 — 다시 계산한 값이 이보다 작아도 이만큼은 센다(주문 기록이 증명하는 한도 안에서) */
  orderFloor?: number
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

/** 아직 팔거나 낸 적 없는 기념품 하나 — 앨범 순번(n)과 종류(expedition 기념품 id) */
export interface HeldSouvenir { n: number; id: string }
/** 가진 기념품 한 종류 — 처음 순번(first)과 가진 수 */
export interface HeldKind { id: string; first: number; count: number }

const SOUVENIR_BY_ID: ReadonlyMap<string, Souvenir> = new Map(PLACES.flatMap(place => place.souvenirs.map(item => [item.id, item] as const)))

/** 기념품 종류(이름·영어 이름). 모르는 id 면 null */
export function souvenirKind(id: unknown): Souvenir | null {
  return typeof id === 'string' ? SOUVENIR_BY_ID.get(id) ?? null : null
}

/** 아직 안 판 기념품을 종류와 함께(앨범 순서) — 주문서는 이 범위에서만 주문한다(못 들어줄 주문 없음) */
export function heldSouvenirs(state: MarketState, trips: TripState): HeldSouvenir[] {
  const left = new Set(souvenirsLeft(state, trips))
  const seen = new Set<number>()
  return trips.album.flatMap(card => {
    if (!left.has(card.n) || seen.has(card.n)) return []
    seen.add(card.n)
    return [{ n: card.n, id: cardSouvenir(card).id }]
  })
}

/** 가진 기념품을 종류별로(처음 나온 순서 · 아는 종류만) */
export function heldKinds(held: readonly HeldSouvenir[]): HeldKind[] {
  const kinds: HeldKind[] = []
  for (const item of held) {
    if (!SOUVENIR_BY_ID.has(item.id)) continue
    const kind = kinds.find(entry => entry.id === item.id)
    if (kind) kind.count += 1
    else kinds.push({ id: item.id, first: item.n, count: 1 })
  }
  return kinds
}

/** 꽃 한 송이 팔기 — 남은 꽃이 있을 때만. 판 순간 꽃병이 증명했으므로 그 판매 수를 장부(keptSold)에 고정한다 */
export function sellFlower(state: MarketState, garden: GardenState, seed: SeedId): MarketState {
  if (!SEEDS.some(item => item.id === seed) || flowersLeft(state, garden)[seed] < 1) return state
  const sold = (state.soldFlowers[seed] ?? 0) + 1
  return { ...state, soldFlowers: { ...state.soldFlowers, [seed]: sold }, keptSold: { ...state.keptSold, [seed]: Math.max(state.keptSold?.[seed] ?? 0, sold) } }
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

/**
 * 판매 수입 — 판 꽃·기념품의 고정가 합. 깨진 저장값으로 판 수가 꽃병보다 커도 꽃병 수까지만 센다.
 * 단 판 순간 꽃병이 증명한 판매(keptSold)는 지금 꽃병이 줄었어도 센다(이미 번 수입이 다시 계산으로 줄지 않게).
 */
export function salesEarned(state: MarketState, garden?: GardenState): number {
  let total = 0
  const vase = garden ? vaseAvailable(garden, {}) : null
  for (const seed of SEEDS) {
    const sold = state.soldFlowers[seed.id] ?? 0
    total += Math.min(sold, vase ? Math.max(vase[seed.id], state.keptSold?.[seed.id] ?? 0) : sold) * flowerSellPrice(seed.id)
  }
  return total + new Set(state.soldSouvenirs).size * SOUVENIR_PRICE
}

/**
 * 주문서 수입 — 납품한 주문마다 판 값 + 그 칸의 보너스. 꽃은 (판 것 + 앞선 납품)을 빼고도 꽃병에 남아 있던 만큼만 센다.
 * 잘려 나간 주문의 누적(orderArchive)을 먼저 센다 — 기록을 잘라도 수입이 줄지 않는다.
 * 장부(orderFloor)가 있으면 그 아래로 내려가지 않는다 — 단 꽃병을 묻지 않고 센 주문 기록 합(기록이 증명하는 한도)을 넘지 않는다.
 */
export function orderEarned(state: MarketState, garden?: GardenState): number {
  const computed = orderComputed(state, garden)
  const floor = state.orderFloor ?? 0
  if (!(floor > computed)) return computed
  return Math.max(computed, Math.min(floor, garden ? orderComputed(state) : computed))
}

/**
 * 이미 번 수입을 장부에 고정한다 — 지금 꽃병이 증명하는 판매 수(keptSold)와 지금까지 센 주문서 수입(orderFloor)을 올리기만 한다.
 * 바뀐 것이 없으면 같은 객체를 돌려준다(저장하지 않아도 된다). 장터 화면이 열릴 때 옛 기록도 이렇게 고정된다.
 */
export function lockIncome(state: MarketState, garden: GardenState): MarketState {
  const vase = vaseAvailable(garden, {})
  let keptSold: Partial<Record<SeedId, number>> | undefined
  for (const seed of SEEDS) {
    const proven = Math.min(state.soldFlowers[seed.id] ?? 0, vase[seed.id])
    if (proven > (state.keptSold?.[seed.id] ?? 0)) keptSold = { ...(keptSold ?? state.keptSold), [seed.id]: proven }
  }
  const orders = orderComputed(state, garden)
  const raise = orders > (state.orderFloor ?? 0)
  if (!keptSold && !raise) return state
  return { ...state, ...(keptSold ? { keptSold } : {}), ...(raise ? { orderFloor: orders } : {}) }
}

/** 기록과 꽃병만으로 다시 센 주문서 수입(장부 없이) */
function orderComputed(state: MarketState, garden?: GardenState): number {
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

/**
 * 장터 순수입 = 판매 + 주문서 − 배움 가게에서 연 상품 값. 지갑은 이것을 지출에서 뺀다(useOtherSpent 의 음수 지출) —
 * 그래서 배움 가게 구매도 지갑에서 빠진다(음수면 그만큼 지출). 장부는 수입(판매·주문서)과 지출(goodsSpent)을 나눠 보여 준다.
 */
export function marketEarned(state: MarketState, garden?: GardenState): number {
  return salesEarned(state, garden) + orderEarned(state, garden) - goodsSpent(state)
}

/* ── 배움 가게(그림책 한 쪽 열기 · 동료 재주 수업) — 중후반 금화를 영어로 잇는 결정적 상품 ───────────── */

export type GoodKind = 'page' | 'lesson'
export interface MarketGood {
  id: string
  kind: GoodKind
  /** 같은 종류 안의 순서(1부터) — 앞 것을 열어야 다음 것을 연다 */
  step: number
  name: string
  price: number
  /** 연 뒤에 듣고 읽는 영어 */
  english: string
  /** 뜻(보호자 자료 · 아이 화면에는 보이지 않는다) */
  korean: string
  /** 아이 화면에 보이는 상품 이름 */
  en: string
}

/** 그림책 「부엉이의 작은 장터」 — 한 쪽에 한 문장. 값은 뒤로 갈수록 오른다(보통 학습자로 한 쪽에 며칠~한 달) */
const STORY: readonly (readonly [number, string, string])[] = [
  [40, 'Owl opens a little market.', '부엉이가 작은 장터를 열어요.'],
  [60, 'A rabbit wants two red apples.', '토끼는 빨간 사과 두 개를 원해요.'],
  [80, 'The bear has no coins today.', '곰은 오늘 금화가 없어요.'],
  [100, 'Owl says, "You can help me."', '부엉이가 말해요. "나를 도와줄 수 있어."'],
  [130, 'The bear carries the big boxes.', '곰이 큰 상자들을 날라요.'],
  [160, 'Now the bear can buy some honey.', '이제 곰은 꿀을 살 수 있어요.'],
  [190, 'A little bird sings by the window.', '작은 새가 창가에서 노래해요.'],
  [220, 'Everyone listens and smiles.', '모두 듣고 웃어요.'],
  [260, 'The bird gets a seed for her song.', '새는 노래 값으로 씨앗 하나를 받아요.'],
  [300, 'It starts to rain on the market.', '장터에 비가 내리기 시작해요.'],
  [340, 'Friends share one big umbrella.', '친구들이 큰 우산 하나를 함께 써요.'],
  [380, 'Owl says, "See you tomorrow!"', '부엉이가 말해요. "내일 또 만나요!"'],
]
/** 동료 문장 수업 — 말하기로 배운 짧은 재주(pet-play TRICKS: Sit!·Spin! …)를 더 긴 영어 문장으로 늘린다. 수업권 값은 그림책보다 크게 오른다 */
const LESSONS: readonly (readonly [number, string, string, string])[] = [
  [90, '앉아 기다리기', 'Sit down and wait!', '앉아서 기다려!'],
  [150, '두 바퀴 돌기', 'Spin around two times!', '빙글빙글 두 바퀴 돌아!'],
  [220, '더 높이 뛰기', 'Jump up really high!', '정말 높이 펄쩍 뛰어!'],
  [300, '크게 인사하기', 'Take a big bow!', '크게 고개 숙여 인사해!'],
  [400, '친구에게 인사', 'Wave hello to my friend!', '내 친구에게 손 흔들어 인사해!'],
  [520, '같이 춤추기', 'Dance with me, please!', '나랑 같이 춤춰 줘!'],
]

export const STORY_PAGES: readonly MarketGood[] = STORY.map(([price, english, korean], index) => ({
  id: `story-${index + 1}`, kind: 'page' as const, step: index + 1, name: `그림책 ${index + 1}쪽`, en: `Story page ${index + 1}`, price, english, korean,
}))
export const TRICK_LESSONS: readonly MarketGood[] = LESSONS.map(([price, title, english, korean], index) => ({
  id: `lesson-${index + 1}`, kind: 'lesson' as const, step: index + 1, name: `문장 수업: ${title}`, en: `Lesson: ${english}`, price, english, korean,
}))
export const MARKET_GOODS: readonly MarketGood[] = [...STORY_PAGES, ...TRICK_LESSONS]
export const GOOD_KINDS: readonly GoodKind[] = ['page', 'lesson']

export function goodOf(id: unknown): MarketGood | null {
  return typeof id === 'string' ? MARKET_GOODS.find(good => good.id === id) ?? null : null
}

/** 연 상품(상품 목록 순서 · 중복 없음) */
export function ownedGoods(state: MarketState): MarketGood[] {
  const owned = new Set(state.goods ?? [])
  return MARKET_GOODS.filter(good => owned.has(good.id))
}

/** 배움 가게에 쓴 금화 — 연 상품 값의 합(같은 상품은 한 번) */
export function goodsSpent(state: MarketState): number {
  return ownedGoods(state).reduce((sum, good) => sum + good.price, 0)
}

/** 종류마다 다음에 열 상품(앞 것을 모두 연 첫 상품). 다 열었으면 그 종류는 없다 */
export function nextGoods(state: MarketState): MarketGood[] {
  const owned = new Set(state.goods ?? [])
  return GOOD_KINDS.flatMap(kind => {
    const next = MARKET_GOODS.find(good => good.kind === kind && !owned.has(good.id))
    return next ? [next] : []
  })
}

/** 상품 열기 — 그 종류의 다음 상품이고 금화가 충분할 때만. 아니면 같은 상태 */
export function buyGood(state: MarketState, id: string, balance: number): MarketState {
  const good = nextGoods(state).find(item => item.id === id)
  if (!good || !Number.isFinite(balance) || balance < good.price) return state
  return { ...state, goods: [...(state.goods ?? []), good.id] }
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
  /** 이름으로 주문한 기념품 종류. null 이면 아무 기념품이나 되는 예전 주문(가진 기념품 종류를 모를 때만) */
  souvenirId: string | null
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

/** 기념품 주문: id 가 있으면 그 종류를 이름으로(큰 주문은 count 1~2), 없으면 아무 기념품이나(예전 주문) */
type OrderWant = { seed: SeedId; count: number } | { souvenir: true; id?: string; count?: number }

/** 큰 주문 기념품의 최대 수 — 같은 종류를 둘 가졌을 때만 two */
const MAX_SOUVENIR = 2

/** 영어 낱말 복수형(기념품 이름의 마지막 낱말) */
function pluralWord(word: string): string {
  if (word === 'leaf') return 'leaves'
  if (/(s|x|z|ch|sh)$/.test(word)) return `${word}es`
  if (/[^aeiou]y$/.test(word)) return `${word.slice(0, -1)}ies`
  return `${word}s`
}

/** 기념품 영어 이름에서 관사를 뺀 이름(여럿이면 복수형) — 'a piece of chalk' → 'pieces of chalk' */
export function souvenirNoun(en: string, plural: boolean): string {
  const bare = en.replace(/^(a|an) /, '')
  if (!plural) return bare
  const [head, ...rest] = bare.split(' of ')
  const words = head.split(' ')
  words[words.length - 1] = pluralWord(words[words.length - 1])
  return [words.join(' '), ...rest].join(' of ')
}

/**
 * 기념품 주문 문장 — 큰 주문은 늘 수 낱말(one/two)이 들어간다(수까지 듣고 고른다),
 * 쉬운 주문은 관사(a/an)와 이름만(수 낱말 없음) — 두 칸의 문장 꼴이 겹치지 않는다.
 */
function souvenirLine(item: Souvenir, slot: OrderSlot, count: number, style: number): string {
  if (slot === 'easy') return [`May I have ${item.en}, please?`, `Do you have ${item.en}?`, `I am looking for ${item.en}.`][style]
  const noun = souvenirNoun(item.en, count > 1)
  return style === 0 ? `${capital(NUMBER_WORDS[count])} ${noun}, please.` : style === 1 ? `Can I have ${NUMBER_WORDS[count]} ${noun}?` : `I would like ${NUMBER_WORDS[count]} ${noun}.`
}

/** 주문 한 장 만들기 — 영어 문장 꼴(style 0~2)은 묶음 번호로 정한다 */
function makeOrder(start: number, slot: OrderSlot, want: OrderWant, style: number): OwlOrder {
  const base = { day: start, until: start + ORDER_WINDOW - 1, slot }
  if ('souvenir' in want) {
    const item = souvenirKind(want.id)
    if (!item) {
      const english = ['A souvenir from your trip, please.', 'Can I have a souvenir from your trip?', 'I would like a souvenir from your trip.'][style]
      return { ...base, kind: 'souvenir', seed: null, souvenirId: null, count: 1, english, korean: '탐험 기념품 하나 주세요.', reward: SOUVENIR_PRICE + orderBonus(slot) }
    }
    const count = slot === 'main' ? Math.min(MAX_SOUVENIR, Math.max(1, Math.floor(want.count ?? 1))) : 1
    const korean = slot === 'main' ? `${item.name} ${count}개 주세요.` : `${item.name} 하나 주세요.`
    return { ...base, kind: 'souvenir', seed: null, souvenirId: item.id, count, english: souvenirLine(item, slot, count, style), korean, reward: count * SOUVENIR_PRICE + orderBonus(slot) }
  }
  const { seed, count } = want
  const noun = FLOWER_WORDS[seed][count === 1 ? 0 : 1]
  const amount = count === 1 ? 'a' : NUMBER_WORDS[count]
  const english = style === 0 ? `${capital(NUMBER_WORDS[count])} ${noun}, please.` : style === 1 ? `Can I have ${amount} ${noun}?` : `I would like ${amount} ${noun}.`
  return { ...base, kind: 'flower', seed, souvenirId: null, count, english, korean: `${seedOf(seed).flower} ${count}송이 주세요.`, reward: count * flowerSellPrice(seed) + orderBonus(slot) }
}

/** 칸마다 묶음 번호로 정해지는 섞음 값 — 쉬운 주문은 큰 주문과 다른 값을 쓴다 */
function orderHash(start: number, slot: OrderSlot): number {
  return slot === 'main' ? mix(start / ORDER_WINDOW) : mix((start / ORDER_WINDOW) ^ 0x5bd1e995)
}

/**
 * 큰 주문 — 이 날이 든 사흘 묶음 번호로 정해진다(누구에게나 같은 묶음에 같은 주문). 여섯 묶음에 한 번쯤 기념품 주문.
 * souvenirs: 아직 팔거나 낸 적 없는 기념품 수. 0 이면 기념품 주문 대신 같은 묶음의 꽃 주문을 낸다(사흘 동안 할 일이 없지 않게 ·
 * 결정적). 생략하면 가진 것을 모르는 것으로 보고 묶음 그대로의 주문(예전 동작)을 낸다.
 * 가진 기념품 목록(heldSouvenirs)을 넘기면 그중 한 종류를 이름 + 수로 주문한다 — two 는 같은 종류를 둘 이상 가졌을 때만.
 */
export function owlOrder(day: number, souvenirs?: number | readonly HeldSouvenir[]): OwlOrder {
  const start = orderWindowStart(day)
  const hash = orderHash(start, 'main')
  const style = (hash >>> 12) % 3
  const kinds = typeof souvenirs === 'object' ? heldKinds(souvenirs) : null
  const have: number | undefined = kinds ? kinds.length : typeof souvenirs === 'number' ? souvenirs : undefined
  if (hash % 6 === 5 && (have === undefined || have > 0)) {
    if (!kinds) return makeOrder(start, 'main', { souvenir: true }, style)
    const kind = kinds[(hash >>> 16) % kinds.length]
    const count = kind.count >= 2 && ((hash >>> 20) & 1) === 1 ? 2 : 1
    return makeOrder(start, 'main', { souvenir: true, id: kind.id, count }, style)
  }
  const seed = MAIN_SEEDS[(hash >>> 3) % MAIN_SEEDS.length]
  const count = 1 + ((hash >>> 8) % (MAX_MAIN[seed] ?? 1))
  return makeOrder(start, 'main', { seed, count }, style)
}

/**
 * 쉬운 주문 — 지금 가진 꽃(left)·기념품(souvenirs)으로 바로 채울 수 있는 것 하나(결정적: 같은 묶음·같은 가진 것이면 같은 주문).
 * 큰 주문과 같은 요구는 내지 않는다(E10) — 큰 주문의 꽃 종류·큰 주문이 부른 기념품 종류·(종류를 모를 때) 「아무 기념품」끼리는 겹치지 않는다.
 * 겹치지 않는 것이 없거나 가진 것이 없으면 null(쉬운 주문 없음 — 큰 주문은 그대로 받을 수 있다).
 * souvenirs 가 가진 기념품 목록(heldSouvenirs)이면 기념품 주문은 그중 한 종류를 이름만으로(하나) 주문한다 —
 * 큰 주문이 부른 종류가 아니고, 큰 주문에 낼 몫을 빼고도 남는 종류만 고른다. 앨범 순번(number[])이면 예전처럼 아무 기념품이나.
 */
export function easyOrder(day: number, left: Readonly<Record<SeedId, number>>, souvenirs: readonly number[] | readonly HeldSouvenir[]): OwlOrder | null {
  const start = orderWindowStart(day)
  const held = souvenirs.length > 0 && (souvenirs as readonly unknown[]).every(item => typeof item === 'object' && item !== null) ? souvenirs as readonly HeldSouvenir[] : null
  const main = owlOrder(start, held ?? souvenirs.length)
  const hash = orderHash(start, 'easy')
  const style = (hash >>> 12) % 3
  // 이름으로 주문할 수 있는 종류 — 큰 주문이 부른 종류가 아니고, 가진 것이 하나 이상(큰 주문 종류가 아니므로 큰 주문 몫과 겹치지 않는다)
  const other = held ? heldKinds(held).filter(kind => kind.id !== main.souvenirId) : []
  const options: OrderWant[] = [
    ...SEEDS.filter(seed => (left[seed.id] ?? 0) >= 1 && main.seed !== seed.id).map(seed => ({ seed: seed.id, count: 1 })),
    ...(held
      ? (other.length ? [{ souvenir: true as const }] : [])
      : souvenirs.length && main.kind !== 'souvenir' ? [{ souvenir: true as const }] : []),
  ]
  if (!options.length) return null
  const pick = options[hash % options.length]
  if ('souvenir' in pick) return makeOrder(start, 'easy', other.length ? { souvenir: true, id: other[(hash >>> 16) % other.length].id } : pick, style)
  const count = Math.min(left[pick.seed] ?? 1, 1 + ((hash >>> 8) % MAX_EASY))
  return makeOrder(start, 'easy', { seed: pick.seed, count }, style)
}

/** 기념품 주문서의 고를 보기 하나 — first 는 가진 기념품의 앨범 순번(내면 이것을 낸다), 안 가진 헷갈리기 보기는 null */
export interface SouvenirChoice { id: string; first: number | null }
/** 기념품 주문서 보기의 최소 수 — 가진 종류가 적어도 다른 기념품이 섞여 듣고 골라야 한다 */
export const SOUVENIR_CHOICES = 3

const SOUVENIR_PLACE: ReadonlyMap<string, string> = new Map(PLACES.flatMap(place => place.souvenirs.map(item => [item.id, place.id] as const)))

/** 글자열 → 32비트 수(보기 섞기용, 결정적) */
function textCode(text: string): number {
  let code = 0
  for (let i = 0; i < text.length; i++) code = (Math.imul(code, 31) + text.charCodeAt(i)) >>> 0
  return code
}

/**
 * 기념품 주문서의 고를 보기(E10) — 가진 종류 전부 + 모자라면 안 가진 기념품(같은 곳 것을 먼저 — 「sound shell」과 「conch horn」처럼
 * 가까운 것)으로 SOUVENIR_CHOICES 개까지 채우고, 주문 묶음·칸으로 정해진 순서로 섞는다(같은 주문이면 늘 같은 순서).
 * 종류를 모르는 예전 주문(아무 기념품이나)은 가진 종류만. 안 가진 보기는 늘 주문과 다른 종류다(주문은 가진 종류만 부른다).
 */
export function souvenirChoices(order: Pick<OwlOrder, 'day' | 'slot' | 'souvenirId'>, held: readonly HeldSouvenir[]): SouvenirChoice[] {
  const owned: SouvenirChoice[] = heldKinds(held).map(kind => ({ id: kind.id, first: kind.first }))
  if (!order.souvenirId) return owned
  const salt = (order.day * 131 + (order.slot === 'easy' ? 7 : 0)) >>> 0
  const rank = (id: string) => mix((textCode(id) ^ salt) >>> 0)
  const have = new Set(owned.map(choice => choice.id))
  const place = SOUVENIR_PLACE.get(order.souvenirId)
  const extra = [...SOUVENIR_BY_ID.keys()]
    .filter(id => !have.has(id))
    .sort((a, b) => Number(SOUVENIR_PLACE.get(b) === place) - Number(SOUVENIR_PLACE.get(a) === place) || rank(a) - rank(b))
    .slice(0, Math.max(0, SOUVENIR_CHOICES - owned.length))
    .map(id => ({ id, first: null }))
  return [...owned, ...extra].sort((a, b) => rank(a.id) - rank(b.id))
}

/** 납품한 기록으로 주문 한 장을 다시 만든다(납품 완료 칸에 무엇을 냈는지 보여 줄 때 — 이름으로 주문한 기념품은 그 문장 그대로) */
export function orderFromRecord(record: OrderRecord): OwlOrder | null {
  const slot: OrderSlot = record.slot ?? 'main'
  const start = record.slot ? record.day : orderWindowStart(record.day)
  const style = (orderHash(start, slot) >>> 12) % 3
  if (record.seed) return makeOrder(start, slot, { seed: record.seed, count: record.count }, style)
  if (record.souvenir) return makeOrder(start, slot, record.want ? { souvenir: true, id: record.want, count: record.count } : { souvenir: true }, style)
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

/** 기념품은 고른 종류의 앨범 순번(souvenir)과 수(count, 생략 1) — 두 개면 같은 종류의 다른 기념품을 납품이 골라 함께 낸다 */
export type OrderPick = { seed: SeedId; count: number } | { souvenir: number; count?: number }
export type OrderCheck = 'ok' | 'done' | 'wrong-kind' | 'wrong-count' | 'not-enough'

/** 납품 확인 — 고른 것이 주문과 맞는지(종류 → 수 → 가진 수 순서). 벌칙 없음: 틀리면 그대로 다시 고른다 */
export function checkOrder(state: MarketState, garden: GardenState, trips: TripState, order: OwlOrder, pick: OrderPick): OrderCheck {
  if (orderDone(state, order.day, order.slot)) return 'done'
  if ('souvenir' in pick) {
    if (order.kind !== 'souvenir') return 'wrong-kind'
    if (!order.souvenirId) return souvenirsLeft(state, trips).includes(pick.souvenir) ? 'ok' : 'not-enough'
    // 이름으로 부른 종류 — 다른 기념품이면 영어를 다시 듣고 고른다
    const card = trips.album.find(entry => entry.n === pick.souvenir)
    if (card && cardSouvenir(card).id !== order.souvenirId) return 'wrong-kind'
    if ((pick.count ?? 1) !== order.count) return 'wrong-count'
    const same = heldSouvenirs(state, trips).filter(item => item.id === order.souvenirId)
    return card && same.some(item => item.n === pick.souvenir) && same.length >= order.count ? 'ok' : 'not-enough'
  }
  if (order.kind !== 'flower' || pick.seed !== order.seed) return 'wrong-kind'
  if (pick.count !== order.count) return 'wrong-count'
  return flowersLeft(state, garden)[pick.seed] >= pick.count ? 'ok' : 'not-enough'
}

/**
 * 납품 — 맞을 때만 기록한다(금화는 orderEarned 로 지갑에 더해진다). 아니면 같은 상태를 돌려준다. 납품 순간의 주문서 수입을 장부에 고정한다.
 * 두 개짜리 기념품 주문: 기록 한 장(첫 기념품 + 보너스)은 주문서 수입, 같은 종류의 나머지 기념품은 판매(soldSouvenirs)로 센다 —
 * 합이 주문서의 금화(order.reward)와 같고, 장부에는 주문서 몫만 올린다(판매 몫을 두 번 세지 않게).
 */
export function deliverOrder(state: MarketState, garden: GardenState, trips: TripState, order: OwlOrder, pick: OrderPick): MarketState {
  if (checkOrder(state, garden, trips, order, pick) !== 'ok') return state
  const named = 'souvenir' in pick && order.souvenirId ? order.souvenirId : null
  const extra = named ? heldSouvenirs(state, trips).filter(item => item.id === named && item.n !== (pick as { souvenir: number }).souvenir).slice(0, order.count - 1).map(item => item.n) : []
  const record: OrderRecord = 'souvenir' in pick
    ? { day: order.day, slot: order.slot, count: named ? order.count : 1, souvenir: pick.souvenir, ...(named ? { want: named } : {}) }
    : { day: order.day, slot: order.slot, seed: pick.seed, count: pick.count }
  const base = extra.length ? { ...state, soldSouvenirs: [...state.soldSouvenirs, ...extra] } : state
  const next = trimOrders(base, [...(state.orders ?? []), record], garden)
  const gain = order.reward - extra.length * SOUVENIR_PRICE
  return { ...next, orderFloor: Math.max(state.orderFloor ?? 0, orderEarned(state, garden) + gain, orderComputed(next, garden)) }
}

/* ── 저금 목표(작은 목표 · 큰 목표) ─────────────────────────────── */

export type GoalSlot = keyof MarketGoals
/** 이 값부터 큰 목표 — 보통 학습자(하루 11)로 아흐레쯤. 그 아래는 일주일 안쪽의 작은 목표 */
export const BIG_GOAL_MIN = 100

/** 목표로 고를 수 있는 물건의 값(꾸미기 · 가구 · 배움 가게 상품). 모르는 id 면 null */
export function goalPrice(id: unknown): number | null {
  if (typeof id !== 'string') return null
  if (DECORATIONS.some(item => item.id === id)) return priceOf(id as DecorationId)
  return FURNITURE.find(item => item.id === id)?.price ?? goodOf(id)?.price ?? null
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

export interface GoalItem { id: string; name: string; price: number; kind: 'furniture' | 'decor' | 'good' }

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
 * 추천 목표 — 아직 못 산 물건 중 가장 가까운 것(결정적 · 같은 값이면 id 순).
 * 지금 금화로 못 사는 것이 있으면 그중 가장 싼 것(조금만 더 모으면 되는 것), 모두 살 수 있으면 가장 싼 것(지금 바로 살 수 있다).
 * 후보가 하나도 없을 때만 null — 금화가 많다고 추천이 비지 않는다.
 */
export function recommendGoal(items: readonly GoalItem[], balance: number): GoalItem | null {
  const have = Number.isFinite(balance) ? Math.max(0, Math.floor(balance)) : 0
  const pool = items.filter(item => Number.isFinite(item.price) && item.price > 0).sort(byPrice)
  return pool.find(item => item.price > have) ?? pool[0] ?? null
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
      // 이름으로 주문한 종류(아는 기념품만)와 보여 주기용 수(1~2) — 주문서 수입 계산은 이 둘을 보지 않는다
      const want = souvenirKind(order.want) ? { want: order.want as string } : {}
      const count = 'want' in want && order.count === MAX_SOUVENIR ? MAX_SOUVENIR : 1
      return [{ day, ...tag, count, souvenir: order.souvenir as number, ...want }]
    }
    return []
  })
  const giftedOld = cleanSeedCounts(raw.giftedOld)
  const orderArchive = cleanOrderArchive(raw.orderArchive)
  // 연 상품: 아는 id 만, 한 번씩(두 기기에서 같은 쪽을 열어 합쳐진 중복은 하나로 — 값도 한 번만 빠진다)
  const goods = Array.isArray(raw.goods) ? [...new Set((raw.goods as unknown[]).filter((id): id is string => goodOf(id) !== null))] : []
  // 수입 장부: 증명한 판매 수는 판 수를 넘지 않게, 주문서 바닥은 양의 정수만(센 주문 기록 합을 넘는 몫은 orderEarned 가 막는다)
  const keptSold: Partial<Record<SeedId, number>> = {}
  for (const [id, n] of Object.entries(cleanSeedCounts(raw.keptSold)) as [SeedId, number][]) {
    const capped = Math.min(n, soldFlowers[id] ?? 0)
    if (capped > 0) keptSold[id] = capped
  }
  const orderFloor = isCount(raw.orderFloor) ? raw.orderFloor : 0
  const base: MarketState = {
    soldFlowers, soldSouvenirs, gifts: [], goals: cleanGoals(raw),
    ...(Object.keys(giftedOld).length ? { giftedOld } : {}),
    ...(orderArchive ? { orderArchive } : {}),
    ...(goods.length ? { goods } : {}),
    ...(Object.keys(keptSold).length ? { keptSold } : {}),
    ...(orderFloor ? { orderFloor } : {}),
  }
  // 예전 저장값이 한도를 넘으면 여기서 누적으로 옮긴다(꽃병을 모르므로 금화로 셀지는 orderEarned 가 꽃병으로 다시 맞춘다)
  const trimmed = trimOrders(trimGifts(base, gifts), orders)
  if (!trimmed.orders?.length) delete trimmed.orders
  return trimmed
}

/* ── 금화 장부 · 부엉이 인사 ─────────────────────────────── */

/** 장부 한 줄: scope 가 week 면 이번 주 값, total 이면 시점 기록이 없어 「지금까지」 값 */
export type LedgerScope = 'week' | 'total'
/** label: 한국어(보호자) · en: 아이 화면 */
export interface LedgerLine { key: string; label: string; en: string; amount: number; scope: LedgerScope }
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
  /** 배움 가게(그림책 · 재주 수업)에 쓴 금화 — 옛 호출은 생략 → 0 */
  goodsTotal?: number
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
    { key: 'plays', label: '놀이', en: 'Play', amount: playsWeek * rules.play, scope: 'week' },
    { key: 'days', label: '논 날', en: 'Play days', amount: daysWeek * rules.day, scope: 'week' },
    { key: 'before', label: '지난주까지 놀이·논 날', en: 'Play and days before', amount: (playsTotal - playsWeek) * rules.play + (daysTotal - daysWeek) * rules.day, scope: 'total' },
    { key: 'words', label: '기억한 낱말', en: 'Words you know', amount: nonNeg(input.wordsTotal) * rules.word, scope: 'total' },
    { key: 'market', label: '장터 판매', en: 'Market sales', amount: nonNeg(input.marketTotal), scope: 'total' },
    { key: 'orders', label: '부엉이 주문서', en: 'Owl orders', amount: nonNeg(input.orderTotal ?? 0), scope: 'total' },
    { key: 'events', label: '이벤트 보상', en: 'Event gifts', amount: nonNeg(input.eventTotal), scope: 'total' },
    { key: 'harvest', label: '정원 수확', en: 'Garden harvest', amount: nonNeg(input.gardenEarned ?? 0), scope: 'total' },
  ]
  const spend: LedgerLine[] = [
    { key: 'care', label: '돌봄', en: 'Buddy care', amount: careWeek, scope: 'week' },
    { key: 'care-before', label: '지난주까지 돌봄', en: 'Buddy care before', amount: careAll - careWeek, scope: 'total' },
    { key: 'decor', label: '꾸미기', en: 'Decorations', amount: nonNeg(input.decorTotal), scope: 'total' },
    { key: 'home', label: '집', en: 'Home', amount: nonNeg(input.homeTotal), scope: 'total' },
    { key: 'garden', label: '정원', en: 'Garden', amount: nonNeg(input.gardenTotal), scope: 'total' },
    { key: 'goods', label: '배움 가게', en: 'Learning shop', amount: nonNeg(input.goodsTotal ?? 0), scope: 'total' },
  ]
  const short = spend.reduce((sum, line) => sum + line.amount, 0) - income.reduce((sum, line) => sum + line.amount, 0)
  if (short > 0) income.push({ key: 'floor', label: '0에서 멈춘 금화', en: 'Coins kept at zero', amount: short, scope: 'total' })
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
    wordsTotal: learnedCount(growth),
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
    goodsTotal: goodsSpent(records.market),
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
  if (h >= 5 && h < 11) return 'Good morning! Flowers with morning dew are the prettiest.'
  if (h >= 11 && h < 17) return 'Welcome! The market is full of sunshine today.'
  if (h >= 17 && h < 21) return 'Welcome to the evening market. Pick something sunset-colored!'
  return 'This is the night owl market. Look around quietly. Hoo-hoo!'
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
