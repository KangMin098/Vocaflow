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
  const done = eventPlays(growth)
  return SEASON_EVENTS.filter(event => event.active(now)).map(event => ({
    event,
    done: Math.min(done, event.goal),
    complete: done >= event.goal,
    claimed: claimed.includes(event.item),
  }))
}

// ── 시즌 달력 ───────────────────────────────────────────────────────
// 날짜 칸 = 그 날의 달력 날짜(지역 시각). 한국 기기에서는 growth.seoulDay 와 같은 수라 growth.weeks[].start 와 맞는다.
// 주는 월요일부터. 시즌 1주 = 시즌 첫날이 든 주. 보상 키의 해는 「시즌이 시작한 해」다 —
// 12월에 시작한 겨울은 1·2월에도 같은 해로 묶여, 해가 바뀌어도 같은 보상을 다시 받지 않는다.

const DAY = 86_400_000
/** 한 시즌에 셀 수 있는 최대 주(겨울 13~14주 + 여유) */
export const MAX_SEASON_WEEKS = 20

export function calendarDay(date: Date): number {
  return Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY)
}
/** 그 날이 든 주의 월요일 날짜 칸(1970-01-01 = 목요일 → +3 이면 월요일 0) */
export function mondayOf(day: number): number {
  return day - ((((day + 3) % 7) + 7) % 7)
}
function dateOfDay(day: number): Date {
  const utc = new Date(day * DAY)
  return new Date(utc.getUTCFullYear(), utc.getUTCMonth(), utc.getUTCDate(), 12)
}

export interface SeasonCalendar {
  /** 시즌이 시작한 해(보상 키의 해) */
  year: number
  /** 시즌 첫날 · 마지막 날(날짜 칸) */
  startDay: number
  endDay: number
  /** 지금이 몇 주째(1부터) */
  week: number
  /** 시즌 전체 주 수 */
  weeks: number
  /** 주마다 월요일 날짜 칸(1주 → 마지막 주) */
  weekStarts: number[]
}

/** 지금 열린 이벤트의 시즌 달력. 오늘 닫혀 있으면 null */
export function seasonCalendar(event: SeasonEvent, now: Date): SeasonCalendar | null {
  if (!event.active(now)) return null
  const today = calendarDay(now)
  let start = today
  while (today - start < 150 && event.active(dateOfDay(start - 1))) start--
  let end = today
  while (end - today < 150 && event.active(dateOfDay(end + 1))) end++
  const first = mondayOf(start)
  const weeks = Math.min(MAX_SEASON_WEEKS, Math.floor((mondayOf(end) - first) / 7) + 1)
  const week = Math.min(weeks, Math.floor((mondayOf(today) - first) / 7) + 1)
  return { year: dateOfDay(start).getFullYear(), startDay: start, endDay: end, week, weeks, weekStarts: Array.from({ length: weeks }, (_, index) => first + 7 * index) }
}

// ── 주간 보상 길 ────────────────────────────────────────────────────
// 시즌 안에서 주마다 새 단 묶음(5단 + 보너스 단)이 열린다. 1·2단은 그 주 실제 놀이 횟수(네 영역 합), 3·4·5단은 그 주에 논 날 수로 열린다.
// 지난 주에 닿았지만 못 받은 단은 사라지지 않고 시즌 안에서 언제든 받는다(벌칙·소멸 없음).
// 보상: 금화 · 시즌 도장(그 시즌 전용 수집 도장) · 1주 5단만 그 시즌 아이템. 초반 해금 꾸미기는 주지 않는다.
// 받은 기록은 이벤트 보관함에 `track:<이벤트>:<시즌 시작 해>:w<주>:<단>` 으로 영구히 남는다(6단 = 보너스).
// 예전 키 `track:<이벤트>:<해>:<단>` 은 그 해 시즌의 1주 같은 단으로 옮긴다 — 1주 금화 값이 예전 값과 같아 지갑이 바뀌지 않는다.

export type TrackReward = { kind: 'decor'; id: DecorationId } | { kind: 'coins'; amount: number } | { kind: 'stamp'; big: boolean }
/** 단 문턱의 단위: 그 주 놀이 횟수(네 영역 합) 또는 그 주에 논 날 수 */
export type TierUnit = 'plays' | 'days'
export interface TrackTier { tier: number; at: number; unit: TierUnit; reward: TrackReward }
export interface TrackTierState extends TrackTier { reached: boolean; claimed: boolean; key: string }
/** 한 주의 실제 기록 중 단을 여는 값 */
export interface WeekCounts { plays: number; days: number }

/** 시즌 도장 이름(그 시즌 전용 수집 도장 — 새 원화 없이 도장 모양으로 그린다) */
export const STAMP_NAME: Record<SeasonEventId, string> = {
  spring: '벚꽃', summer: '조개', autumn: '단풍', winter: '눈꽃', chuseok: '보름달', seollal: '방패연', holiday: '별빛', pumpkin: '호박등',
}

/**
 * 1주는 예전 보상 길과 같은 금화(5 · 10 · 보너스 15) — 옮긴 기록의 금화가 그대로 맞는다.
 * 2주부터는 주마다 금화 2 · 3 · 보너스 5(주 최대 +10) — 보통 학습자 주 77금화의 약 13%로, coins.ts 균형
 * (300금화 아이템까지 약 28일)을 크게 당기지 않는다. 주마다 받는 재미는 시즌 도장이 맡는다.
 */
export const FIRST_WEEK_COINS = [5, 10] as const
export const LATER_WEEK_COINS = [2, 3] as const
export const BONUS_TIER = 6
export function bonusReward(week: number): TrackReward {
  return { kind: 'coins', amount: week === 1 ? 15 : 5 }
}

/** 5단 문턱(횟수만): 1번 → … → 목표 횟수, 단마다 반드시 커진다 — 시즌 날이 4일보다 적은 짧은 주에 쓴다 */
export function trackThresholds(goal: number): number[] {
  const raw = [1, Math.ceil(goal * 0.4), Math.ceil(goal * 0.6), Math.ceil(goal * 0.8), goal]
  const out: number[] = []
  for (const value of raw) out.push(Math.max(value, (out[out.length - 1] ?? 0) + 1))
  return out
}

/**
 * 한 주 단 문턱: 1·2단은 놀이 횟수, 3·4·5단은 그 주에 논 날 2·3·4일 — 한 번 앉아서 끝나지 않고 여러 날에 나눠 오게 한다.
 * 그 주의 시즌 날(seasonDays)이 4일보다 적으면(시즌 첫·끝 주가 짧을 때) 날 문턱을 채울 수 없으므로 예전처럼 횟수만 쓴다.
 */
export const DAY_TIERS = [2, 3, 4] as const
export function tierNeeds(goal: number, seasonDays = 7): { at: number; unit: TierUnit }[] {
  const plays = trackThresholds(goal)
  if (seasonDays < DAY_TIERS[DAY_TIERS.length - 1]) return plays.map(at => ({ at, unit: 'plays' }))
  return [{ at: 1, unit: 'plays' }, { at: Math.ceil(goal * 0.6), unit: 'plays' }, ...DAY_TIERS.map(at => ({ at, unit: 'days' as const }))]
}

/** 한 주의 단 묶음. seasonDays = 그 주 안의 시즌 날 수(기본 7) */
export function weekTrack(event: SeasonEvent, week: number, seasonDays = 7): TrackTier[] {
  const needs = tierNeeds(event.goal, seasonDays)
  const coins = week === 1 ? FIRST_WEEK_COINS : LATER_WEEK_COINS
  const rewards: TrackReward[] = [
    { kind: 'coins', amount: coins[0] },
    { kind: 'stamp', big: false },
    { kind: 'coins', amount: coins[1] },
    { kind: 'stamp', big: false },
    week === 1 ? { kind: 'decor', id: event.item } : { kind: 'stamp', big: true },
  ]
  return rewards.map((reward, index) => ({ tier: index + 1, ...needs[index], reward }))
}

/** 단 하나가 그 주 기록으로 닿았는지 */
export function tierReached(tier: Pick<TrackTier, 'at' | 'unit'>, counts: WeekCounts): boolean {
  return (tier.unit === 'days' ? counts.days : counts.plays) >= tier.at
}

/** 시즌 도장 값: 작은 도장 1개, 큰 도장은 도장 3개 몫 */
export const STAMP_VALUE = { small: 1, big: 3 } as const
export function stampValue(reward: TrackReward): number {
  return reward.kind === 'stamp' ? (reward.big ? STAMP_VALUE.big : STAMP_VALUE.small) : 0
}

/** 보상 이름(화면에 그대로 보인다) */
export function rewardLabel(event: SeasonEvent, reward: TrackReward, decorName: (id: DecorationId) => string): string {
  if (reward.kind === 'coins') return `금화 ${reward.amount}`
  if (reward.kind === 'stamp') return `${STAMP_NAME[event.id]} ${reward.big ? '큰 도장' : '도장'}`
  return decorName(reward.id)
}

export function trackKey(eventId: SeasonEventId, seasonYear: number, week: number, tier: number): string { return `track:${eventId}:${seasonYear}:w${week}:${tier}` }

const TRACK_KEY = /^track:([a-z]+):(\d{4}):w(\d{1,2}):([1-6])$/
const LEGACY_TRACK_KEY = /^track:([a-z]+):(\d{4}):([1-6])$/
const isEventId = (id: string): id is SeasonEventId => SEASON_EVENTS.some(event => event.id === id)

/** 저장된 값 하나를 지금 키로: 예전 키는 그 해 시즌 1주로 옮기고, 아니면 그대로. 보상 길 기록이 아니면 null */
export function migrateTrackKey(item: unknown): string | null {
  if (typeof item !== 'string') return null
  const now = TRACK_KEY.exec(item)
  if (now) {
    const week = Number(now[3])
    return isEventId(now[1]) && week >= 1 && week <= MAX_SEASON_WEEKS ? trackKey(now[1], Number(now[2]), week, Number(now[4])) : null
  }
  const old = LEGACY_TRACK_KEY.exec(item)
  return old && isEventId(old[1]) ? trackKey(old[1], Number(old[2]), 1, Number(old[3])) : null
}

/** 저장된 보관함 값에서 보상 길 기록만 골라 지금 키로 옮긴다(중복 제거) */
export function cleanTrackClaims(saved: unknown): string[] {
  if (!Array.isArray(saved)) return []
  const out: string[] = []
  for (const item of saved) {
    const key = migrateTrackKey(item)
    if (key && !out.includes(key)) out.push(key)
  }
  return out
}

/** 보상 길에서 받은 금화 합 */
export function trackCoins(claims: readonly string[]): number {
  let total = 0
  for (const key of cleanTrackClaims(claims)) {
    const [, id, , week, tier] = TRACK_KEY.exec(key)!
    const event = SEASON_EVENTS.find(entry => entry.id === id)!
    const reward = Number(tier) === BONUS_TIER ? bonusReward(Number(week)) : weekTrack(event, Number(week))[Number(tier) - 1].reward
    if (reward.kind === 'coins') total += reward.amount
  }
  return total
}

/** 한 주의 보상 길 상태. counts = 그 주 실제 놀이 횟수와 논 날 수 · seasonDays = 그 주 안의 시즌 날 수 */
export function trackState(event: SeasonEvent, week: number, counts: WeekCounts, claims: readonly string[], ownedItems: readonly DecorationId[], seasonYear: number, seasonDays = 7): TrackTierState[] {
  return weekTrack(event, week, seasonDays).map(tier => {
    const key = trackKey(event.id, seasonYear, week, tier.tier)
    // 시즌 아이템을 예전 「받기」로 이미 받았으면 받은 것으로 본다(하위 호환)
    const legacy = tier.reward.kind === 'decor' && ownedItems.includes(tier.reward.id)
    return { ...tier, key, reached: tierReached(tier, counts), claimed: claims.includes(key) || legacy }
  })
}

/** 그 주(월요일 날짜 칸 weekStart) 안에 시즌이 열린 날 수 */
export function seasonDaysInWeek(calendar: Pick<SeasonCalendar, 'startDay' | 'endDay'>, weekStart: number): number {
  const from = Math.max(weekStart, calendar.startDay)
  const to = Math.min(weekStart + 6, calendar.endDay)
  return Math.max(0, to - from + 1)
}

/** 놀이 횟수(네 영역 이번 주 합) */
export function eventPlays(growth: PlayGrowth): number {
  return growth.skills.listen.week + growth.skills.speak.week + growth.skills.read.week + growth.skills.write.week
}

// ── 이벤트 미션 3개 · 보너스 단 ─────────────────────────────────────
// 이번 주 실제 기록(말하기·읽기 횟수, 논 날 수)으로만 채운다. 셋을 다 채우면 그 주 보너스 단(6단)이 열린다.
// 지난 주 보너스는 그 주 기록(아래 주별 기록)으로 미션 셋이 채워졌으면 시즌 안에서 받는다. 못 채워도 잃는 것은 없다.

export type MissionId = 'speak' | 'read' | 'days'
export interface EventMission { id: MissionId; label: string; goal: number; done: number; complete: boolean }

/** 이벤트 미션 3개(특별 이벤트는 조금 더 높다) — 이번 주 기록 */
export function eventMissions(event: SeasonEvent, growth: PlayGrowth): EventMission[] {
  return missionsFor(event, { speak: growth.skills.speak.week, read: growth.skills.read.week, days: growth.daysThisWeek })
}

/** 한 주의 말하기·읽기 횟수와 논 날 수로 미션 3개를 계산한다 */
export function missionsFor(event: SeasonEvent, counts: { speak: number; read: number; days: number }): EventMission[] {
  const special = event.goal >= 6
  const goals: Record<MissionId, number> = { speak: special ? 5 : 4, read: 3, days: special ? 3 : 2 }
  const done: Record<MissionId, number> = counts
  const labels: Record<MissionId, string> = {
    speak: `이번 주 말하기 ${goals.speak}번`,
    read: `이번 주 읽기 ${goals.read}번`,
    days: `이번 주 ${goals.days}일 놀기`,
  }
  return (['speak', 'read', 'days'] as const).map(id => ({ id, label: labels[id], goal: goals[id], done: Math.min(done[id], goals[id]), complete: done[id] >= goals[id] }))
}

export interface BonusTierState { key: string; reward: TrackReward; reached: boolean; claimed: boolean }
export function bonusTier(event: SeasonEvent, week: number, reached: boolean, claims: readonly string[], seasonYear: number): BonusTierState {
  const key = trackKey(event.id, seasonYear, week, BONUS_TIER)
  return { key, reward: bonusReward(week), reached, claimed: claims.includes(key) }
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

// ── 주별 기록(이 기기) ──────────────────────────────────────────────
// growth.weeks 는 최근 4주의 기능별 횟수만 담고 논 날 수는 없다. 지난 주의 미수령 단·보너스를 시즌 안에서 지키려고,
// 허브가 본 그 주 실제 기록(놀이·말하기·읽기 횟수, 논 날 수)을 기기에 남긴다. 값은 늘기만 한다(본 것 중 큰 값).
// 키 = 그 주 월요일 날짜 칸. 기록이 없는 주는 모른다(0으로 꾸미지 않는다).

export interface WeekRecord { plays: number; speak: number; read: number; days: number }
export type WeekLog = Readonly<Record<string, WeekRecord>>
export const WEEK_LOG_KEEP = 30
const RECORD_FIELDS = ['plays', 'speak', 'read', 'days'] as const

export function cleanWeekLog(saved: unknown): WeekLog {
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return {}
  const out: Record<string, WeekRecord> = {}
  for (const [key, value] of Object.entries(saved as Record<string, unknown>)) {
    if (!/^\d{1,6}$/.test(key) || !value || typeof value !== 'object') continue
    const numbers = RECORD_FIELDS.map(field => Number((value as Record<string, unknown>)[field] ?? 0))
    if (numbers.some(number => !Number.isFinite(number) || number < 0)) continue
    const [plays, speak, read, days] = numbers.map(Math.floor)
    out[key] = { plays, speak, read, days: Math.min(days, 7) }
  }
  return out
}

const maxRecord = (a: WeekRecord | undefined, b: WeekRecord): WeekRecord => a
  ? { plays: Math.max(a.plays, b.plays), speak: Math.max(a.speak, b.speak), read: Math.max(a.read, b.read), days: Math.max(a.days, b.days) }
  : b
const sameRecord = (a: WeekRecord, b: WeekRecord) => RECORD_FIELDS.every(field => a[field] === b[field])
const weekSum = (skills: Record<string, number>) => Object.values(skills).reduce((total, count) => total + count, 0)

/** 지금 growth 가 보여 주는 주별 실제 기록(이번 주는 논 날 수까지, 지난 주는 횟수만) */
function growthRecords(growth: PlayGrowth, now: Date): Map<number, WeekRecord> {
  const current = mondayOf(calendarDay(now))
  const seen = new Map<number, WeekRecord>()
  for (const week of growth.weeks ?? []) {
    if (week.start > current) continue
    seen.set(week.start, { plays: weekSum(week.skills), speak: week.skills.speak ?? 0, read: week.skills.read ?? 0, days: 0 })
  }
  seen.set(current, maxRecord(seen.get(current), { plays: eventPlays(growth), speak: growth.skills.speak.week, read: growth.skills.read.week, days: growth.daysThisWeek }))
  return seen
}

/** 기록에 지금 본 값을 더한다(큰 값). 바뀐 것이 없으면 같은 객체를 돌려준다(쓰기 생략) */
export function nextWeekLog(log: WeekLog, growth: PlayGrowth, now: Date): WeekLog {
  let changed = false
  const out: Record<string, WeekRecord> = { ...log }
  for (const [start, record] of growthRecords(growth, now)) {
    const before = out[String(start)]
    if (!before && RECORD_FIELDS.every(field => record[field] === 0)) continue
    const merged = maxRecord(before, record)
    if (before && sameRecord(before, merged)) continue
    out[String(start)] = merged
    changed = true
  }
  if (!changed) return log
  const keys = Object.keys(out).map(Number).sort((a, b) => b - a)
  for (const old of keys.slice(WEEK_LOG_KEEP)) delete out[String(old)]
  return out
}

/** 한 주의 실제 기록: growth 와 기기 기록 중 큰 값. 다음 주거나 아무 기록도 없으면 null */
export function weekRecord(growth: PlayGrowth, log: WeekLog, start: number, now: Date): WeekRecord | null {
  if (start > mondayOf(calendarDay(now))) return null
  const fromGrowth = growthRecords(growth, now).get(start)
  const fromLog = log[String(start)]
  if (!fromGrowth) return fromLog ?? null
  return maxRecord(fromLog, fromGrowth)
}

// ── 시즌 주간 보기 ──────────────────────────────────────────────────

export interface SeasonWeekView {
  week: number
  start: number
  current: boolean
  /** 이미 열린 주(이번 주까지) */
  open: boolean
  /** 그 주 놀이 횟수 — 기록이 없으면 null(0으로 꾸미지 않는다) */
  plays: number | null
  /** 그 주에 논 날 수 — 기록이 없으면 null. 횟수만 남은 지난 주는 「놀았으면 적어도 하루」만 인정한다 */
  days: number | null
  /** 그 주 안에 시즌이 열린 날 수(4일보다 적으면 단은 횟수만 본다) */
  seasonDays: number
  tiers: TrackTierState[]
  bonus: BonusTierState
  /** 그 주 미션 3개(기록이 없으면 빈 목록) */
  missions: EventMission[]
  /** 닿았지만 아직 안 받은 단 수(보너스 포함) */
  waiting: number
}

export interface SeasonView { calendar: SeasonCalendar; weeks: SeasonWeekView[]; stamps: number }

/** 지금 열린 시즌의 주별 보상 길 — 이번 주까지는 열리고, 다음 주는 미리보기로 하나만 */
export function seasonView(event: SeasonEvent, growth: PlayGrowth, claims: readonly string[], ownedItems: readonly DecorationId[], log: WeekLog, now: Date): SeasonView | null {
  const calendar = seasonCalendar(event, now)
  if (!calendar) return null
  const shown = Math.min(calendar.weeks, calendar.week + 1)
  const weeks = calendar.weekStarts.slice(0, shown).map((start, index): SeasonWeekView => {
    const week = index + 1
    const open = week <= calendar.week
    const record = open ? weekRecord(growth, log, start, now) : null
    const days = record ? Math.max(record.days, record.plays > 0 ? 1 : 0) : null
    const seasonDays = seasonDaysInWeek(calendar, start)
    const tiers = trackState(event, week, { plays: record?.plays ?? 0, days: days ?? 0 }, claims, ownedItems, calendar.year, seasonDays)
    const missions = record ? missionsFor(event, record) : []
    const bonus = bonusTier(event, week, missions.length > 0 && missions.every(mission => mission.complete), claims, calendar.year)
    const waiting = tiers.filter(tier => tier.reached && !tier.claimed).length + (bonus.reached && !bonus.claimed ? 1 : 0)
    return { week, start, current: week === calendar.week, open, plays: record?.plays ?? null, days, seasonDays, tiers, bonus, missions, waiting }
  })
  return { calendar, weeks, stamps: seasonStamps(event, calendar.year, claims) }
}

/** 그 시즌(이벤트 · 시즌 시작 해)에 받은 도장 수 — 큰 도장은 3개로 센다 */
export function seasonStamps(event: SeasonEvent, seasonYear: number, claims: readonly string[]): number {
  const prefix = `track:${event.id}:${seasonYear}:`
  let total = 0
  for (const key of cleanTrackClaims(claims)) {
    if (!key.startsWith(prefix)) continue
    const [, , , week, tier] = TRACK_KEY.exec(key)!
    if (Number(tier) !== BONUS_TIER) total += stampValue(weekTrack(event, Number(week))[Number(tier) - 1].reward)
  }
  return total
}

/** 지금 주에서 다음으로 닿을 단까지 남은 것(없으면 null = 끝 단까지 다 닿음) */
export function nextTierGap(tiers: readonly TrackTierState[], counts: WeekCounts): { tier: number; unit: TierUnit; left: number } | null {
  const next = tiers.find(tier => !tier.reached)
  if (!next) return null
  return { tier: next.tier, unit: next.unit, left: next.at - (next.unit === 'days' ? counts.days : counts.plays) }
}

// ── 도장 교환소 ─────────────────────────────────────────────────────
// 시즌 도장을 시즌 한정 보상과 바꾼다(정해진 가격 · 뽑기·확률·현금 없음). 바꾼 것은 사라지지 않는다.
// 칭호·액자는 새 원화 없이 글자·테두리로 그린다. 꾸미기는 기존 원화 중 늦게 열리는(3·4등급) 아이템만 — 초반 해금(1·2등급)과
// 이벤트 아이템(보상 길 1주 5단)과 겹치지 않는다. 이미 가진 것은 건너뛰고 다음 후보를 정해진 순서로 고른다.
// 시즌 끝 큰 보상은 쓰지 않고 「모은」 도장 수로 받는다 — 바꿔 써도 큰 보상까지 가는 길은 줄지 않는다.
// 기록은 `everyen-play-stamp-shop:<아이>` 에 `shop:<이벤트>:<시즌 해>:<칸>[:<꾸미기 id>]` 문자열 목록으로 남긴다.

export type ShopSlot = 'title' | 'frame' | 'decor' | 'grand'
/** 석 달 계절 이벤트와 2~3주 축제의 가격(도장 수). 축제는 꾸미기 칸 없이 큰 보상이 꾸미기다 */
export const SHOP_PRICES = {
  season: { title: 8, frame: 16, decor: 24, grand: 30 },
  festival: { title: 2, frame: 4, grand: 6 },
} as const
export const isFestival = (event: SeasonEvent) => event.goal >= 6

/** 칭호(바꾸면 이벤트 머리에 띠로 보인다) · 큰 보상 칭호 · 액자 이름 */
export const SHOP_TITLE: Record<SeasonEventId, { title: string; grand: string; frame: string }> = {
  winter: { title: '눈꽃 모험가', grand: '눈꽃 전설 모험가', frame: '얼음 결정 액자' },
  holiday: { title: '별빛 지킴이', grand: '은하수 별빛 지킴이', frame: '반짝 전구 액자' },
  spring: { title: '꽃길 모험가', grand: '봄바람 꽃길 대장', frame: '벚꽃 가지 액자' },
  summer: { title: '파도 탐험가', grand: '바다의 전설 탐험가', frame: '조개 물결 액자' },
  autumn: { title: '단풍 산책가', grand: '황금 들판 산책 대장', frame: '단풍잎 액자' },
  chuseok: { title: '보름달 친구', grand: '한가위 보름달 대장', frame: '달빛 구름 액자' },
  seollal: { title: '방패연 날리미', grand: '새해 하늘 연 대장', frame: '색동 액자' },
  pumpkin: { title: '호박등 친구', grand: '호박등 축제 대장', frame: '보라 별밤 액자' },
}

/** 꾸미기 후보(늦게 열리는 3·4등급만, 정해진 순서) — 앞에서부터 아직 안 가진 것 하나 */
const DECOR_PICKS: Record<SeasonEventId, readonly DecorationId[]> = {
  winter: ['moon-bell', 'wizard-hat', 'crown'],
  holiday: ['moon-bell', 'crown', 'wizard-hat'],
  spring: ['crown', 'moon-bell', 'wizard-hat'],
  summer: ['crown', 'wizard-hat', 'moon-bell'],
  autumn: ['wizard-hat', 'moon-bell', 'crown'],
  chuseok: ['moon-bell', 'wizard-hat', 'crown'],
  seollal: ['crown', 'moon-bell', 'wizard-hat'],
  pumpkin: ['wizard-hat', 'crown', 'moon-bell'],
}
/** 계절 이벤트 큰 보상: 전설(4등급) 보물 상자부터 */
const GRAND_PICKS: readonly DecorationId[] = ['treasure', 'crown', 'wizard-hat', 'moon-bell']
export const SHOP_DECOR_POOL: readonly DecorationId[] = [...new Set([...Object.values(DECOR_PICKS).flat(), ...GRAND_PICKS])]

export function shopKey(eventId: SeasonEventId, seasonYear: number, slot: ShopSlot, decor?: DecorationId | null): string {
  return `shop:${eventId}:${seasonYear}:${slot}${decor ? `:${decor}` : ''}`
}
const SHOP_KEY = /^shop:([a-z]+):(\d{4}):(title|frame|decor|grand)(?::([a-z-]+))?$/

/** 저장값 정리: 바른 교환 기록만, 한 시즌 한 칸에 하나(먼저 것) */
export function cleanShopLog(saved: unknown): string[] {
  if (!Array.isArray(saved)) return []
  const out: string[] = []
  const seen = new Set<string>()
  for (const item of saved) {
    if (typeof item !== 'string') continue
    const match = SHOP_KEY.exec(item)
    if (!match || !isEventId(match[1])) continue
    const decor = match[4] as DecorationId | undefined
    if (decor && !SHOP_DECOR_POOL.includes(decor)) continue
    const slotKey = `${match[1]}:${match[2]}:${match[3]}`
    if (seen.has(slotKey)) continue
    seen.add(slotKey)
    out.push(item)
  }
  return out
}

export interface ShopOffer {
  slot: ShopSlot
  key: string
  /** 도장 가격(큰 보상은 모아야 할 수) */
  price: number
  name: string
  /** 꾸미기 보상이면 그 아이템(이미 다 가져 줄 것이 없으면 null) */
  decor: DecorationId | null
  /** 이미 바꿨는지(큰 보상은 받았는지) */
  owned: boolean
  /** 지금 바꿀 수 있는지(큰 보상: 모은 도장이 닿았는지) */
  ready: boolean
  /** 바꾸려면 더 모을 도장 수 */
  need: number
}
export interface StampShop { collected: number; spent: number; balance: number; offers: ShopOffer[]; grand: ShopOffer; title: string | null; frame: boolean }

function pickDecor(list: readonly DecorationId[], unlocked: readonly DecorationId[], taken: readonly DecorationId[]): DecorationId | null {
  return list.find(id => !unlocked.includes(id) && !taken.includes(id)) ?? null
}

/**
 * 한 시즌의 교환소 상태. collected = 그 시즌에 모은 도장(seasonStamps) · log = 교환 기록 · unlocked = 지금 열린 꾸미기 전부(기록·선물·이벤트·구매).
 * 잔액 = 모은 도장 − 바꾼 칸 가격 합(음수 없음).
 */
export function stampShop(event: SeasonEvent, seasonYear: number, collected: number, log: readonly string[], unlocked: readonly DecorationId[], decorName: (id: DecorationId) => string = id => id): StampShop {
  const mine = new Map<ShopSlot, string>()
  for (const key of cleanShopLog(log)) {
    const match = SHOP_KEY.exec(key)!
    if (match[1] === event.id && Number(match[2]) === seasonYear) mine.set(match[3] as ShopSlot, key)
  }
  const decorOf = (slot: ShopSlot) => (mine.get(slot) ? (SHOP_KEY.exec(mine.get(slot)!)![4] as DecorationId | undefined) ?? null : null)
  const festival = isFestival(event)
  const prices: Partial<Record<ShopSlot, number>> = festival ? SHOP_PRICES.festival : SHOP_PRICES.season
  const names = SHOP_TITLE[event.id]
  const slots: ShopSlot[] = festival ? ['title', 'frame'] : ['title', 'frame', 'decor']
  const spent = slots.reduce((sum, slot) => sum + (mine.has(slot) ? prices[slot] ?? 0 : 0), 0)
  const balance = Math.max(0, collected - spent)
  const boughtDecor = (['decor', 'grand'] as const).map(decorOf).filter((id): id is DecorationId => Boolean(id))
  const offers = slots.map((slot): ShopOffer => {
    const price = prices[slot] ?? 0
    const owned = mine.has(slot)
    const decor = slot === 'decor' ? (owned ? decorOf(slot) : pickDecor(DECOR_PICKS[event.id], unlocked, boughtDecor)) : null
    const name = slot === 'title' ? `칭호 「${names.title}」` : slot === 'frame' ? names.frame : decor ? decorName(decor) : '꾸미기 선물'
    const usable = slot !== 'decor' || decor !== null
    return { slot, key: shopKey(event.id, seasonYear, slot, decor), price, name, decor, owned, ready: !owned && usable && balance >= price, need: owned ? 0 : Math.max(0, price - balance) }
  })
  const grandAt = prices.grand ?? 0
  const grandOwned = mine.has('grand')
  const grandDecor = grandOwned ? decorOf('grand') : pickDecor(festival ? DECOR_PICKS[event.id] : GRAND_PICKS, unlocked, boughtDecor)
  const grand: ShopOffer = {
    slot: 'grand', key: shopKey(event.id, seasonYear, 'grand', grandDecor), price: grandAt, name: names.grand, decor: grandDecor,
    owned: grandOwned, ready: !grandOwned && collected >= grandAt, need: grandOwned ? 0 : Math.max(0, grandAt - collected),
  }
  return { collected, spent, balance, offers, grand, title: grandOwned ? names.grand : mine.has('title') ? names.title : null, frame: mine.has('frame') }
}

// ── 시즌 영어 미션: 듣고 그림 고르기 ────────────────────────────────
// 그 시즌 낱말 3개를 듣고 그림을 고르는 짧은 연습. 성장·금화에 산입하지 않는다(연습만).
// 소리·그림이 검토된 낱말(PLAY_WORDS)에서만 고른다 — snow · gift 처럼 소리·그림 자산이 없는 낱말은 쓰지 않는다.
export const SEASON_WORDS: Record<SeasonEventId, readonly [string, string, string]> = {
  winter: ['star', 'cold', 'hat'],
  holiday: ['star', 'tree', 'box'],
  spring: ['tree', 'bird', 'rain'],
  summer: ['sun', 'fish', 'hot'],
  autumn: ['moon', 'tree', 'bread'],
  chuseok: ['moon', 'rice', 'family'],
  seollal: ['family', 'rice', 'happy'],
  pumpkin: ['moon', 'cat', 'hat'],
}

/** step 번째 문제의 그림 순서 — 정답 자리가 문제마다 바뀐다(무작위 아님, 같은 순서 재현) */
export function practiceChoices<T>(words: readonly T[], step: number): T[] {
  const shift = (step * 2 + 1) % words.length
  return words.map((_, index) => words[(index + shift) % words.length])
}
