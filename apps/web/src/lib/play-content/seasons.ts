// apps/web/src/lib/play-content/seasons.ts
// 계절·명절 이벤트 — 달력 기간 동안 열리는 한정 퀘스트. 기간 중 한 주에 정해진 만큼 실제로 놀면 그 계절 아이템을 받는다.
// 기간이 지나도 이미 받은 아이템은 사라지지 않고, 놓친 이벤트는 다음 해에 다시 열린다(잃는 것 없음 · 뽑기·구매 없음).
// 시각은 인자로 받는다(테스트는 고정 날짜).

import type { DecorationId } from './decorations'
import type { PlayGrowth } from './growth'

export type SeasonEventId = 'spring' | 'summer' | 'autumn' | 'winter' | 'chuseok' | 'seollal' | 'holiday' | 'pumpkin'

export interface SeasonEvent {
  id: SeasonEventId
  name: string
  item: DecorationId
  /** 이벤트 기간 중 한 주에 해야 할 놀이 횟수(네 영역 합) */
  goal: number
  /** 퀘스트 문장 */
  quest: string
  /** 동료가 건네는 말 */
  line: string
  /** 이 날짜가 이벤트 기간인지 */
  active: (date: Date) => boolean
}

const month = (date: Date) => date.getMonth() + 1
const md = (date: Date) => month(date) * 100 + date.getDate()

/** 음력 명절 양력 날짜(공휴일 첫날 기준 앞뒤 7일) — 표에 없는 해는 열리지 않는다 */
const CHUSEOK: Record<number, string> = { 2026: '2026-09-25', 2027: '2027-09-15', 2028: '2028-10-03', 2029: '2029-09-22', 2030: '2030-09-12' }
const SEOLLAL: Record<number, string> = { 2027: '2027-02-07', 2028: '2028-01-27', 2029: '2029-02-13', 2030: '2030-02-03' }
function near(table: Record<number, string>, date: Date, days = 7): boolean {
  const day = table[date.getFullYear()]
  if (!day) return false
  const [y, m, d] = day.split('-').map(Number)
  const center = Date.UTC(y, m - 1, d)
  const here = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
  return Math.abs(here - center) <= days * 86_400_000
}

/** 특별 이벤트가 앞에 — 같은 날 둘이 겹치면 특별 이벤트를 먼저 보여 준다 */
export const SEASON_EVENTS: readonly SeasonEvent[] = [
  { id: 'chuseok', name: '한가위 보름달 축제', item: 'moon-lantern', goal: 6, quest: '한가위 동안 한 주에 6번 놀기', line: '보름달처럼 낱말이 꽉 찼어!', active: date => near(CHUSEOK, date) },
  { id: 'seollal', name: '설날 연날리기', item: 'new-year-kite', goal: 6, quest: '설날 동안 한 주에 6번 놀기', line: '새해에도 높이 날자!', active: date => near(SEOLLAL, date) },
  { id: 'holiday', name: '겨울 별빛 축제', item: 'holiday-tree', goal: 6, quest: '12월 셋째 주부터 한 주에 6번 놀기', line: '별빛 트리에 네 낱말을 걸었어', active: date => md(date) >= 1215 && md(date) <= 1231 },
  { id: 'pumpkin', name: '가을 호박등 축제', item: 'pumpkin-lantern', goal: 6, quest: '10월 말 한 주에 6번 놀기', line: '호박등이 반짝, 하나도 안 무서워', active: date => md(date) >= 1020 && md(date) <= 1031 },
  { id: 'spring', name: '봄 꽃길 모험', item: 'blossom-crown', goal: 5, quest: '봄(3~5월) 동안 한 주에 5번 놀기', line: '꽃잎이 날리는 봄 모험이야', active: date => month(date) >= 3 && month(date) <= 5 },
  { id: 'summer', name: '여름 바닷가 모험', item: 'straw-hat', goal: 5, quest: '여름(6~8월) 동안 한 주에 5번 놀기', line: '바닷바람이 시원해!', active: date => month(date) >= 6 && month(date) <= 8 },
  { id: 'autumn', name: '가을 단풍 모험', item: 'maple-scarf', goal: 5, quest: '가을(9~11월) 동안 한 주에 5번 놀기', line: '단풍잎이 바스락바스락', active: date => month(date) >= 9 && month(date) <= 11 },
  { id: 'winter', name: '겨울 눈꽃 모험', item: 'snow-beanie', goal: 5, quest: '겨울(12~2월) 동안 한 주에 5번 놀기', line: '눈송이가 털모자에 내려앉았어', active: date => month(date) === 12 || month(date) <= 2 },
]

export interface SeasonEventState {
  event: SeasonEvent
  /** 이번 주 놀이 횟수(네 영역 합) */
  done: number
  /** 퀘스트를 채웠는지 */
  complete: boolean
  /** 이미 아이템을 받았는지 */
  claimed: boolean
}

/** 지금 열린 이벤트들(특별 → 계절 순) */
export function activeEvents(growth: PlayGrowth, claimed: readonly DecorationId[], now: Date): SeasonEventState[] {
  const done = growth.skills.listen.week + growth.skills.speak.week + growth.skills.read.week + growth.skills.write.week
  return SEASON_EVENTS.filter(event => event.active(now)).map(event => ({
    event,
    done: Math.min(done, event.goal),
    complete: done >= event.goal,
    claimed: claimed.includes(event.item),
  }))
}

// ── 이벤트 보상 길(5단) ──────────────────────────────────────────────
// 이벤트 기간 중 실제 놀이 횟수(위 activeEvents 와 같은 이번 주 네 영역 합, 실제 기록만)로 단을 연다.
// 단마다 기존 꾸미기 아이템이나 금화를 준다. 받은 것은 영구(이벤트 보관함에 `track:<이벤트>:<해>:<단>` 으로 남는다).
// 5단 보상은 그 이벤트의 계절 아이템이다. 놓친 단은 다음 해에 다시 열린다.

export type TrackReward = { kind: 'decor'; id: DecorationId } | { kind: 'coins'; amount: number }
export interface TrackTier { tier: number; at: number; reward: TrackReward }
export interface TrackTierState extends TrackTier { reached: boolean; claimed: boolean; key: string }

/** 이벤트별 2단·4단 꾸미기 보상(기존 아이템) */
const TRACK_DECOR: Record<SeasonEventId, readonly [DecorationId, DecorationId]> = {
  spring: ['flower-pot', 'rainbow-mat'],
  summer: ['abc-bag', 'explorer-hat'],
  autumn: ['red-glasses', 'green-scarf'],
  winter: ['star-lamp', 'ribbon-cushion'],
  chuseok: ['moon-bell', 'star-lamp'],
  seollal: ['ribbon-cushion', 'laurel'],
  holiday: ['star-lamp', 'star-cape'],
  pumpkin: ['wizard-hat', 'moon-bell'],
}
export const TRACK_COINS = [5, 10] as const

/** 5단 문턱: 1번 → … → 목표 횟수, 단마다 반드시 커진다 */
export function trackThresholds(goal: number): number[] {
  const raw = [1, Math.ceil(goal * 0.4), Math.ceil(goal * 0.6), Math.ceil(goal * 0.8), goal]
  const out: number[] = []
  for (const value of raw) out.push(Math.max(value, (out[out.length - 1] ?? 0) + 1))
  return out
}

export function eventTrack(event: SeasonEvent): TrackTier[] {
  const at = trackThresholds(event.goal)
  const [decor2, decor4] = TRACK_DECOR[event.id]
  const rewards: TrackReward[] = [
    { kind: 'coins', amount: TRACK_COINS[0] },
    { kind: 'decor', id: decor2 },
    { kind: 'coins', amount: TRACK_COINS[1] },
    { kind: 'decor', id: decor4 },
    { kind: 'decor', id: event.item },
  ]
  return rewards.map((reward, index) => ({ tier: index + 1, at: at[index], reward }))
}

export function trackKey(eventId: SeasonEventId, year: number, tier: number): string { return `track:${eventId}:${year}:${tier}` }

const TRACK_KEY = /^track:([a-z]+):(\d{4}):([1-6])$/
/** 저장된 보관함 값에서 보상 길 기록만 골라낸다 */
export function cleanTrackClaims(saved: unknown): string[] {
  if (!Array.isArray(saved)) return []
  return [...new Set(saved.filter((item): item is string => typeof item === 'string' && TRACK_KEY.test(item) && SEASON_EVENTS.some(event => event.id === TRACK_KEY.exec(item)![1])))]
}

/** 보상 길에서 받은 금화 합 */
export function trackCoins(claims: readonly string[]): number {
  let total = 0
  for (const key of cleanTrackClaims(claims)) {
    const [, id, , tier] = TRACK_KEY.exec(key)!
    const event = SEASON_EVENTS.find(entry => entry.id === id)!
    const reward = Number(tier) === BONUS_TIER ? BONUS_REWARD : eventTrack(event)[Number(tier) - 1].reward
    if (reward.kind === 'coins') total += reward.amount
  }
  return total
}

/** 한 이벤트의 보상 길 상태. plays = 이벤트 기간 이번 주 실제 놀이 횟수 */
export function trackState(event: SeasonEvent, plays: number, claims: readonly string[], ownedItems: readonly DecorationId[], year: number): TrackTierState[] {
  return eventTrack(event).map(tier => {
    const key = trackKey(event.id, year, tier.tier)
    // 5단은 예전 「받기」로 이미 받은 계절 아이템이면 받은 것으로 본다(하위 호환)
    const legacy = tier.tier === 5 && tier.reward.kind === 'decor' && ownedItems.includes(tier.reward.id)
    return { ...tier, key, reached: plays >= tier.at, claimed: claims.includes(key) || legacy }
  })
}

/** 놀이 횟수(네 영역 이번 주 합) */
export function eventPlays(growth: PlayGrowth): number {
  return growth.skills.listen.week + growth.skills.speak.week + growth.skills.read.week + growth.skills.write.week
}

// ── 이벤트 미션 3개 · 보너스 단 ─────────────────────────────────────
// 이벤트 기간 이번 주 실제 기록(말하기·읽기 횟수, 논 날 수)으로만 채운다. 셋을 다 채우면 보상 길 끝에 보너스 단(6단)이 열린다.
// 받은 보너스는 같은 보관함에 `track:<이벤트>:<해>:6` 으로 영구히 남는다. 못 채워도 잃는 것은 없다.

export type MissionId = 'speak' | 'read' | 'days'
export interface EventMission { id: MissionId; label: string; goal: number; done: number; complete: boolean }

export const BONUS_TIER = 6
export const BONUS_REWARD: TrackReward = { kind: 'coins', amount: 15 }

/** 이벤트 미션 3개(특별 이벤트는 조금 더 높다) */
export function eventMissions(event: SeasonEvent, growth: PlayGrowth): EventMission[] {
  const special = event.goal >= 6
  const goals: Record<MissionId, number> = { speak: special ? 5 : 4, read: 3, days: special ? 3 : 2 }
  const done: Record<MissionId, number> = { speak: growth.skills.speak.week, read: growth.skills.read.week, days: growth.daysThisWeek }
  const labels: Record<MissionId, string> = {
    speak: `이번 주 말하기 ${goals.speak}번`,
    read: `이번 주 읽기 ${goals.read}번`,
    days: `이번 주 ${goals.days}일 놀기`,
  }
  return (['speak', 'read', 'days'] as const).map(id => ({ id, label: labels[id], goal: goals[id], done: Math.min(done[id], goals[id]), complete: done[id] >= goals[id] }))
}

export interface BonusTierState { key: string; reward: TrackReward; reached: boolean; claimed: boolean }
export function bonusTier(event: SeasonEvent, missions: readonly EventMission[], claims: readonly string[], year: number): BonusTierState {
  const key = trackKey(event.id, year, BONUS_TIER)
  return { key, reward: BONUS_REWARD, reached: missions.length > 0 && missions.every(mission => mission.complete), claimed: claims.includes(key) }
}

/** 이벤트가 끝나기까지 남은 날(오늘 포함). 오늘 닫혀 있으면 0 */
export function eventDaysLeft(event: SeasonEvent, now: Date): number {
  if (!event.active(now)) return 0
  let left = 0
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12)
  while (event.active(day) && left < 120) { left++; day.setDate(day.getDate() + 1) }
  return left
}

/** 보상 길 단계 표시: 받음 · 지금 받기 · 다음 목표(처음 닿지 않은 단 하나) · 잠김. 「받기」는 닿은 단에만 나온다. */
export type TierPhase = 'claimed' | 'ready' | 'next' | 'locked'
export function tierPhases(tiers: readonly Pick<TrackTierState, 'reached' | 'claimed'>[]): TierPhase[] {
  const firstLocked = tiers.findIndex(tier => !tier.reached && !tier.claimed)
  return tiers.map((tier, index) => tier.claimed ? 'claimed' : tier.reached ? 'ready' : index === firstLocked ? 'next' : 'locked')
}
