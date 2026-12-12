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
// 2주부터 1·3단(기본표의 금화 2·3)은 시즌 스티커 앨범이 다 찰 때까지 시즌 스티커를 준다(아래 「시즌 스티커 앨범」).
// 받은 기록은 이벤트 보관함에 `track:<이벤트>:<시즌 시작 해>:w<주>:<단>` 으로 영구히 남는다(6단 = 보너스).
// 예전 키 `track:<이벤트>:<해>:<단>` 은 그 해 시즌의 1주 같은 단으로 옮긴다 — 1주 금화 값이 예전 값과 같아 지갑이 바뀌지 않는다.

/**
 * sticker.index = 앨범 번호(null = 이미 지나간 단의 「시즌 스티커」 자리 표시 — 받을 수 없다).
 * stamp.chant = 축제 주간(시즌 마지막 주) 4단: 도장과 함께 그 시즌 낱말 챈트가 열린다(도장 값은 그대로).
 */
export type TrackReward = { kind: 'decor'; id: DecorationId } | { kind: 'coins'; amount: number } | { kind: 'stamp'; big: boolean; chant?: true } | { kind: 'sticker'; index: number | null }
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
 * 2주부터의 기본표는 금화 2 · 3 · 보너스 5(주 최대 +10). 이 값은 「금화로 받은 단」의 값으로만 쓰인다(trackCoins) —
 * 화면에서는 앨범이 다 찰 때까지 1·3단이 시즌 스티커라 그 주 금화는 보너스 5뿐이고, 앨범을 다 채운 뒤에야 2·3으로 돌아간다.
 * 어느 단도 기본표보다 금화를 더 주지 않는다. 주마다 받는 재미는 시즌 도장 · 스티커가 맡는다.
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
 *
 * 개인 문턱(baseline): 그 주 앞 4주(그 주 제외)의 실제 평균으로 문턱을 올린다 — 횟수 단은 평균 놀이 횟수의 40·70%,
 * 날 단은 평균 논 날의 40·70·100%. 기본값(위 문턱)보다 낮아지지 않고, 상한(PERSONAL_CAP — 아이가 무리하지 않게,
 * 날은 주 6일까지라 하루는 쉰다)을 넘지 않는다. 기록이 없으면(평균 null) 기본값 그대로. 받은 키·보상은 문턱과 무관하다.
 */
export const DAY_TIERS = [2, 3, 4] as const
/** 개인 문턱을 셀 앞 주 수(그 주 제외) */
export const BASELINE_WEEKS = 4
/** 그 주 앞 주들의 실제 평균(그 주 제외). 기록이 하나도 없으면 null */
export interface WeekBaseline { plays: number | null; days: number | null }
export const PERSONAL_SHARE = { plays: [0.4, 0.7], days: [0.4, 0.7, 1], short: [0.2, 0.4, 0.6, 0.8, 1] } as const
export const PERSONAL_CAP = { plays: [6, 12], days: [4, 5, 6], short: [4, 6, 8, 10, 12] } as const

/** 기본값 base 를 평균 × 몫까지 올리되 상한 cap 을 넘지 않는다(소수 오차는 천분의 일에서 자른다) */
function lift(base: number, cap: number, average: number | null, share: number): number {
  if (average === null || !Number.isFinite(average) || average <= 0) return base
  return Math.max(base, Math.min(cap, Math.ceil(Math.round(average * share * 1000) / 1000)))
}
/** 단마다 반드시 커지게(앞 단 + 1 이상) */
function rising(values: readonly number[]): number[] {
  const out: number[] = []
  for (const value of values) out.push(Math.max(value, (out[out.length - 1] ?? 0) + 1))
  return out
}

export function tierNeeds(goal: number, seasonDays = 7, baseline: WeekBaseline | null = null): { at: number; unit: TierUnit }[] {
  const plays = trackThresholds(goal)
  if (seasonDays < DAY_TIERS[DAY_TIERS.length - 1]) {
    // 짧은 주는 평균 횟수를 그 주 시즌 날 비율만큼 줄여서 본다
    const average = baseline?.plays == null ? null : (baseline.plays * Math.max(0, seasonDays)) / 7
    return rising(plays.map((at, index) => lift(at, PERSONAL_CAP.short[index], average, PERSONAL_SHARE.short[index]))).map(at => ({ at, unit: 'plays' }))
  }
  const playAt = rising([1, Math.ceil(goal * 0.6)].map((at, index) => lift(at, PERSONAL_CAP.plays[index], baseline?.plays ?? null, PERSONAL_SHARE.plays[index])))
  const dayAt = rising(DAY_TIERS.map((at, index) => lift(at, PERSONAL_CAP.days[index], baseline?.days ?? null, PERSONAL_SHARE.days[index])))
  return [...playAt.map(at => ({ at, unit: 'plays' as const })), ...dayAt.map(at => ({ at, unit: 'days' as const }))]
}

/** 개인 문턱이 기본값보다 하나라도 올랐는지(화면 안내용) */
export function isPersonalTrack(goal: number, seasonDays: number, baseline: WeekBaseline | null): boolean {
  const base = tierNeeds(goal, seasonDays)
  return tierNeeds(goal, seasonDays, baseline).some((need, index) => need.at !== base[index].at)
}

export interface WeekTrackOptions {
  /** 그 주 앞 4주의 실제 평균(개인 문턱) */
  baseline?: WeekBaseline | null
  /** 축제 주간(시즌 마지막 주) — 4단 도장과 함께 시즌 낱말 챈트가 열린다 */
  finale?: boolean
}

/** 한 주의 단 묶음. seasonDays = 그 주 안의 시즌 날 수(기본 7). 보상은 문턱(seasonDays·baseline)과 무관하다 */
export function weekTrack(event: SeasonEvent, week: number, seasonDays = 7, options: WeekTrackOptions = {}): TrackTier[] {
  const needs = tierNeeds(event.goal, seasonDays, options.baseline ?? null)
  const coins = week === 1 ? FIRST_WEEK_COINS : LATER_WEEK_COINS
  const rewards: TrackReward[] = [
    { kind: 'coins', amount: coins[0] },
    { kind: 'stamp', big: false },
    { kind: 'coins', amount: coins[1] },
    options.finale ? { kind: 'stamp', big: false, chant: true } : { kind: 'stamp', big: false },
    week === 1 ? { kind: 'decor', id: event.item } : { kind: 'stamp', big: true },
  ]
  return rewards.map((reward, index) => ({ tier: index + 1, ...needs[index], reward }))
}
/** 축제 주간 챈트가 붙는 단 */
export const CHANT_TIER = 4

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
  if (reward.kind === 'stamp') return `${STAMP_NAME[event.id]} ${reward.big ? '큰 도장' : '도장'}${reward.chant ? ' + 시즌 챈트' : ''}`
  if (reward.kind === 'sticker') {
    const sticker = reward.index === null ? null : SEASON_STICKERS[event.id][reward.index]
    return sticker ? `${sticker.ko} 스티커` : '시즌 스티커'
  }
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

// ── 지난 시즌 접기(요약 누계) ───────────────────────────────────────
// 보상 길·스티커·교환 기록은 시즌마다 쌓여 허브 동기화 상한(HUB_STATE_MAX_CHARS)으로 자란다. 지금 열린 시즌이 아닌 기록은
// 시즌마다 요약 키 하나로 접는다. 요약은 「받은 칸 집합」을 비트로 그대로 담아(손실 없음) 합집합으로 센다 —
// 두 기기에서 따로 접거나, 접은 요약과 원래 키가 동기화로 함께 남아도 금화·도장·스티커 누계가 줄거나 두 번 세지지 않는다.
//   보상 길 `track-sum:<이벤트>:<해>:<주마다 2자리 16진(단 1~6 비트)>` · 스티커 `sticker-sum:<이벤트>:<해>:<앨범 번호 비트 3자리>`
//   · 교환 `shop-sum:<이벤트>:<해>:<칸 비트 1자리(칭호 1 · 액자 2 · 꾸미기 4 · 큰 선물 8)>`

type Cells = number[]
const orCells = (a: Cells, b: Cells): Cells => Array.from({ length: Math.max(a.length, b.length) }, (_, index) => (a[index] ?? 0) | (b[index] ?? 0))
const seasonOf = (eventId: string, year: string | number) => `${eventId}:${year}`

const TRACK_SUM = /^track-sum:([a-z]+):(\d{4}):((?:[0-3][0-9a-f]){1,20})$/
export function trackSumKey(eventId: SeasonEventId, seasonYear: number, cells: readonly number[]): string {
  let last = cells.length
  while (last > 1 && !cells[last - 1]) last--
  return `track-sum:${eventId}:${seasonYear}:${Array.from({ length: Math.max(1, last) }, (_, index) => ((cells[index] ?? 0) & 0x3f).toString(16).padStart(2, '0')).join('')}`
}
function parseTrackSum(item: unknown): { eventId: SeasonEventId; year: number; cells: Cells } | null {
  if (typeof item !== 'string') return null
  const match = TRACK_SUM.exec(item)
  if (!match || !isEventId(match[1])) return null
  const cells = match[3].match(/../g)!.map(pair => parseInt(pair, 16))
  return { eventId: match[1], year: Number(match[2]), cells }
}

/** 저장된 보관함 값에서 보상 길 기록만 골라 지금 키로 옮긴다(중복 제거). 지난 시즌 요약 키는 시즌마다 하나로 합쳐 남긴다 */
export function cleanTrackClaims(saved: unknown): string[] {
  if (!Array.isArray(saved)) return []
  const out: string[] = []
  const sums = new Map<string, { at: number; eventId: SeasonEventId; year: number; cells: Cells }>()
  for (const item of saved) {
    const key = migrateTrackKey(item)
    if (key) { if (!out.includes(key)) out.push(key); continue }
    const sum = parseTrackSum(item)
    if (!sum) continue
    const season = seasonOf(sum.eventId, sum.year)
    const before = sums.get(season)
    if (before) before.cells = orCells(before.cells, sum.cells)
    else { sums.set(season, { at: out.length, ...sum }); out.push('') }
  }
  for (const sum of sums.values()) out[sum.at] = trackSumKey(sum.eventId, sum.year, sum.cells)
  return out
}

/** 받은 단 전부(요약을 풀어 지금 키로) — 같은 단은 한 번만 */
export function expandTrackClaims(claims: readonly string[]): Set<string> {
  const out = new Set<string>()
  for (const key of cleanTrackClaims(claims)) {
    const sum = parseTrackSum(key)
    if (!sum) { out.add(key); continue }
    sum.cells.forEach((bits, index) => {
      for (let tier = 1; tier <= BONUS_TIER; tier++) if (bits & (1 << (tier - 1))) out.add(trackKey(sum.eventId, sum.year, index + 1, tier))
    })
  }
  return out
}

/** 보상 길에서 받은 금화 합(요약 포함, 같은 단은 한 번) — 보상만 보고 문턱은 보지 않는다(개인 문턱이 바뀌어도 그대로) */
export function trackCoins(claims: readonly string[]): number {
  let total = 0
  for (const key of expandTrackClaims(claims)) {
    const [, id, , week, tier] = TRACK_KEY.exec(key)!
    const event = SEASON_EVENTS.find(entry => entry.id === id)!
    const reward = Number(tier) === BONUS_TIER ? bonusReward(Number(week)) : weekTrack(event, Number(week))[Number(tier) - 1].reward
    if (reward.kind === 'coins') total += reward.amount
  }
  return total
}

/** 한 주의 보상 길 상태. counts = 그 주 실제 놀이 횟수와 논 날 수 · seasonDays = 그 주 안의 시즌 날 수 */
export function trackState(event: SeasonEvent, week: number, counts: WeekCounts, claims: readonly string[], ownedItems: readonly DecorationId[], seasonYear: number, seasonDays = 7, options: WeekTrackOptions = {}): TrackTierState[] {
  const owned = expandTrackClaims(claims)
  return weekTrack(event, week, seasonDays, options).map(tier => {
    const key = trackKey(event.id, seasonYear, week, tier.tier)
    // 시즌 아이템을 예전 「받기」로 이미 받았으면 받은 것으로 본다(하위 호환)
    const legacy = tier.reward.kind === 'decor' && ownedItems.includes(tier.reward.id)
    return { ...tier, key, reached: tierReached(tier, counts), claimed: owned.has(key) || legacy }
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
  return { key, reward: bonusReward(week), reached, claimed: expandTrackClaims(claims).has(key) }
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

/**
 * 개인 문턱의 기준: 그 주(start) 앞 BASELINE_WEEKS 주의 실제 기록 평균(그 주 제외).
 * 놀이 횟수는 기록이 있는 주만(growth.weeks 의 0 인 주도 실제 기록이다), 논 날은 논 날 수를 아는 주만 센다 —
 * growth.weeks 는 논 날이 없어 「놀았지만 날 수 모름」인 주는 빼고, 안 논 주(0번)는 0일로 센다. 아무것도 모르면 null.
 */
export function weekBaseline(growth: PlayGrowth, log: WeekLog, start: number, now: Date): WeekBaseline {
  const plays: number[] = []
  const days: number[] = []
  for (let back = 1; back <= BASELINE_WEEKS; back++) {
    const record = weekRecord(growth, log, start - 7 * back, now)
    if (!record) continue
    plays.push(record.plays)
    if (record.days > 0 || record.plays === 0) days.push(record.days)
  }
  const mean = (values: number[]) => (values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null)
  return { plays: mean(plays), days: mean(days) }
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
  /** 개인 문턱이 기본값보다 올랐는지(그 주 앞 4주 실제 평균 기준) */
  personal: boolean
  /** 축제 주간(시즌 마지막 주) */
  finale: boolean
  tiers: TrackTierState[]
  bonus: BonusTierState
  /** 그 주 미션 3개(기록이 없으면 빈 목록) */
  missions: EventMission[]
  /** 닿았지만 아직 안 받은 단 수(보너스 포함) */
  waiting: number
}

/** 시즌 낱말 결산의 낱말 하나: 기억했는지(실제 기록) · 그 낱말 스티커(받았거나 받을 번호, 없으면 null) */
export interface SeasonWordSticker { word: string; learned: boolean; claimed: boolean; index: number | null; key: string | null }
/** 시즌 낱말 결산: 이번 시즌 낱말 풀 중 기억한 낱말(learnedWords ∩ 풀). 낱말 기록이 없으면 SeasonView.words = null */
export interface SeasonWordHarvest { words: SeasonWordSticker[]; learned: number; total: number }
/** 축제 주간 챈트: 시즌 마지막 주 4단을 받으면 그 시즌 낱말 챈트가 열린다 */
export interface SeasonChant { week: number; key: string; unlocked: boolean; groups: string[][] }

/** stamps = 보상 길 도장 + 공연 등급 도장(그 시즌에 모은 수) · stage = 시즌 공연 등급(새로 기억한 낱말로 연다) */
export interface SeasonView { calendar: SeasonCalendar; weeks: SeasonWeekView[]; stamps: number; album: StickerAlbum; words: SeasonWordHarvest | null; chant: SeasonChant; stage: SeasonStage }

/** seasonView 의 덧붙임 기록: starts = 시즌 시작 스냅샷(주 기록 저장소) · stageLog = 공연 등급 받은 기록 */
export interface SeasonViewExtra { starts?: SeasonStarts; stageLog?: readonly string[] }

/**
 * 지금 열린 시즌의 주별 보상 길 — 이번 주까지는 열리고, 다음 주는 미리보기로 하나만.
 * stickerLog = 시즌 스티커 기록(everyen-play-season-stickers) — 2주부터 1·3단을 스티커로 바꿔 보인다(applyStickers).
 * 단 문턱은 주마다 그 주 앞 4주 실제 평균으로 올린다(weekBaseline · 다음 주 미리 보기는 이번 주 기준).
 */
export function seasonView(event: SeasonEvent, growth: PlayGrowth, claims: readonly string[], ownedItems: readonly DecorationId[], log: WeekLog, now: Date, stickerLog: readonly string[] = [], extra: SeasonViewExtra = {}): SeasonView | null {
  const calendar = seasonCalendar(event, now)
  if (!calendar) return null
  const shown = Math.min(calendar.weeks, calendar.week + 1)
  const currentBaseline = weekBaseline(growth, log, calendar.weekStarts[calendar.week - 1], now)
  const weeks = calendar.weekStarts.slice(0, shown).map((start, index): SeasonWeekView => {
    const week = index + 1
    const open = week <= calendar.week
    const record = open ? weekRecord(growth, log, start, now) : null
    const days = record ? Math.max(record.days, record.plays > 0 ? 1 : 0) : null
    const seasonDays = seasonDaysInWeek(calendar, start)
    const baseline = open ? weekBaseline(growth, log, start, now) : currentBaseline
    const finale = week === calendar.weeks
    const tiers = trackState(event, week, { plays: record?.plays ?? 0, days: days ?? 0 }, claims, ownedItems, calendar.year, seasonDays, { baseline, finale })
    const missions = record ? missionsFor(event, record) : []
    const bonus = bonusTier(event, week, missions.length > 0 && missions.every(mission => mission.complete), claims, calendar.year)
    const personal = isPersonalTrack(event.goal, seasonDays, baseline)
    return { week, start, current: week === calendar.week, open, plays: record?.plays ?? null, days, seasonDays, personal, finale, tiers, bonus, missions, waiting: 0 }
  })
  const pool = seasonWordPool(event.id, calendar.weeks)
  const source = seasonWordSource(growth)
  const learned = source ? pool.filter(word => source.has(word)) : []
  const album = stickerAlbum(event, calendar.year, calendar.weeks, stickerLog, source ? pool.length : 0)
  const assigned = assignStickers(event, calendar.year, weeks, album, stickerLog, learned)
  const withStickers = assigned.weeks.map(week => ({
    ...week,
    waiting: week.tiers.filter(tier => tier.reached && !tier.claimed).length + (week.bonus.reached && !week.bonus.claimed ? 1 : 0),
  }))
  const words: SeasonWordHarvest | null = source
    ? { words: pool.map(word => ({ word, learned: source.has(word), ...(assigned.words.get(word) ?? { claimed: false, index: null, key: null }) })), learned: learned.length, total: pool.length }
    : null
  const chantKey = trackKey(event.id, calendar.year, calendar.weeks, CHANT_TIER)
  const chant: SeasonChant = { week: calendar.weeks, key: chantKey, unlocked: expandTrackClaims(claims).has(chantKey), groups: chunkWords(pool) }
  const stageLog = extra.stageLog ?? []
  const stage = seasonStage(event, calendar, growth, extra.starts ?? {}, stageLog)
  return { calendar, weeks: withStickers, stamps: seasonStamps(event, calendar.year, claims) + stageStamps(event, calendar.year, stageLog), album, words, chant, stage }
}

/**
 * 지금 「받기」를 누를 수 있는 보상 수 — 열린 주의 닿고 안 받은 단(보너스 포함) + 닿고 안 받은 공연 등급 + 기억했고 번호가 정해진 시즌 낱말 스티커.
 * 화면의 「받기」 단추 수와 같다(도장 교환소·시즌 끝 큰 선물은 넣지 않는다 — 교환은 받을 보상이 아니라 고르는 일이다).
 * 허브 탭 알림 점(「받을 보상 N」)이 이 수를 쓴다. 0 이면 알림 없음.
 */
export function seasonRewardsWaiting(view: Pick<SeasonView, 'weeks' | 'stage' | 'words'>): number {
  const track = view.weeks.filter(week => week.open).reduce((sum, week) => sum + week.waiting, 0)
  const stage = view.stage.tiers.filter(tier => tier.reached && !tier.claimed).length
  const words = view.words ? view.words.words.filter(entry => entry.learned && !entry.claimed && entry.index !== null && entry.key !== null).length : 0
  return track + stage + words
}

/**
 * 지금 열린 모든 이벤트의 받을 보상 수 합 — seasonView 와 같은 입력(보상 길 기록 · 이벤트 보관함 · 주 기록 · 스티커 기록 · 스냅샷/공연 기록).
 * 시즌이 없거나 받을 것이 없으면 0.
 */
export function pendingSeasonRewards(growth: PlayGrowth, claims: readonly string[], ownedItems: readonly DecorationId[], log: WeekLog, now: Date, stickerLog: readonly string[] = [], extra: SeasonViewExtra = {}): number {
  return activeEvents(growth, ownedItems, now).reduce((sum, { event }) => {
    const view = seasonView(event, growth, claims, ownedItems, log, now, stickerLog, extra)
    return sum + (view ? seasonRewardsWaiting(view) : 0)
  }, 0)
}

const chunkWords = (words: readonly string[]) => Array.from({ length: Math.ceil(words.length / SEASON_WORDS_PER_WEEK) }, (_, index) => words.slice(index * SEASON_WORDS_PER_WEEK, (index + 1) * SEASON_WORDS_PER_WEEK))

// ── 시즌 스티커 앨범 ────────────────────────────────────────────────
// 2주부터 보상 길 1·3단(기본표 금화 2·3)은 그 시즌 스티커를 준다. 새 원화 없이 아이콘 스티커(SVG)로 그리고, 누르면 영어 이름을 들려준다.
// 아직 없는 스티커를 정해진 순서로 준다(뽑기·확률·구매 없음). 받을 수 있는 단(닿고 안 받은 단 → 이번 주 → 다음 주 미리 보기) 순서로
// 다음 스티커를 미리 보여 주고, 받으면 보이던 그 스티커가 앨범에 붙는다. 지나간 주에 못 닿은 단은 스티커를 잡아 두지 않는다.
// 앨범을 다 채운 뒤의 1·3단은 기본표 금화(2·3)로 돌아간다 — 어느 단도 예전보다 금화를 더 주지 않는다.
// 이미 금화로 받은 단(track 키)은 그대로 금화로 남는다(하위 호환 · 지갑이 바뀌지 않는다).
// 앨범 크기 = 스티커 수와 그 시즌 스티커 단 수(2주부터 주마다 2단) 중 작은 값 — 짧은 축제도 다 채울 수 있다.
// 기록은 `everyen-play-season-stickers:<아이>` 에 `sticker:<이벤트>:<시즌 해>:w<주>:<단>:<앨범 번호>` 문자열 목록으로 남는다.

export type StickerIcon =
  | 'snowflake' | 'cloud-snow' | 'tree-pine' | 'mountain-snow' | 'star' | 'moon-star' | 'bell' | 'cookie' | 'coffee' | 'house' | 'wind' | 'sparkles'
  | 'flower' | 'flower-2' | 'sprout' | 'leaf' | 'bird' | 'rabbit' | 'cloud-rain' | 'umbrella' | 'rainbow' | 'sun' | 'cherry' | 'egg'
  | 'waves' | 'shell' | 'fish' | 'sailboat' | 'ice-cream-cone' | 'tree-palm' | 'turtle' | 'anchor' | 'glasses' | 'tent' | 'shrimp' | 'popsicle'
  | 'apple' | 'squirrel' | 'nut' | 'wheat' | 'grape' | 'feather' | 'carrot' | 'tree-deciduous' | 'book-open' | 'pencil' | 'backpack'
  | 'moon' | 'sunrise' | 'drum' | 'scroll' | 'gift' | 'candy-cane' | 'cat' | 'ghost' | 'candy'
export interface SeasonSticker { en: string; ko: string; icon: StickerIcon }

/** 시즌마다 스티커(앨범 순서). 계절 12장 · 축제 4장. 영어 이름은 아이가 들을 낱말이라 짧은 명사로 쓴다 */
export const SEASON_STICKERS: Record<SeasonEventId, readonly SeasonSticker[]> = {
  winter: [
    { en: 'snowflake', ko: '눈송이', icon: 'snowflake' }, { en: 'snow cloud', ko: '눈구름', icon: 'cloud-snow' }, { en: 'pine tree', ko: '소나무', icon: 'tree-pine' },
    { en: 'snowy mountain', ko: '눈 덮인 산', icon: 'mountain-snow' }, { en: 'star', ko: '별', icon: 'star' }, { en: 'moon', ko: '달', icon: 'moon-star' },
    { en: 'bell', ko: '종', icon: 'bell' }, { en: 'cookie', ko: '쿠키', icon: 'cookie' }, { en: 'cocoa', ko: '코코아', icon: 'coffee' },
    { en: 'house', ko: '집', icon: 'house' }, { en: 'wind', ko: '바람', icon: 'wind' }, { en: 'sparkle', ko: '반짝이', icon: 'sparkles' },
  ],
  spring: [
    { en: 'flower', ko: '꽃', icon: 'flower' }, { en: 'blossom', ko: '꽃송이', icon: 'flower-2' }, { en: 'sprout', ko: '새싹', icon: 'sprout' },
    { en: 'leaf', ko: '잎', icon: 'leaf' }, { en: 'bird', ko: '새', icon: 'bird' }, { en: 'rabbit', ko: '토끼', icon: 'rabbit' },
    { en: 'rain', ko: '비', icon: 'cloud-rain' }, { en: 'umbrella', ko: '우산', icon: 'umbrella' }, { en: 'rainbow', ko: '무지개', icon: 'rainbow' },
    { en: 'sun', ko: '해', icon: 'sun' }, { en: 'cherry', ko: '체리', icon: 'cherry' }, { en: 'egg', ko: '달걀', icon: 'egg' },
  ],
  summer: [
    { en: 'wave', ko: '파도', icon: 'waves' }, { en: 'shell', ko: '조개', icon: 'shell' }, { en: 'fish', ko: '물고기', icon: 'fish' },
    { en: 'sailboat', ko: '돛단배', icon: 'sailboat' }, { en: 'ice cream', ko: '아이스크림', icon: 'ice-cream-cone' }, { en: 'palm tree', ko: '야자나무', icon: 'tree-palm' },
    { en: 'turtle', ko: '거북', icon: 'turtle' }, { en: 'anchor', ko: '닻', icon: 'anchor' }, { en: 'sunglasses', ko: '선글라스', icon: 'glasses' },
    { en: 'tent', ko: '텐트', icon: 'tent' }, { en: 'shrimp', ko: '새우', icon: 'shrimp' }, { en: 'popsicle', ko: '막대 아이스크림', icon: 'popsicle' },
  ],
  autumn: [
    { en: 'leaf', ko: '낙엽', icon: 'leaf' }, { en: 'apple', ko: '사과', icon: 'apple' }, { en: 'squirrel', ko: '다람쥐', icon: 'squirrel' },
    { en: 'nut', ko: '열매', icon: 'nut' }, { en: 'wheat', ko: '밀', icon: 'wheat' }, { en: 'grapes', ko: '포도', icon: 'grape' },
    { en: 'feather', ko: '깃털', icon: 'feather' }, { en: 'carrot', ko: '당근', icon: 'carrot' }, { en: 'tree', ko: '나무', icon: 'tree-deciduous' },
    { en: 'book', ko: '책', icon: 'book-open' }, { en: 'pencil', ko: '연필', icon: 'pencil' }, { en: 'backpack', ko: '책가방', icon: 'backpack' },
  ],
  chuseok: [
    { en: 'full moon', ko: '보름달', icon: 'moon' }, { en: 'rabbit', ko: '토끼', icon: 'rabbit' }, { en: 'rice', ko: '벼', icon: 'wheat' }, { en: 'apple', ko: '사과', icon: 'apple' },
  ],
  seollal: [
    { en: 'sunrise', ko: '해돋이', icon: 'sunrise' }, { en: 'drum', ko: '북', icon: 'drum' }, { en: 'scroll', ko: '두루마리', icon: 'scroll' }, { en: 'gift', ko: '선물', icon: 'gift' },
  ],
  holiday: [
    { en: 'star', ko: '별', icon: 'star' }, { en: 'gift', ko: '선물', icon: 'gift' }, { en: 'bell', ko: '종', icon: 'bell' }, { en: 'candy cane', ko: '지팡이 사탕', icon: 'candy-cane' },
  ],
  pumpkin: [
    { en: 'cat', ko: '고양이', icon: 'cat' }, { en: 'ghost', ko: '꼬마 유령', icon: 'ghost' }, { en: 'candy', ko: '사탕', icon: 'candy' }, { en: 'moon', ko: '달', icon: 'moon' },
  ],
}

/** 스티커를 주는 단(2주부터) */
export const STICKER_TIERS = [1, 3] as const
export function isStickerSlot(week: number, tier: number): boolean {
  return week >= 2 && (STICKER_TIERS as readonly number[]).includes(tier)
}

export function stickerKey(eventId: SeasonEventId, seasonYear: number, week: number, tier: number, index: number): string {
  return `sticker:${eventId}:${seasonYear}:w${week}:${tier}:${index}`
}
/** 시즌 낱말 스티커: 그 시즌 낱말을 기억하면(실제 기록) 낱말마다 한 장 */
export function wordStickerKey(eventId: SeasonEventId, seasonYear: number, word: string, index: number): string {
  return `sticker:${eventId}:${seasonYear}:word-${word}:${index}`
}
const STICKER_KEY = /^sticker:([a-z]+):(\d{4}):(?:w(\d{1,2}):(\d)|word-([a-z]+)):(\d{1,2})$/
/** slot = 단 칸(`w<주>:<단>`) 또는 낱말 칸(`word-<낱말>`) · word = 낱말 칸이면 그 낱말 */
interface StickerClaim { eventId: SeasonEventId; year: number; slot: string; week: number; tier: number; word: string | null; index: number }
function parseSticker(item: unknown): StickerClaim | null {
  if (typeof item !== 'string') return null
  const match = STICKER_KEY.exec(item)
  if (!match || !isEventId(match[1])) return null
  const index = Number(match[6])
  if (index >= SEASON_STICKERS[match[1]].length) return null
  const base = { eventId: match[1], year: Number(match[2]), index }
  if (match[5] !== undefined) {
    return SEASON_WORD_POOL[match[1]].includes(match[5]) ? { ...base, slot: `word-${match[5]}`, week: 0, tier: 0, word: match[5] } : null
  }
  const [week, tier] = [Number(match[3]), Number(match[4])]
  if (week > MAX_SEASON_WEEKS || !isStickerSlot(week, tier)) return null
  return { ...base, slot: `w${week}:${tier}`, week, tier, word: null }
}

const STICKER_SUM = /^sticker-sum:([a-z]+):(\d{4}):([0-9a-f]{3})$/
export function stickerSumKey(eventId: SeasonEventId, seasonYear: number, bits: number): string {
  return `sticker-sum:${eventId}:${seasonYear}:${(bits & ((1 << SEASON_STICKERS[eventId].length) - 1)).toString(16).padStart(3, '0')}`
}
function parseStickerSum(item: unknown): { eventId: SeasonEventId; year: number; bits: number } | null {
  if (typeof item !== 'string') return null
  const match = STICKER_SUM.exec(item)
  if (!match || !isEventId(match[1])) return null
  return { eventId: match[1], year: Number(match[2]), bits: parseInt(match[3], 16) & ((1 << SEASON_STICKERS[match[1]].length) - 1) }
}
const bitIndices = (bits: number) => Array.from({ length: 16 }, (_, index) => index).filter(index => bits & (1 << index))

/** 저장값 정리: 바른 스티커 기록만 — 한 시즌에서 한 칸에 하나, 한 스티커는 한 번(먼저 것). 지난 시즌 요약은 시즌마다 하나로 합쳐 남긴다 */
export function cleanStickerLog(saved: unknown): string[] {
  if (!Array.isArray(saved)) return []
  const out: string[] = []
  const slots = new Set<string>()
  const stickers = new Set<string>()
  const sums = new Map<string, { at: number; eventId: SeasonEventId; year: number; bits: number }>()
  for (const item of saved) {
    const sum = parseStickerSum(item)
    if (sum) {
      const before = sums.get(seasonOf(sum.eventId, sum.year))
      if (before) before.bits |= sum.bits
      else { sums.set(seasonOf(sum.eventId, sum.year), { at: out.length, ...sum }); out.push('') }
      continue
    }
    const claim = parseSticker(item)
    if (!claim) continue
    const season = seasonOf(claim.eventId, claim.year)
    const slot = `${season}:${claim.slot}`
    const sticker = `${season}:${claim.index}`
    if (slots.has(slot) || stickers.has(sticker)) continue
    slots.add(slot)
    stickers.add(sticker)
    out.push(item as string)
  }
  for (const sum of sums.values()) out[sum.at] = stickerSumKey(sum.eventId, sum.year, sum.bits)
  return out
}

/** 그 시즌에 붙인 스티커 번호(요약 포함 · 작은 순) */
function seasonStickerIndices(log: readonly string[], eventId: SeasonEventId, seasonYear: number): number[] {
  const out = new Set<number>()
  for (const item of cleanStickerLog(log)) {
    const sum = parseStickerSum(item)
    if (sum) { if (sum.eventId === eventId && sum.year === seasonYear) bitIndices(sum.bits).forEach(index => out.add(index)); continue }
    const claim = parseSticker(item)
    if (claim && claim.eventId === eventId && claim.year === seasonYear) out.add(claim.index)
  }
  return [...out].sort((a, b) => a - b)
}

/** 지금까지 모은 시즌 스티커 누계(모든 시즌 · 요약 포함) — 접어도 줄지 않는다 */
export function stickerTotal(log: readonly string[]): number {
  const seen = new Set<string>()
  for (const item of cleanStickerLog(log)) {
    const sum = parseStickerSum(item)
    if (sum) { bitIndices(sum.bits).forEach(index => seen.add(`${seasonOf(sum.eventId, sum.year)}:${index}`)); continue }
    const claim = parseSticker(item)
    if (claim) seen.add(`${seasonOf(claim.eventId, claim.year)}:${claim.index}`)
  }
  return seen.size
}

export interface StickerAlbum {
  /** 이번 시즌 앨범 칸 수 */
  size: number
  /** 앨범 칸의 스티커(앨범 순서) */
  stickers: readonly SeasonSticker[]
  /** 붙인 스티커 번호(작은 순) */
  collected: number[]
  complete: boolean
}

/** 그 시즌(이벤트 · 시즌 해)의 스티커 앨범. weeks = 그 시즌 전체 주 수 · wordSlots = 시즌 낱말 스티커 칸 수(낱말 기록이 있을 때 시즌 낱말 수) */
export function stickerAlbum(event: SeasonEvent, seasonYear: number, weeks: number, log: readonly string[], wordSlots = 0): StickerAlbum {
  const all = SEASON_STICKERS[event.id]
  const collected = seasonStickerIndices(log, event.id, seasonYear)
  const slots = Math.max(0, weeks - 1) * STICKER_TIERS.length + Math.max(0, wordSlots)
  // 다른 기기에서 붙인 번호가 칸 밖이어도 보이게 넓힌다
  const size = Math.min(all.length, Math.max(Math.min(all.length, slots), (collected[collected.length - 1] ?? -1) + 1))
  return { size, stickers: all.slice(0, size), collected, complete: size > 0 && collected.filter(index => index < size).length >= size }
}

/**
 * 주별 보상 길의 1·3단(2주부터)을 스티커로 바꿔 보인다. 붙인 단은 그 스티커(받음), 이미 금화로 받은 단은 금화 그대로.
 * 남은 단은 받을 수 있는 순서(닿고 안 받은 단 → 이번 주 → 다음 주 미리 보기)로 아직 없는 스티커를 하나씩 미리 보인다.
 * 남은 스티커가 없으면(앨범 다 참) 기본표 금화. 지나간 주의 못 닿은 단은 「시즌 스티커」 자리 표시만(받을 수 없다).
 */
export function applyStickers(event: SeasonEvent, seasonYear: number, weeks: readonly SeasonWeekView[], album: StickerAlbum, log: readonly string[]): SeasonWeekView[] {
  return assignStickers(event, seasonYear, weeks, album, log, []).weeks
}

/**
 * applyStickers + 시즌 낱말 스티커. learnedWords = 기억한 시즌 낱말(풀 순서). 낱말 스티커는 「닿고 안 받은 단」 다음,
 * 이번 주 단보다 먼저 아직 없는 스티커를 정해진 순서로 잡는다(뽑기 없음). 이미 붙인 낱말은 그 스티커(받음).
 */
function assignStickers(event: SeasonEvent, seasonYear: number, weeks: readonly SeasonWeekView[], album: StickerAlbum, log: readonly string[], learnedWords: readonly string[]): { weeks: SeasonWeekView[]; words: Map<string, Pick<SeasonWordSticker, 'claimed' | 'index' | 'key'>> } {
  const placed = new Map<string, StickerClaim>()
  for (const claim of cleanStickerLog(log).map(parseSticker)) {
    if (claim && claim.eventId === event.id && claim.year === seasonYear) placed.set(claim.slot, claim)
  }
  const left = Array.from({ length: album.size }, (_, index) => index).filter(index => !album.collected.includes(index))
  const out = weeks.map(week => ({ ...week, tiers: week.tiers.map(tier => ({ ...tier })) }))
  const words = new Map<string, Pick<SeasonWordSticker, 'claimed' | 'index' | 'key'>>()
  type Slot = { order: number; week: number; tier: number; give: (index: number) => void }
  const waiting: Slot[] = []
  for (const week of out) {
    for (const tier of week.tiers) {
      if (!isStickerSlot(week.week, tier.tier)) continue
      const claim = placed.get(`w${week.week}:${tier.tier}`)
      if (claim) {
        tier.reward = { kind: 'sticker', index: claim.index }
        tier.claimed = true
        tier.key = stickerKey(event.id, seasonYear, week.week, tier.tier, claim.index)
        continue
      }
      if (tier.claimed) continue
      // 0 = 닿고 안 받은 단 · 0.5 = 기억한 시즌 낱말 · 1 = 이번 주 · 2 = 다음 주 미리 보기 · -1 = 지나간 주에 못 닿은 단
      const order = week.open && tier.reached ? 0 : week.current ? 1 : !week.open ? 2 : -1
      if (order < 0) {
        if (left.length > 0) tier.reward = { kind: 'sticker', index: null }
        continue
      }
      waiting.push({ order, week: week.week, tier: tier.tier, give: index => { tier.reward = { kind: 'sticker', index }; tier.key = stickerKey(event.id, seasonYear, week.week, tier.tier, index) } })
    }
  }
  for (const word of new Set([...placed.values()].filter(claim => claim.word !== null).map(claim => claim.word!))) {
    const claim = placed.get(`word-${word}`)!
    words.set(word, { claimed: true, index: claim.index, key: wordStickerKey(event.id, seasonYear, word, claim.index) })
  }
  learnedWords.forEach((word, position) => {
    if (words.has(word)) return
    words.set(word, { claimed: false, index: null, key: null })
    waiting.push({ order: 0.5, week: 0, tier: position, give: index => words.set(word, { claimed: false, index, key: wordStickerKey(event.id, seasonYear, word, index) }) })
  })
  waiting.sort((a, b) => a.order - b.order || a.week - b.week || a.tier - b.tier)
  waiting.forEach((slot, position) => {
    const index = left[position]
    if (index !== undefined) slot.give(index)
  })
  return { weeks: out, words }
}

/** 그 시즌(이벤트 · 시즌 시작 해)에 받은 도장 수 — 큰 도장은 3개로 센다(요약 포함, 같은 단은 한 번) */
export function seasonStamps(event: SeasonEvent, seasonYear: number, claims: readonly string[]): number {
  const prefix = `track:${event.id}:${seasonYear}:`
  let total = 0
  for (const key of expandTrackClaims(claims)) {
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
/** 계절 이벤트 큰 보상: 전설(4등급) 보석 보관함부터 */
const GRAND_PICKS: readonly DecorationId[] = ['treasure', 'crown', 'wizard-hat', 'moon-bell']
export const SHOP_DECOR_POOL: readonly DecorationId[] = [...new Set([...Object.values(DECOR_PICKS).flat(), ...GRAND_PICKS])]

export function shopKey(eventId: SeasonEventId, seasonYear: number, slot: ShopSlot, decor?: DecorationId | null): string {
  return `shop:${eventId}:${seasonYear}:${slot}${decor ? `:${decor}` : ''}`
}
const SHOP_KEY = /^shop:([a-z]+):(\d{4}):(title|frame|decor|grand)(?::([a-z-]+))?$/

const SHOP_SLOTS: readonly ShopSlot[] = ['title', 'frame', 'decor', 'grand']
const SHOP_SUM = /^shop-sum:([a-z]+):(\d{4}):([0-9a-f])$/
export function shopSumKey(eventId: SeasonEventId, seasonYear: number, bits: number): string { return `shop-sum:${eventId}:${seasonYear}:${(bits & 0xf).toString(16)}` }
function parseShopSum(item: unknown): { eventId: SeasonEventId; year: number; bits: number } | null {
  if (typeof item !== 'string') return null
  const match = SHOP_SUM.exec(item)
  return match && isEventId(match[1]) ? { eventId: match[1], year: Number(match[2]), bits: parseInt(match[3], 16) } : null
}

/** 저장값 정리: 바른 교환 기록만, 한 시즌 한 칸에 하나(먼저 것). 지난 시즌 요약은 시즌마다 하나로 합쳐 남긴다 */
export function cleanShopLog(saved: unknown): string[] {
  if (!Array.isArray(saved)) return []
  const out: string[] = []
  const seen = new Set<string>()
  const sums = new Map<string, { at: number; eventId: SeasonEventId; year: number; bits: number }>()
  for (const item of saved) {
    if (typeof item !== 'string') continue
    const sum = parseShopSum(item)
    if (sum) {
      const before = sums.get(seasonOf(sum.eventId, sum.year))
      if (before) before.bits |= sum.bits
      else { sums.set(seasonOf(sum.eventId, sum.year), { at: out.length, ...sum }); out.push('') }
      continue
    }
    const match = SHOP_KEY.exec(item)
    if (!match || !isEventId(match[1])) continue
    const decor = match[4] as DecorationId | undefined
    if (decor && !SHOP_DECOR_POOL.includes(decor)) continue
    const slotKey = `${match[1]}:${match[2]}:${match[3]}`
    if (seen.has(slotKey)) continue
    seen.add(slotKey)
    out.push(item)
  }
  for (const sum of sums.values()) out[sum.at] = shopSumKey(sum.eventId, sum.year, sum.bits)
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
  const summed: ShopSlot[] = []
  for (const key of cleanShopLog(log)) {
    const sum = parseShopSum(key)
    if (sum) { if (sum.eventId === event.id && sum.year === seasonYear) SHOP_SLOTS.forEach((slot, bit) => { if (sum.bits & (1 << bit)) summed.push(slot) }); continue }
    const match = SHOP_KEY.exec(key)
    if (match && match[1] === event.id && Number(match[2]) === seasonYear) mine.set(match[3] as ShopSlot, key)
  }
  // 이 시즌이 (다른 기기 시계로) 이미 접혔으면 요약의 칸도 바꾼 것으로 본다(꾸미기 id 는 이벤트 보관함에 있다)
  for (const slot of summed) if (!mine.has(slot)) mine.set(slot, shopKey(event.id, seasonYear, slot))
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

// ── 시즌 영어 미션: 이번 주 시즌 낱말 ──────────────────────────────
// 시즌 낱말 묶음(3개씩)이 주마다 정해진 순서로 바뀐다(시즌 주 번호로 고른다 · 무작위 없음). 1주 묶음은 예전 낱말 3개 그대로.
// 듣고 그림 고르기는 연습이라 성장·금화·숙달에 산입하지 않는다. 기억 상태는 실제 기록(growth.knownWords —
// 서버 FSRS 기록에서 왔을 때만)이 있을 때만 보이고, 없으면 꾸미지 않는다.
// 소리·그림이 검토된 낱말(PLAY_WORDS)에서만 고른다 — snow · gift 처럼 소리·그림 자산이 없는 낱말은 쓰지 않는다.
export const SEASON_WORDS_PER_WEEK = 3
export const SEASON_WORD_POOL: Record<SeasonEventId, readonly string[]> = {
  winter: ['star', 'cold', 'hat', 'tree', 'milk', 'bed', 'moon', 'shoe', 'sleep', 'cake', 'box', 'family'],
  holiday: ['star', 'tree', 'box', 'cake', 'family', 'happy'],
  spring: ['tree', 'bird', 'rain', 'egg', 'sun', 'run', 'cow', 'horse', 'happy'],
  summer: ['sun', 'fish', 'hot', 'water', 'cup', 'foot', 'hat', 'run', 'big'],
  autumn: ['moon', 'tree', 'bread', 'bird', 'bear', 'eat', 'book', 'bag', 'rain'],
  chuseok: ['moon', 'rice', 'family', 'cake', 'happy', 'bread'],
  seollal: ['family', 'rice', 'happy', 'mom', 'dad', 'baby'],
  pumpkin: ['moon', 'cat', 'hat', 'mouse', 'star', 'box'],
}

/** 시즌 week 주째 낱말 3개 — 묶음을 차례로 돌린다(같은 주는 늘 같은 낱말) */
export function seasonWordsForWeek(eventId: SeasonEventId, week: number): string[] {
  const pool = SEASON_WORD_POOL[eventId]
  const sets = Math.max(1, Math.floor(pool.length / SEASON_WORDS_PER_WEEK))
  const set = (((Math.max(1, Math.floor(week)) - 1) % sets) + sets) % sets
  return pool.slice(set * SEASON_WORDS_PER_WEEK, (set + 1) * SEASON_WORDS_PER_WEEK)
}

/** 그 시즌(전체 weeks 주) 동안 나오는 시즌 낱말(처음 나온 순서 · 중복 없음) — 시즌 낱말 결산·챈트의 풀 */
export function seasonWordPool(eventId: SeasonEventId, weeks: number): string[] {
  const out: string[] = []
  for (let week = 1; week <= Math.max(1, Math.floor(weeks)); week++) {
    for (const word of seasonWordsForWeek(eventId, week)) if (!out.includes(word)) out.push(word)
  }
  return out
}

/** 낱말 기록 출처: learnedWords(한 번이라도 기억 — 쉬어도 줄지 않는다) 우선, 없으면 knownWords. 둘 다 없으면 null */
export function seasonWordSource(growth: Pick<PlayGrowth, 'learnedWords' | 'knownWords'>): Set<string> | null {
  const list = Array.isArray(growth.learnedWords) ? growth.learnedWords : Array.isArray(growth.knownWords) ? growth.knownWords : null
  return list ? new Set(list.map(word => String(word).trim().toLowerCase())) : null
}

/**
 * 이번 주 시즌 낱말의 기억 상태 — 실제 기록이 있을 때만(learnedWords 우선, 없으면 knownWords). 없으면 null(0으로 꾸미지 않는다)
 */
export function seasonWordRecord(words: readonly string[], learnedWords: readonly string[] | undefined, knownWords?: readonly string[]): { word: string; known: boolean }[] | null {
  const known = seasonWordSource({ learnedWords: learnedWords ? [...learnedWords] : undefined, knownWords: knownWords ? [...knownWords] : undefined })
  if (!known) return null
  return words.map(word => ({ word, known: known.has(word.toLowerCase()) }))
}

// ── 시즌 공연 등급(새로 기억한 낱말로 여는 상위 등급) ──────────────
// 시즌 시작 스냅샷: 그 시즌을 이 기기에서 처음 본 때의 누적 기억 낱말(growth.learnedWords — 쉬어도 줄지 않는다) 목록·수와
// 누적 놀이 수 · 시즌 주 · 그 주 앞 4주 평균 놀이 횟수. 주 기록 저장소(everyen-play-event-weeks:<아이>)에
// `start:<이벤트>:<시즌 해>` → { learned, plays, week, avg, words } 로 남는다. 한 번 정하면 바꾸지 않고, 열린 시즌이 아니면 지운다.
// 낱말 기록(learnedWords)이 없으면 스냅샷을 만들지 않는다(0으로 꾸미지 않는다).
// 새로 기억한 낱말 = 지금 learnedWords 중 스냅샷 낱말 목록(words)에 없는 낱말 수. 공연 등급 셋은 이 수로만 열린다 — 놀이 횟수·접속한 날·시간으로는 열리지 않는다.
// 두 패드가 저마다 스냅샷을 만들어도 허브 동기화(hub-sync mergeParsed)가 같은 키를 칸마다 합친다 — 숫자는 큰 쪽, 낱말 목록은 합집합.
// 합집합 스냅샷은 「시즌 시작 때 어느 한 기기에서라도 이미 기억하던 낱말」이라 새 낱말을 적게 보는(보수적) 쪽이고,
// 합친 뒤에는 두 기기가 같은 목록에서 같은 수·같은 등급을 본다(목록은 정리할 때 정렬해 순서도 같다).
// 낱말 목록은 START_WORDS_MAX 개까지만 남긴다 — 그보다 많으면 목록 없이 수(learned)만 남기고, 목록이 없는 스냅샷(예전 형식 포함)은
// 예전처럼 「지금 수 − learned(0 이상)」로 센다(합치면 learned 는 큰 쪽이라 두 기기가 같은 값).
// 문턱은 tierNeeds 와 같은 방식: 기본값(스냅샷부터 남은 주가 3주 이하면 짧은 기본값) 아래로 내려가지 않고, 개인 속도
// (스냅샷까지 놀이 한 번당 기억 낱말 × 그 주 앞 4주 평균 놀이 횟수 × 남은 주)의 30·60·100% 로 올리되 상한을 넘지 않는다.
// 문턱은 스냅샷에서 정해져 시즌 동안 움직이지 않는다. 보상은 시즌 도장(교환소·큰 선물로 이어진다) — 금화는 주지 않는다.
// 받은 기록은 `everyen-play-season-stage:<아이>` 에 `stage:<이벤트>:<시즌 해>:<등급>` 으로 남는다(지난 시즌은 `stage-sum` 으로 접힌다).

export interface SeasonStart {
  /** 스냅샷 때 누적 기억 낱말 수 */
  learned: number
  /** 스냅샷 때 누적 놀이 수(네 영역 합) */
  plays: number
  /** 스냅샷을 만든 시즌 주(1부터) */
  week: number
  /** 그 주 앞 4주 평균 놀이 횟수(모르면 0) */
  avg: number
  /** 스냅샷 때 이미 기억하던 낱말(소문자 · 중복 없음 · 정렬). 없으면(예전 형식 · 상한 초과) 수(learned)로 센다 */
  words?: readonly string[]
}
export type SeasonStarts = Readonly<Record<string, SeasonStart>>
const START_KEY = /^start:([a-z]+):(\d{4})$/
export function seasonStartKey(eventId: SeasonEventId, seasonYear: number): string { return `start:${eventId}:${seasonYear}` }
/** 스냅샷에 남기는 낱말 목록 상한(허브 동기화 크기 · 한 시즌 스냅샷 몇 KB) */
export const START_WORDS_MAX = 600
/** 두 기기 합집합까지 받아 주는 목록 길이 — 이보다 길면(깨진 값) 목록을 버리고 수로 센다 */
const START_WORDS_KEEP = START_WORDS_MAX * 2

/** 낱말 목록 정리: 문자열만 · 앞뒤 공백 제거 · 소문자 · 중복 제거 · 정렬(두 기기가 같은 목록이면 같은 값) */
function wordList(list: readonly unknown[]): string[] {
  return [...new Set(list.filter((word): word is string => typeof word === 'string').map(word => word.trim().toLowerCase()).filter(Boolean))].sort()
}

/** 주 기록 저장값에서 시즌 시작 스냅샷만 골라 정리한다(주 칸 · 깨진 값은 버린다). 낱말 목록은 정렬해 둔다 */
export function cleanSeasonStarts(saved: unknown): SeasonStarts {
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return {}
  const out: Record<string, SeasonStart> = {}
  for (const [key, value] of Object.entries(saved as Record<string, unknown>)) {
    const match = START_KEY.exec(key)
    if (!match || !isEventId(match[1]) || !value || typeof value !== 'object' || Array.isArray(value)) continue
    const [learned, plays, week, avg] = (['learned', 'plays', 'week', 'avg'] as const).map(field => Number((value as Record<string, unknown>)[field] ?? 0))
    if (![learned, plays, week, avg].every(number => Number.isFinite(number) && number >= 0)) continue
    if (week < 1 || week > MAX_SEASON_WEEKS) continue
    const start: SeasonStart = { learned: Math.floor(learned), plays: Math.floor(plays), week: Math.floor(week), avg: Math.round(avg * 100) / 100 }
    const rawWords = (value as Record<string, unknown>).words
    const words = Array.isArray(rawWords) ? wordList(rawWords) : null
    out[key] = words && words.length <= START_WORDS_KEEP ? { ...start, learned: Math.max(start.learned, words.length), words } : start
  }
  return out
}

/** 누적 기억 낱말(learnedWords · 소문자 중복 제거 · 정렬). 기록이 서버에서 오지 않았으면 null */
function learnedList(growth: Pick<PlayGrowth, 'learnedWords'>): string[] | null {
  return Array.isArray(growth.learnedWords) ? wordList(growth.learnedWords.map(word => String(word))) : null
}

/** 누적 기억 낱말 수(learnedWords · 소문자 중복 제거). 기록이 서버에서 오지 않았으면 null */
export function learnedCount(growth: Pick<PlayGrowth, 'learnedWords'>): number | null {
  return learnedList(growth)?.length ?? null
}

/**
 * 스냅샷 대비 새로 기억한 낱말 수: 목록이 있으면 지금 낱말 중 목록에 없는 수, 없으면 지금 수 − learned(0 이상).
 * 스냅샷이나 낱말 기록이 없으면 null(0으로 꾸미지 않는다)
 */
export function newLearnedWords(growth: Pick<PlayGrowth, 'learnedWords'>, start: Pick<SeasonStart, 'learned' | 'words'> | null): number | null {
  const now = learnedList(growth)
  if (!start || !now) return null
  if (!start.words) return Math.max(0, now.length - start.learned)
  const before = new Set(start.words)
  return now.filter(word => !before.has(word)).length
}

/** 누적 놀이 수(네 영역 total 합) */
export function totalPlays(growth: Pick<PlayGrowth, 'skills'>): number {
  return growth.skills.listen.total + growth.skills.speak.total + growth.skills.read.total + growth.skills.write.total
}

/**
 * 스냅샷 갱신: 지금 열린 시즌 중 스냅샷이 없는 시즌에 지금 기록을 남기고(learnedWords 가 있을 때만), 열린 시즌이 아닌 스냅샷은 지운다.
 * 있는 스냅샷은 바꾸지 않는다. 바뀐 것이 없으면 같은 객체(쓰기 생략).
 */
export function nextSeasonStarts(starts: SeasonStarts, growth: PlayGrowth, log: WeekLog, now: Date): SeasonStarts {
  const list = learnedList(growth)
  const learned = list?.length ?? null
  const open = new Map<string, SeasonCalendar>()
  for (const event of SEASON_EVENTS) {
    const calendar = seasonCalendar(event, now)
    if (calendar) open.set(seasonStartKey(event.id, calendar.year), calendar)
  }
  const out: Record<string, SeasonStart> = {}
  let changed = false
  for (const [key, value] of Object.entries(starts)) {
    if (open.has(key)) out[key] = value
    else changed = true
  }
  if (learned !== null) {
    for (const [key, calendar] of open) {
      if (out[key]) continue
      const avg = weekBaseline(growth, log, calendar.weekStarts[calendar.week - 1], now).plays
      const start: SeasonStart = { learned, plays: totalPlays(growth), week: calendar.week, avg: avg === null ? 0 : Math.round(avg * 100) / 100 }
      out[key] = list && list.length <= START_WORDS_MAX ? { ...start, words: list } : start
      changed = true
    }
  }
  return changed ? out : starts
}

export const STAGE_NAMES = ['첫 무대', '박수 무대', '주인공 무대'] as const
/** 새로 기억한 낱말 수 기본 문턱 — 남은 주가 짧으면(축제·늦게 연 시즌) short */
export const STAGE_BASE = { long: [3, 6, 10], short: [1, 3, 5] } as const
export const STAGE_CAP = { long: [6, 12, 20], short: [3, 6, 9] } as const
export const STAGE_SHARE = [0.3, 0.6, 1] as const
export const STAGE_SHORT_WEEKS = 3
/** 개인 속도를 셀 만큼의 누적 놀이 수(이보다 적으면 기본 문턱) */
export const STAGE_MIN_PLAYS = 20
export const STAGE_REWARDS: readonly TrackReward[] = [{ kind: 'stamp', big: false }, { kind: 'stamp', big: false }, { kind: 'stamp', big: true }]

/** 공연 등급 문턱(새로 기억한 낱말 수). weeksLeft = 스냅샷 주부터 시즌 끝까지 주 수 · start = 스냅샷(없으면 기본값) */
export function stageNeeds(weeksLeft: number, start: Pick<SeasonStart, 'learned' | 'plays' | 'avg'> | null = null): number[] {
  const short = weeksLeft <= STAGE_SHORT_WEEKS
  const base = short ? STAGE_BASE.short : STAGE_BASE.long
  const cap = short ? STAGE_CAP.short : STAGE_CAP.long
  const expected = start && start.plays >= STAGE_MIN_PLAYS && start.avg > 0 ? (start.learned / start.plays) * start.avg * Math.max(1, weeksLeft) : null
  return rising(base.map((at, index) => lift(at, cap[index], expected, STAGE_SHARE[index])))
}

export function stageKey(eventId: SeasonEventId, seasonYear: number, grade: number): string { return `stage:${eventId}:${seasonYear}:${grade}` }
const STAGE_KEY = /^stage:([a-z]+):(\d{4}):([1-3])$/
const STAGE_SUM = /^stage-sum:([a-z]+):(\d{4}):([0-7])$/
export function stageSumKey(eventId: SeasonEventId, seasonYear: number, bits: number): string { return `stage-sum:${eventId}:${seasonYear}:${(bits & 0x7).toString(16)}` }
function parseStage(item: unknown): { eventId: SeasonEventId; year: number; grade: number } | null {
  const match = typeof item === 'string' ? STAGE_KEY.exec(item) : null
  return match && isEventId(match[1]) ? { eventId: match[1], year: Number(match[2]), grade: Number(match[3]) } : null
}
function parseStageSum(item: unknown): { eventId: SeasonEventId; year: number; bits: number } | null {
  const match = typeof item === 'string' ? STAGE_SUM.exec(item) : null
  return match && isEventId(match[1]) ? { eventId: match[1], year: Number(match[2]), bits: parseInt(match[3], 16) } : null
}

/** 저장값 정리: 바른 공연 등급 기록만(같은 칸은 한 번). 지난 시즌 요약은 시즌마다 하나로 합친다 */
export function cleanStageLog(saved: unknown): string[] {
  if (!Array.isArray(saved)) return []
  const out: string[] = []
  const sums = new Map<string, { at: number; eventId: SeasonEventId; year: number; bits: number }>()
  for (const item of saved) {
    const sum = parseStageSum(item)
    if (sum) {
      const before = sums.get(seasonOf(sum.eventId, sum.year))
      if (before) before.bits |= sum.bits
      else { sums.set(seasonOf(sum.eventId, sum.year), { at: out.length, ...sum }); out.push('') }
      continue
    }
    if (parseStage(item) && !out.includes(item as string)) out.push(item as string)
  }
  for (const sum of sums.values()) out[sum.at] = stageSumKey(sum.eventId, sum.year, sum.bits)
  return out
}

/** 그 시즌에 받은 공연 등급(요약 포함) */
function stageGrades(log: readonly string[], eventId: SeasonEventId, seasonYear: number): Set<number> {
  const out = new Set<number>()
  for (const item of cleanStageLog(log)) {
    const sum = parseStageSum(item)
    if (sum) { if (sum.eventId === eventId && sum.year === seasonYear) bitIndices(sum.bits).forEach(index => out.add(index + 1)); continue }
    const claim = parseStage(item)
    if (claim && claim.eventId === eventId && claim.year === seasonYear) out.add(claim.grade)
  }
  return out
}

/** 공연 등급에서 받은 그 시즌 도장 수(큰 도장 3개) */
export function stageStamps(event: SeasonEvent, seasonYear: number, log: readonly string[]): number {
  let total = 0
  for (const grade of stageGrades(log, event.id, seasonYear)) total += stampValue(STAGE_REWARDS[grade - 1])
  return total
}

export interface StageTierState { grade: number; name: string; at: number; reward: TrackReward; key: string; reached: boolean; claimed: boolean }
export interface SeasonStage {
  /** 이번 시즌 새로 기억한 낱말 수(스냅샷 대비). 낱말 기록이나 스냅샷이 없으면 null */
  newWords: number | null
  tiers: StageTierState[]
  /** 개인 속도로 문턱이 기본값보다 올랐는지 */
  personal: boolean
  /** 받은 가장 높은 등급(없으면 0) */
  grade: number
}

/** 그 시즌의 공연 등급 상태 — 새로 기억한 낱말 수로만 닿는다(받은 등급은 그대로 남는다) */
export function seasonStage(event: SeasonEvent, calendar: Pick<SeasonCalendar, 'year' | 'week' | 'weeks'>, growth: Pick<PlayGrowth, 'learnedWords'>, starts: SeasonStarts, log: readonly string[]): SeasonStage {
  const start = starts[seasonStartKey(event.id, calendar.year)] ?? null
  const newWords = newLearnedWords(growth, start)
  const weeksLeft = Math.max(1, calendar.weeks - (start?.week ?? calendar.week) + 1)
  const needs = stageNeeds(weeksLeft, start)
  const base = stageNeeds(weeksLeft)
  const claimed = stageGrades(log, event.id, calendar.year)
  const tiers = needs.map((at, index): StageTierState => ({
    grade: index + 1, name: STAGE_NAMES[index], at, reward: STAGE_REWARDS[index], key: stageKey(event.id, calendar.year, index + 1),
    reached: newWords !== null && newWords >= at, claimed: claimed.has(index + 1),
  }))
  return { newWords, tiers, personal: needs.some((at, index) => at !== base[index]), grade: Math.max(0, ...claimed) }
}

// ── 지난 시즌 접기 실행 ─────────────────────────────────────────────

/** 지금 열린 시즌들(`<이벤트>:<시즌 해>`) — 여기에 없는 시즌의 기록만 접는다 */
export function openSeasons(now: Date): Set<string> {
  const out = new Set<string>()
  for (const event of SEASON_EVENTS) {
    const calendar = seasonCalendar(event, now)
    if (calendar) out.add(seasonOf(event.id, calendar.year))
  }
  return out
}

interface FoldSpec {
  /** 원래 기록 한 줄 → 시즌 · 칸(주 등) · 비트. 이 종류가 아니면 null */
  raw: (item: unknown) => { eventId: SeasonEventId; year: number; cell: number; bit: number } | null
  /** 요약 한 줄 → 시즌 · 칸 비트 */
  sum: (item: unknown) => { eventId: SeasonEventId; year: number; cells: Cells } | null
  key: (eventId: SeasonEventId, year: number, cells: Cells) => string
}

/**
 * 저장 목록에서 지난 시즌(open 에 없는) 기록을 시즌마다 요약 한 줄로 접는다. 다른 값(꾸미기 id 등)은 그대로 둔다.
 * 접을 것이 없으면 같은 배열을 돌려준다(쓰기 생략). 요약은 받은 칸 집합을 그대로 담아 누계가 줄지 않는다.
 */
function foldList(saved: unknown, open: ReadonlySet<string>, spec: FoldSpec): unknown {
  if (!Array.isArray(saved)) return saved
  const keep: unknown[] = []
  const sums = new Map<string, { eventId: SeasonEventId; year: number; cells: Cells; lines: number }>()
  let changed = false
  const add = (eventId: SeasonEventId, year: number, cells: Cells, line: boolean) => {
    const season = seasonOf(eventId, year)
    const before = sums.get(season)
    if (before) { before.cells = orCells(before.cells, cells); before.lines++ } else sums.set(season, { eventId, year, cells, lines: 1 })
    if (line) changed = true
  }
  for (const item of saved) {
    const raw = spec.raw(item)
    if (raw && !open.has(seasonOf(raw.eventId, raw.year))) {
      const cells: Cells = []
      cells[raw.cell] = 1 << raw.bit
      add(raw.eventId, raw.year, Array.from(cells, cell => cell ?? 0), true)
      continue
    }
    const sum = raw ? null : spec.sum(item)
    if (sum && !open.has(seasonOf(sum.eventId, sum.year))) { add(sum.eventId, sum.year, sum.cells, false); continue }
    keep.push(item)
  }
  // 같은 시즌 요약이 둘 이상(동기화로 합쳐진 경우)이면 하나로
  for (const sum of sums.values()) if (sum.lines > 1) changed = true
  if (!changed) return saved
  return [...keep, ...[...sums.values()].map(sum => spec.key(sum.eventId, sum.year, sum.cells))]
}

const TRACK_FOLD: FoldSpec = {
  raw: item => {
    const key = migrateTrackKey(item)
    const match = key ? TRACK_KEY.exec(key) : null
    return match && isEventId(match[1]) ? { eventId: match[1], year: Number(match[2]), cell: Number(match[3]) - 1, bit: Number(match[4]) - 1 } : null
  },
  sum: parseTrackSum,
  key: trackSumKey,
}
const STICKER_FOLD: FoldSpec = {
  raw: item => { const claim = parseSticker(item); return claim ? { eventId: claim.eventId, year: claim.year, cell: 0, bit: claim.index } : null },
  sum: item => { const sum = parseStickerSum(item); return sum ? { eventId: sum.eventId, year: sum.year, cells: [sum.bits] } : null },
  key: (eventId, year, cells) => stickerSumKey(eventId, year, cells[0] ?? 0),
}
const SHOP_FOLD: FoldSpec = {
  raw: item => {
    const match = typeof item === 'string' ? SHOP_KEY.exec(item) : null
    return match && isEventId(match[1]) ? { eventId: match[1], year: Number(match[2]), cell: 0, bit: SHOP_SLOTS.indexOf(match[3] as ShopSlot) } : null
  },
  sum: item => { const sum = parseShopSum(item); return sum ? { eventId: sum.eventId, year: sum.year, cells: [sum.bits] } : null },
  key: (eventId, year, cells) => shopSumKey(eventId, year, cells[0] ?? 0),
}

const STAGE_FOLD: FoldSpec = {
  raw: item => { const claim = parseStage(item); return claim ? { eventId: claim.eventId, year: claim.year, cell: 0, bit: claim.grade - 1 } : null },
  sum: item => { const sum = parseStageSum(item); return sum ? { eventId: sum.eventId, year: sum.year, cells: [sum.bits] } : null },
  key: (eventId, year, cells) => stageSumKey(eventId, year, cells[0] ?? 0),
}

/** 이벤트 보관함(everyen-play-events: 꾸미기 id + 보상 길 기록)의 지난 시즌 보상 길 기록을 접는다 */
export function foldEventStore(saved: unknown, now: Date): unknown { return foldList(saved, openSeasons(now), TRACK_FOLD) }
/** 시즌 스티커 기록의 지난 시즌을 접는다(앨범 번호 집합만 남긴다 — 스티커 누계는 그대로) */
export function foldStickerLog(saved: unknown, now: Date): unknown { return foldList(saved, openSeasons(now), STICKER_FOLD) }
/** 도장 교환 기록의 지난 시즌을 접는다(바꾼 칸만 남긴다 — 꾸미기는 이벤트 보관함에 이미 있다) */
export function foldShopLog(saved: unknown, now: Date): unknown { return foldList(saved, openSeasons(now), SHOP_FOLD) }
/** 공연 등급 기록의 지난 시즌을 접는다(받은 등급 집합만 남긴다) */
export function foldStageLog(saved: unknown, now: Date): unknown { return foldList(saved, openSeasons(now), STAGE_FOLD) }

/** step 번째 문제의 그림 순서 — 정답 자리가 문제마다 바뀐다(무작위 아님, 같은 순서 재현) */
export function practiceChoices<T>(words: readonly T[], step: number): T[] {
  const shift = (step * 2 + 1) % words.length
  return words.map((_, index) => words[(index + shift) % words.length])
}
