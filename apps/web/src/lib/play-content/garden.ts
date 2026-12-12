// apps/web/src/lib/play-content/garden.ts
// 정원 가꾸기 — 금화로 씨앗을 사서 밭에 심으면, 심은 뒤 실제로 논 날(growth.playDays 증가분)만큼 4단계로 자란다.
// 시들거나 잃는 것은 없다 — 쉬어도 그대로 기다린다. 다 자라면 거둬서 금화를 받고 꽃을 꽃병에 모은다.
// 경제(2026-12-12): 별 1 꽃은 거둔 금화 + 시장 판 값 = 씨앗값(본전), 별 2 는 조금 더, 별 3(영어로 논 날 물을 준 꽃)만
// 씨앗값보다 확실히 이득이다(gain). 씨앗마다 자라는 기간과 이득이 달라 무엇을 심을지 고를 이유가 생긴다.
// 거둘 때 받은 금화 중 씨앗값까지는 refunded, 넘는 몫은 earned 로 따로 쌓는다(옛 저장값은 earned 0).
// 정원 꾸미기 줄(4칸)에는 정원 아이템(decorations.ts place 'garden')을 놓는다 — 가진 목록은 인자로 받는다.
// 물 주기: 밭마다 하루(일 번호) 한 번. 물만으로는 자라지 않는다 — 논 날에 준 물만 품질 점수가 되어 별(1~3)로 남는다.
// 물을 거른 날은 아무것도 잃지 않는다.
// 순수 함수만 둔다 — 논 날 수·일 번호는 인자로 받는다(시계를 읽지 않는다).

import { DECORATIONS, type DecorationId } from './decorations'

export type SeedId = 'daisy' | 'tulip' | 'sunflower' | 'lavender' | 'rose' | 'starbell'

export interface Seed {
  id: SeedId
  name: string
  flower: string
  /** 꽃의 영어 이름(듣기 버튼으로 들려준다) */
  english: string
  price: number
  /** 한 단계 자라는 데 필요한 논 날 수 */
  daysPerStage: number
  /** 시장에서 한 송이 팔 때 받는 금화(고정 — 지난 판매도 이 값으로 다시 센다) */
  sell: number
  /** 별 3 꽃 한 송이의 이득(거둔 금화 + 판 값 − 씨앗값) */
  gain: number
  /** 꽃잎 색(CSS) */
  color: string
}

// 자라는 기간(논 날) · 별 3 이득: 데이지 3일 +3(가장 싸다) · 튤립 3일 +5(짧고 알차다) · 해바라기 6일 +8 ·
// 라벤더 6일 +9 · 장미 9일 +14 · 별방울꽃 12일 +22(가장 크다, 물을 8번 줘야 별 3). daysPerStage 는 옛 저장값과 같게 둔다.
export const SEEDS: readonly Seed[] = [
  { id: 'daisy', name: '데이지 씨앗', flower: '데이지', english: 'daisy', price: 6, daysPerStage: 1, sell: 1, gain: 3, color: '#f4f1e6' },
  { id: 'tulip', name: '튤립 알뿌리', flower: '튤립', english: 'tulip', price: 10, daysPerStage: 1, sell: 2, gain: 5, color: '#e0566b' },
  { id: 'sunflower', name: '해바라기 씨앗', flower: '해바라기', english: 'sunflower', price: 14, daysPerStage: 2, sell: 3, gain: 8, color: '#f2b632' },
  { id: 'lavender', name: '라벤더 씨앗', flower: '라벤더', english: 'lavender', price: 18, daysPerStage: 2, sell: 4, gain: 9, color: '#9a7fd1' },
  { id: 'rose', name: '장미 묘목', flower: '장미', english: 'rose', price: 24, daysPerStage: 3, sell: 6, gain: 14, color: '#c8324a' },
  { id: 'starbell', name: '별방울꽃 씨앗', flower: '별방울꽃', english: 'bluebell', price: 36, daysPerStage: 4, sell: 10, gain: 22, color: '#6fb6e8' },
]

export const PLOT_COUNT = 6
/** 단계 0 씨앗 · 1 새싹 · 2 봉오리 · 3 꽃(거둘 수 있음) */
export const GARDEN_STAGES = ['씨앗', '새싹', '봉오리', '꽃'] as const
export const RIPE_STAGE = GARDEN_STAGES.length - 1
const VASE_LIMIT = 300

export interface Plot {
  seed: SeedId
  plantedAt: number
  /** 마지막으로 물 준 일 번호 */
  wateredDay?: number
  /** 논 날에 물 준 횟수(자라는 동안만 센다) */
  quality?: number
}
export type FlowerStars = 1 | 2 | 3
export const MAX_STARS = 3
export interface GardenState {
  plots: (Plot | null)[]
  /** 거둔 꽃(오래된 것부터) */
  vase: SeedId[]
  /** 꽃병 꽃마다의 별(vase 와 같은 순서 · 옛 저장값은 없을 수 있다 → 1) */
  vaseStars?: FlowerStars[]
  /** 씨앗을 사는 데 쓴 금화 누계 */
  paid: number
  /** 거둘 때 받은 금화 중 씨앗값까지의 몫 누계 */
  refunded: number
  /** 거둘 때 씨앗값을 넘겨 받은 금화(이득) 누계 — 옛 저장값은 없다 → 0 */
  earned?: number
  /** 지금까지 거둔 횟수(꽃병 300송이 한도와 별개) — 옛 저장값은 없다 → 꽃병 수 */
  harvests?: number
  /** 정원 꾸미기 줄(빈칸 null) */
  decor: (DecorationId | null)[]
}

export const GARDEN_DECOR_SLOTS = 4
/** 정원에 놓을 수 있는 꾸미기 아이템 */
export const GARDEN_DECOR_IDS: readonly DecorationId[] = DECORATIONS.filter(item => item.place === 'garden').map(item => item.id)
export function isGardenDecor(id: unknown): id is DecorationId {
  return typeof id === 'string' && (GARDEN_DECOR_IDS as readonly string[]).includes(id)
}

export const EMPTY_GARDEN: GardenState = { plots: Array<Plot | null>(PLOT_COUNT).fill(null), vase: [], paid: 0, refunded: 0, earned: 0, harvests: 0, decor: Array<DecorationId | null>(GARDEN_DECOR_SLOTS).fill(null) }

export function seedOf(id: SeedId): Seed {
  return SEEDS.find(seed => seed.id === id)!
}

/** 심은 뒤 논 날 수 → 단계(0~3). 논 날이 줄어든 저장값이어도 0 아래로 내려가지 않는다. */
export function plotStage(plot: Plot, playDays: number): number {
  const grown = Math.max(0, playDays - plot.plantedAt)
  return Math.min(RIPE_STAGE, Math.floor(grown / seedOf(plot.seed).daysPerStage))
}

/** 가장 싼 씨앗 값 */
export const CHEAPEST_SEED = Math.min(...SEEDS.map(seed => seed.price))

/** 빈 밭에 적는 심기 조건 — 고른 씨앗이 있으면 바로, 아니면 살 수 있는지(금화)로 안내한다. */
export function emptyPlotHint(balance: number, picked: SeedId | null): { ready: boolean; text: string } {
  if (picked && balance >= seedOf(picked).price) return { ready: true, text: '눌러서 심기' }
  if (balance >= CHEAPEST_SEED) return { ready: false, text: '씨앗을 고르면 심어요' }
  return { ready: false, text: `금화 ${CHEAPEST_SEED - Math.max(0, balance)}개 더 모으면 심어요` }
}

/** 다음 단계까지 남은 논 날 수(다 자랐으면 0) */
export function daysToNext(plot: Plot, playDays: number): number {
  const stage = plotStage(plot, playDays)
  if (stage >= RIPE_STAGE) return 0
  return (stage + 1) * seedOf(plot.seed).daysPerStage - Math.max(0, playDays - plot.plantedAt)
}

/** 씨앗 심기 — 빈 밭이고 금화가 충분할 때만. 아니면 그대로 돌려준다. */
export function plant(state: GardenState, plot: number, seed: SeedId, playDays: number, balance: number): GardenState {
  const info = SEEDS.find(item => item.id === seed)
  if (!info || plot < 0 || plot >= PLOT_COUNT || state.plots[plot] || balance < info.price) return state
  const plots = state.plots.slice()
  plots[plot] = { seed, plantedAt: playDays }
  return { ...state, plots, paid: state.paid + info.price }
}

function starLevel(stars: number): FlowerStars {
  return Math.min(MAX_STARS, Math.max(1, Math.floor(Number.isFinite(stars) ? stars : 1))) as FlowerStars
}

/** 거둘 때 받는 금화(별에 따라). 별 1: 씨앗값 − 판 값(팔면 본전) · 별 2: + gain/5(올림) · 별 3: + gain */
export function harvestCoins(id: SeedId, stars: number): number {
  const seed = seedOf(id)
  const level = starLevel(stars)
  const extra = level === 3 ? seed.gain : level === 2 ? Math.ceil(seed.gain / 5) : 0
  return seed.price - seed.sell + extra
}

/** 한 송이의 이득: 거둔 금화 + 시장 판 값 − 씨앗값(별 1 = 0) */
export function flowerProfit(id: SeedId, stars: number): number {
  return harvestCoins(id, stars) + flowerSellPrice(id) - seedOf(id).price
}

/** 한 번 거둘 때 씨앗값을 넘는 몫의 최댓값(저장값 정리 상한) */
const MAX_HARVEST_BONUS = Math.max(...SEEDS.map(seed => harvestCoins(seed.id, MAX_STARS) - seed.price))

/** 거두기 — 다 자란 밭만. 꽃병에 꽃을 더하고 별에 따른 금화를 준다(씨앗값까지는 refunded, 넘는 몫은 earned). */
export function harvest(state: GardenState, plot: number, playDays: number): GardenState {
  const current = state.plots[plot]
  if (!current || plotStage(current, playDays) < RIPE_STAGE) return state
  const plots = state.plots.slice()
  plots[plot] = null
  const stars = plotStars(current)
  const coins = harvestCoins(current.seed, stars)
  const back = Math.min(coins, seedOf(current.seed).price)
  const vaseStars = [...vaseStarList(state), stars].slice(-VASE_LIMIT)
  return {
    ...state, plots, vase: [...state.vase, current.seed].slice(-VASE_LIMIT), vaseStars,
    refunded: state.refunded + back,
    earned: (state.earned ?? 0) + (coins - back),
    harvests: Math.max(state.harvests ?? 0, state.vase.length) + 1,
  }
}

/** 거둘 때 듣고 고르는 그림 3개(정답 포함) — salt(밭 번호·일 번호)로 정해진다(무작위 아님). 연습이며 성장에 산입하지 않는다. */
export function harvestChoices(seed: SeedId, salt: number): SeedId[] {
  const others = SEEDS.map(item => item.id).filter(id => id !== seed)
  const n = others.length
  const s = Number.isFinite(salt) ? Math.abs(Math.floor(salt)) : 0
  const first = s % n
  const list: SeedId[] = [others[first], others[(first + 2) % n]]
  list.splice(s % 3, 0, seed)
  return list
}

/** 오늘(day) 이미 물 준 밭인가 */
export function wateredToday(plot: Plot | null, day: number): boolean {
  return !!plot && plot.wateredDay === day
}

/** 물 주기 — 자라는 중인 밭에 하루 한 번. 자라게 하지는 않는다. 오늘 놀았으면(playedToday) 품질 점수 +1. */
export function water(state: GardenState, plot: number, day: number, playedToday: boolean, playDays: number): GardenState {
  const current = state.plots[plot]
  if (!current || !Number.isInteger(day) || current.wateredDay === day || plotStage(current, playDays) >= RIPE_STAGE) return state
  const cap = seedOf(current.seed).daysPerStage * RIPE_STAGE
  const quality = Math.min(cap, (current.quality ?? 0) + (playedToday ? 1 : 0))
  const plots = state.plots.slice()
  plots[plot] = { ...current, wateredDay: day, ...(quality > 0 ? { quality } : {}) }
  return { ...state, plots }
}

/** 오늘 물 준 밭 수 / 심은 밭 수 */
export function wateredCount(state: GardenState, day: number): { watered: number; planted: number } {
  const planted = state.plots.filter(Boolean)
  return { watered: planted.filter(plot => wateredToday(plot, day)).length, planted: planted.length }
}

/** 꽃 별(1~3): 자라는 데 필요한 논 날 중 물 준 논 날의 비율 — 1번 이상 2별, 2/3 이상 3별 */
export function plotStars(plot: Plot): FlowerStars {
  const points = plot.quality ?? 0
  const need = seedOf(plot.seed).daysPerStage * RIPE_STAGE
  if (points * 3 >= need * 2) return 3
  return points >= 1 ? 2 : 1
}

/** 꽃병 꽃마다의 별(옛 저장값은 1) */
export function vaseStarList(state: GardenState): FlowerStars[] {
  return state.vase.map((_, index) => state.vaseStars?.[index] ?? 1)
}

/** 꽃병 꽃 종류별 가장 높은 별 */
export function vaseBestStars(state: GardenState): Record<SeedId, FlowerStars> {
  const best = Object.fromEntries(SEEDS.map(seed => [seed.id, 1])) as Record<SeedId, FlowerStars>
  const stars = vaseStarList(state)
  state.vase.forEach((id, index) => { if (stars[index] > best[id]) best[id] = stars[index] })
  return best
}

/** 꾸미기 놓기: 가진(owned) 정원 아이템만. 다른 칸에 있으면 옮기고, 칸에 있던 것은 가방으로. */
export function placeGardenDecor(state: GardenState, slot: number, id: DecorationId, owned: readonly DecorationId[]): GardenState {
  if (!isGardenDecor(id) || !owned.includes(id) || slot < 0 || slot >= GARDEN_DECOR_SLOTS) return state
  const decor = gardenDecor(state).map(item => (item === id ? null : item))
  decor[slot] = id
  return { ...state, decor }
}

/** 꾸미기 치우기: 칸을 비운다(아이템은 가방으로) */
export function pickGardenDecor(state: GardenState, slot: number): GardenState {
  const decor = gardenDecor(state)
  if (slot < 0 || slot >= GARDEN_DECOR_SLOTS) return state
  decor[slot] = null
  return { ...state, decor }
}

/** 꾸미기 줄(4칸으로 맞춤) */
export function gardenDecor(state: GardenState): (DecorationId | null)[] {
  return Array.from({ length: GARDEN_DECOR_SLOTS }, (_, index) => state.decor?.[index] ?? null)
}

/** 정원 가방: 가진 정원 아이템 중 줄에 놓지 않은 것 */
export function gardenBag(state: GardenState, owned: readonly DecorationId[]): DecorationId[] {
  const used = new Set(gardenDecor(state))
  return owned.filter(id => isGardenDecor(id) && !used.has(id))
}

/** 정원에 쓴 금화(돌려받은 금화를 뺀 순지출) — 지갑이 뺀다 */
export function gardenSpent(state: GardenState): number {
  return Math.max(0, state.paid - state.refunded)
}

/** 거둘 때 씨앗값보다 더 받은 금화(이득) — 지갑이 수입으로 더한다 */
export function gardenEarned(state: GardenState): number {
  return count(state.earned)
}

/** 꽃병의 꽃 종류별 수 */
export function vaseCounts(state: GardenState): Record<SeedId, number> {
  const counts = Object.fromEntries(SEEDS.map(seed => [seed.id, 0])) as Record<SeedId, number>
  for (const id of state.vase) counts[id] += 1
  return counts
}

function isSeed(value: unknown): value is SeedId {
  return SEEDS.some(seed => seed.id === value)
}
function count(value: unknown): number {
  return Number.isInteger(value) && (value as number) >= 0 ? (value as number) : 0
}

/** 저장값 정리: 아는 씨앗·정수 값만, 밭은 6칸으로 맞추고, 순지출이 남은 밭 값보다 작아지지 않게 한다. */
export function cleanGarden(saved: unknown): GardenState {
  if (!saved || typeof saved !== 'object') return EMPTY_GARDEN
  const raw = saved as Partial<Record<keyof GardenState, unknown>>
  const list: unknown[] = Array.isArray(raw.plots) ? raw.plots : []
  const plots = Array.from({ length: PLOT_COUNT }, (_, index): Plot | null => {
    const item = list[index] as Partial<Plot> | null | undefined
    if (!item || typeof item !== 'object' || !isSeed(item.seed) || !Number.isInteger(item.plantedAt) || (item.plantedAt as number) < 0) return null
    const plot: Plot = { seed: item.seed, plantedAt: item.plantedAt as number }
    if (Number.isInteger(item.wateredDay)) plot.wateredDay = item.wateredDay as number
    const quality = Math.min(count(item.quality), seedOf(item.seed).daysPerStage * RIPE_STAGE)
    if (quality > 0) plot.quality = quality
    return plot
  })
  const rawVase: unknown[] = Array.isArray(raw.vase) ? raw.vase : []
  const rawStars: unknown[] = Array.isArray(raw.vaseStars) ? raw.vaseStars : []
  const kept = rawVase.map((id, index) => ({ id, star: rawStars[index] })).filter((item): item is { id: SeedId; star: unknown } => isSeed(item.id)).slice(-VASE_LIMIT)
  const vase = kept.map(item => item.id)
  const vaseStars = kept.map(item => (item.star === 2 || item.star === 3 ? item.star : 1) as FlowerStars)
  const refunded = count(raw.refunded)
  // 거둔 횟수는 꽃병 수 이상, 이득은 거둔 횟수 × 한 번의 최대 이득까지만(깨진 값으로 금화가 생기지 않게)
  const harvests = Math.max(count(raw.harvests), vase.length)
  const earned = Math.min(count(raw.earned), harvests * MAX_HARVEST_BONUS)
  // 깨진 값으로 금화가 생기지 않게: 지불 누계는 최소한 지금 밭의 씨앗 값 + 돌려받은 금화 이상
  const floor = plots.reduce((sum, item) => sum + (item ? seedOf(item.seed).price : 0), 0) + refunded
  const rawDecor: unknown[] = Array.isArray(raw.decor) ? raw.decor : []
  const decor = Array.from({ length: GARDEN_DECOR_SLOTS }, (_, index) => {
    const id = rawDecor[index]
    return isGardenDecor(id) && rawDecor.indexOf(id) === index ? id : null
  })
  return { plots, vase, vaseStars, paid: Math.max(count(raw.paid), floor), refunded, earned, harvests, decor }
}

/** 꽃 한 송이를 시장에서 팔 때 받는 금화(고정). 별에 따른 차이는 거둘 때 받는 금화(harvestCoins)에 있다.
 *  시장은 판 수만 기록하므로 이 값을 바꾸면 지난 판매 수입도 바뀐다 — 옛 값(옛 돌려받기 금화의 절반)을 그대로 둔다. */
export function flowerSellPrice(id: SeedId): number {
  return seedOf(id).sell
}

/** 꽃병에서 아직 팔거나 선물하지 않은 꽃 수(종류별) — used 는 시장이 기록한 판/선물한 수 */
export function vaseAvailable(state: GardenState, used: Partial<Record<SeedId, number>>): Record<SeedId, number> {
  const counts = vaseCounts(state)
  for (const seed of SEEDS) counts[seed.id] = Math.max(0, counts[seed.id] - (used[seed.id] ?? 0))
  return counts
}
