// apps/web/src/lib/play-content/coins.ts
// 금화 — 실제 학습 기록에서만 계산되는 재화. 놀이 1번 = 1, 기억한 낱말 1개 = 1, 논 날 1일 = 2.
// 번 금화는 기록에서 다시 계산되므로 사라지지 않는다(쉬어도 줄지 않음). 쓴 금화만 이 기기에 저장한다.
// 상점 가격은 등급별 고정가(뽑기·확률·현금 구매 없음). 이벤트 아이템은 팔지 않는다.

import { DECORATIONS, decorationStates, type DecorationId, type DecorationTier } from './decorations'
import type { PlayGrowth } from './growth'
import { learnedCount } from './growth'

// 균형(economy 테스트): 보통 학습자(하루 놀이 6·낱말 3)는 하루 11 — 1주 77(1단계 장식+간식),
// 가장 비싼 아이템(300)은 약 28일. 예전 값(1·2·5 → 하루 17)은 18일 만에 전설 아이템이 열려 목표가 너무 빨리 끝났다.
export const COIN_RULES = { play: 1, word: 1, day: 2 } as const

export const PRICES: Record<DecorationTier, number> = { 1: 30, 2: 80, 3: 160, 4: 300 }

export interface CoinBreakdown { plays: number; words: number; days: number; total: number }

/** 지금까지 번 금화(기록에서 계산) */
export function coinsEarned(growth: PlayGrowth): CoinBreakdown {
  const plays = (growth.skills.listen.total + growth.skills.speak.total + growth.skills.read.total + growth.skills.write.total) * COIN_RULES.play
  const words = learnedCount(growth) * COIN_RULES.word
  const days = (growth.playDays ?? 0) * COIN_RULES.day
  return { plays, words, days, total: plays + words + days }
}

export function priceOf(id: DecorationId): number {
  const item = DECORATIONS.find(decoration => decoration.id === id)
  return item ? PRICES[item.tier] : Infinity
}

/** 꾸미기 구매에 쓴 금화: 낸 값이 기록돼 있으면(특가 등) 그 값, 없으면 정가 */
export function decorSpent(bought: readonly DecorationId[], paid: Partial<Record<DecorationId, number>> = {}): number {
  return bought.reduce((sum, id) => sum + (paid[id] ?? priceOf(id)), 0)
}

/** 남은 금화 = 번 것 − 산 것에 낸 금화 합 − 그 밖에 쓴 금화(돌봄 등). 음수가 되지 않는다 */
export function coinBalance(growth: PlayGrowth, bought: readonly DecorationId[], otherSpent = 0, paid: Partial<Record<DecorationId, number>> = {}): number {
  return Math.max(0, coinsEarned(growth).total - decorSpent(bought, paid) - otherSpent)
}

/** 「+N 금화」 연출을 이미 보여 준 누적 획득 최고치(high-water)를 두는 저장 키 — 허브 동기화가 큰 값으로 합친다 */
export const COINS_SEEN_KEY = (childId: string) => `everyen-play-coins-seen:${childId}`

export interface CoinGainShow {
  /** 이번에 연출할 +N(0 이면 연출 없음) */
  gain: number
  /** 저장할 최고치 */
  seen: number
  /** 저장값을 고쳐 써야 하나(최고치가 올랐거나 처음) */
  write: boolean
}

/**
 * 「+N 금화」 연출 판정 — 이미 보여 준 누적 획득 최고치(seen) 위로 늘어난 만큼만 연출한다.
 * 기록을 늦게 읽어 잠깐 작은 값이 와도 최고치를 낮추지 않으므로, 동기화·다시 방문마다 같은 금화가 다시 날아오지 않는다.
 * 처음(저장값 없음)은 연출 없이 지금 값을 최고치로 둔다.
 */
export function coinGainToShow(saved: string | null | undefined, total: number): CoinGainShow {
  const now = Number.isFinite(total) ? Math.max(0, Math.floor(total)) : 0
  const before = saved === null || saved === undefined || saved.trim() === '' ? Number.NaN : Number(saved)
  if (!Number.isFinite(before)) return { gain: 0, seen: now, write: true }
  const seen = Math.max(0, Math.floor(before))
  if (now <= seen) return { gain: 0, seen, write: seen !== before }
  return { gain: now - seen, seen: now, write: true }
}

export interface ShopItem { id: DecorationId; price: number; affordable: boolean }

/** 상점 진열: 아직 잠긴(기록·선물·이벤트·구매 어느 것으로도 안 열린) 일반 아이템, 싼 것부터 */
export function shopItems(growth: PlayGrowth, unlockedBy: readonly DecorationId[], bought: readonly DecorationId[], otherSpent = 0, paid: Partial<Record<DecorationId, number>> = {}): ShopItem[] {
  const balance = coinBalance(growth, bought, otherSpent, paid)
  return decorationStates(growth, [...unlockedBy, ...bought])
    .filter(state => !state.unlocked && state.decoration.rule.kind !== 'event')
    .map(state => ({ id: state.decoration.id, price: PRICES[state.decoration.tier], affordable: balance >= PRICES[state.decoration.tier] }))
    .sort((a, b) => a.price - b.price)
}

export interface LearnerProfile { playsPerDay: number; wordsPerDay: number }

export const LEARNER_PROFILES = {
  light: { playsPerDay: 3, wordsPerDay: 1 },
  typical: { playsPerDay: 6, wordsPerDay: 3 },
  heavy: { playsPerDay: 15, wordsPerDay: 8 },
} as const satisfies Record<string, LearnerProfile>

/** 매일 노는 학습자가 days 일 뒤 번 금화 합계(쓰지 않았다고 가정) */
export function economyProjection(profile: LearnerProfile, days: number): number {
  const perDay = profile.playsPerDay * COIN_RULES.play + profile.wordsPerDay * COIN_RULES.word + COIN_RULES.day
  return Math.max(0, Math.floor(days)) * perDay
}
