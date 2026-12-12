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
  /** 꿈의 목표(가장 비싼 물건 중 하나 — 가구 또는 꾸미기 id) */
  dream?: string | null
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
  // 찜은 하나만: 예전 목록 저장(wishes 배열·wish 배열)은 첫 번째 아는 물건만 남긴다
  const isDecor = (value: unknown): value is DecorationId => DECORATIONS.some(item => item.id === value)
  const legacy = Array.isArray(raw.wish) ? raw.wish as unknown[] : Array.isArray(raw.wishes) ? raw.wishes as unknown[] : []
  const wish = isDecor(raw.wish) ? raw.wish : legacy.find(isDecor) ?? null
  const dream = typeof raw.dream === 'string' && raw.dream.length > 0 && raw.dream.length < 40 ? raw.dream : null
  return dream ? { soldFlowers, soldSouvenirs, gifts, wish, dream } : { soldFlowers, soldSouvenirs, gifts, wish }
}

/* ── 금화 장부 · 꿈의 목표 · 부엉이 인사 ─────────────────────────────── */

/** 장부 한 줄: scope 가 week 면 이번 주 값, total 이면 시점 기록이 없어 「지금까지」 값 */
export type LedgerScope = 'week' | 'total'
export interface LedgerLine { key: string; label: string; amount: number; scope: LedgerScope }
export interface CoinLedger { income: LedgerLine[]; spend: LedgerLine[] }

export interface LedgerInput {
  /** 이번 주 놀이 수(네 기능 week 합) */
  playsWeek: number
  /** 이번 주 논 날 수 */
  daysWeek: number
  /** 지금까지 기억한 낱말 수(주별 기록 없음) */
  wordsTotal: number
  /** 장터 수입(판매 시점 기록 없음) */
  marketTotal: number
  /** 이벤트 보상 길 금화(받은 시점 기록 없음) */
  eventTotal: number
  /** 돌봄 기록(일 번호 있음) */
  care: readonly { price: number; day: number }[]
  /** 이번 주 첫날 일 번호 */
  weekStart: number
  decorTotal: number
  homeTotal: number
  gardenTotal: number
}

/** 이번 주 첫날(성장 기록과 같은 기준: today − ((today + 3) mod 7)) */
export function weekStartOf(today: number): number {
  const day = Math.floor(today)
  return day - (((day + 3) % 7) + 7) % 7
}

const nonNeg = (n: number) => (Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0)

/** 장부 계산 — 기록에 있는 값만 쓴다(지어낸 값 없음). 주별 시점이 없는 항목은 scope 'total' */
export function coinLedger(input: LedgerInput, rules: { play: number; word: number; day: number }): CoinLedger {
  const careWeek = input.care.filter(record => record.day >= input.weekStart && record.day < input.weekStart + 7)
    .reduce((sum, record) => sum + nonNeg(record.price), 0)
  return {
    income: [
      { key: 'plays', label: '놀이', amount: nonNeg(input.playsWeek) * rules.play, scope: 'week' },
      { key: 'days', label: '논 날', amount: nonNeg(input.daysWeek) * rules.day, scope: 'week' },
      { key: 'words', label: '기억한 낱말', amount: nonNeg(input.wordsTotal) * rules.word, scope: 'total' },
      { key: 'market', label: '장터 판매', amount: nonNeg(input.marketTotal), scope: 'total' },
      { key: 'events', label: '이벤트 보상', amount: nonNeg(input.eventTotal), scope: 'total' },
    ],
    spend: [
      { key: 'care', label: '돌봄', amount: careWeek, scope: 'week' },
      { key: 'decor', label: '꾸미기', amount: nonNeg(input.decorTotal), scope: 'total' },
      { key: 'home', label: '집', amount: nonNeg(input.homeTotal), scope: 'total' },
      { key: 'garden', label: '정원', amount: nonNeg(input.gardenTotal), scope: 'total' },
    ],
  }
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

export interface DreamItem { id: string; name: string; price: number; kind: 'furniture' | 'decor' }

/** 꿈의 목표 후보 — 아직 안 가진 살 수 있는 물건 중 가장 비싼 3개(같은 값이면 id 순) */
export function dreamCandidates(items: readonly DreamItem[]): DreamItem[] {
  return [...items].filter(item => Number.isFinite(item.price) && item.price > 0)
    .sort((a, b) => b.price - a.price || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)).slice(0, 3)
}

/** 이 속도면 며칠 — 남은 금화 / 하루 평균(올림). 이미 모았으면 0, 하루 수입이 없으면 null */
export function daysToGoal(price: number, balance: number, perDay: number): number | null {
  const left = Math.max(0, Math.ceil(price) - Math.max(0, Math.floor(balance)))
  if (left === 0) return 0
  if (!Number.isFinite(perDay) || perDay <= 0) return null
  return Math.ceil(left / perDay)
}

/** 꿈의 목표 저장(아는 후보 id 만, 같은 것을 다시 고르면 해제) */
export function setDream(state: MarketState, id: string | null, known: readonly string[]): MarketState {
  if (id === null || state.dream === id) return { ...state, dream: null }
  if (!known.includes(id)) return state
  return { ...state, dream: id }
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
  const lines = (tone === 'in' ? ledger.income : ledger.spend).filter(line => line.scope === scope)
  const ratios = ledgerRatios(lines)
  return lines.map((line, i) => ({ ...line, tone, ratio: ratios[i] }))
}

/** 장부 한 편의 합계(그 기준만) */
export function ledgerSum(ledger: CoinLedger, tone: 'in' | 'out', scope: LedgerScope): number {
  return (tone === 'in' ? ledger.income : ledger.spend).filter(line => line.scope === scope).reduce((sum, line) => sum + line.amount, 0)
}

/**
 * 추천 꿈의 목표 — 아직 안 가진 물건 중 지금 금화로는 못 사는 가장 싼 것(같은 값이면 id 순, 결정적).
 * 다 살 수 있으면 null.
 */
export function recommendDream(items: readonly DreamItem[], balance: number): DreamItem | null {
  const have = Number.isFinite(balance) ? Math.max(0, Math.floor(balance)) : 0
  const pool = items.filter(item => Number.isFinite(item.price) && item.price > have)
    .sort((a, b) => a.price - b.price || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  return pool[0] ?? null
}
