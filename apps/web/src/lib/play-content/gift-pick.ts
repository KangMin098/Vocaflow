// apps/web/src/lib/play-content/gift-pick.ts
// 도장 선물 고르기 — 모험 일지 도장(누적 논 날 3·7·14·30·50·100일)을 받을 때마다 아직 잠긴 꾸미기 둘 중 하나를 직접 고른다.
// 후보는 정해진 규칙(가장 가까운 잠긴 아이템 순)으로 정해져 뽑기·확률·구매가 없다. 고른 아이템은 바로 열린다.

import { DAY_STAMPS } from './play-days'
import { DECORATIONS, decorationStates, type DecorationId } from './decorations'
import type { PlayGrowth } from './growth'

/** 선물을 주는 도장(첫 모험 1일은 제외) */
export const GIFT_STAMP_DAYS: readonly number[] = DAY_STAMPS.slice(1).map(stamp => stamp.at)

export interface GiftPickState {
  /** 지금까지 받을 수 있는 선물 수 */
  earned: number
  /** 아직 고르지 않은 선물 수 */
  pending: number
  /** 지금 고를 후보(최대 2개) — pending 이 0 이면 빈 배열 */
  offer: DecorationId[]
}

export function giftPick(growth: PlayGrowth, granted: readonly DecorationId[]): GiftPickState {
  const days = growth.playDays ?? 0
  const earned = GIFT_STAMP_DAYS.filter(at => days >= at).length
  const pending = Math.max(0, earned - granted.length)
  if (pending === 0) return { earned, pending, offer: [] }
  // 후보: 아직 잠긴 아이템 중 남은 양(비율)이 가장 적은 둘 — 곧 열릴 것부터, 같으면 낮은 등급·목록 순
  const locked = decorationStates(growth, granted)
    .filter(state => !state.unlocked && state.decoration.rule.kind !== 'event')
    .map((state, index) => ({ id: state.decoration.id, share: state.left / state.decoration.rule.at, tier: state.decoration.tier, index }))
    .sort((a, b) => a.share - b.share || a.tier - b.tier || a.index - b.index)
  return { earned, pending, offer: locked.slice(0, 2).map(item => item.id) }
}

/** 저장값 정리: 있는 아이템 id 만, 중복 제거 */
export function cleanGranted(saved: unknown): DecorationId[] {
  const ids = new Set<string>(DECORATIONS.map(item => item.id))
  return Array.isArray(saved) ? [...new Set(saved.filter((item): item is DecorationId => typeof item === 'string' && ids.has(item)))] : []
}
