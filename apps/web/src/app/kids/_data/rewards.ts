// apps/web/src/app/kids/_data/rewards.ts
import type { KidsCourse } from '@/components/kids/contracts'
import { activityWords } from '@/components/kids/contracts'
import { kstDate, type CurriculumProgress, type CurriculumQuizReceipt, type KidsCurriculumState } from './curriculum'
import { projectGuardianNotifications, unavailableGuardianNotifications, type GuardianNotificationFeed } from './guardian-notifications'
import { projectPlayMission, type PlayMission } from './missions'
import { MOTTO_SKILLS, type MottoSkill } from '@/lib/play-content/motto'
import { STAGE_INFO, type DayOrder, type PlayStage } from '@/lib/play-content/stages'
import { dayBudget, mayContinueCourse, planDay, type DayBudget } from '@/lib/play-content/day-plan'
import type { ReadingWeek } from '@/lib/play-content/reading-amount'

export const ROOM_ITEMS = [
  { id: 'shell-seat', title: '조개 의자', slot: 'seat', price: 3 },
  { id: 'leaf-lamp', title: '나뭇잎 등', slot: 'lamp', price: 5 },
  { id: 'star-rug', title: '별 깔개', slot: 'rug', price: 8 },
] as const
export type RoomSlot = typeof ROOM_ITEMS[number]['slot']
export type DailyLimit = 15 | 30 | 45
export interface KidsCourseStart { course_id: string; revision: string; started_at: string }
export interface KidsBookReceipt { read_id: string; course_id: string; revision: string; book_id: string; page_count: number; page_receipts: { page: number; at: string }[]; opened_at: string; completed_at: string | null }
export interface KidsPurchaseReceipt { item_id: string; price: number; purchased_at: string }
export interface KidsUsageReceipt { session_id: string; sequence: number; active: boolean; received_at: string; interval_start: string | null; interval_end: string | null }
export interface KidsGuardianSettings { daily_limit: DailyLimit; equipped: Partial<Record<RoomSlot, string>>; /** 보호자가 직접 고른 예산인가(마이그레이션 20261221100000). 옛 DB 에는 없다. */ daily_limit_chosen?: boolean | null }
export interface KidsTimeBudget { limitMinutes: DailyLimit; usedSeconds: number; remainingSeconds: number; limitReached: boolean; mayStartCourse: boolean; mayContinueCourse: boolean; mayStartFreeActivity: boolean; /** 오늘의 책(PLAY_MOTTO_DESIGN §5.2)은 코스 책 칸처럼 자유 활동 시간 문에서 면제 — 하루의 정식 순서다. */ mayStartTodayBook?: boolean; /** 앱이 쓰는 하루 예산(분, PLAY_METHOD_ALIGNMENT_DESIGN §3.2) — limitMinutes(서버 값)보다 길지 않다. 없으면 limitMinutes. */ planMinutes?: number; /** planMinutes 의 출처 */ budgetSource?: DayBudget['source']; /** 지금 구간(모르면 없음) */ stage?: PlayStage; dayOrder?: DayOrder }
export interface KidsReportPeriod { from: string; to: string; activeSeconds: number; completedCourses: number; finishedBooks: number; unitPasses: number; exposedWords: string[]; independentCorrectWords: string[]; /** §7.4 네 칸 — null = 아직 재지 않음(근거 출처 없음). */ motto?: Record<MottoSkill, number | null> }
export interface KidsGuardianReport { today: KidsReportPeriod; lastWeek: KidsReportPeriod; month?: KidsReportPeriod; calendar?: { date: string; completedCourses: number; finishedBooks: number; activeSeconds: number }[]; bookReadCounts?: Record<string,number>; /** 읽은 양(§3.4): 리포트 주와 그 앞 주. 기록을 못 읽으면 없다. 별·계단 조건이 아니다. */ reading?: ReadingWeek; currentWords: string[]; nextWords: string[]; exposureOnly: true }
export interface KidsRewardsState { available: boolean; earnedStars: number; spentStars: number; balance: number; purchasedItemIds: string[]; equipped: Partial<Record<RoomSlot, string>>; items: typeof ROOM_ITEMS; timeBudget: KidsTimeBudget; report: KidsGuardianReport; notifications?: GuardianNotificationFeed; mission?: PlayMission }
export interface KidsRewardInput { courses: readonly KidsCourse[]; progress: readonly CurriculumProgress[]; quizzes: readonly CurriculumQuizReceipt[]; books: readonly KidsBookReceipt[]; purchases: readonly KidsPurchaseReceipt[]; usage: readonly KidsUsageReceipt[]; starts: readonly KidsCourseStart[]; settings: KidsGuardianSettings | null; curriculum: KidsCurriculumState; quizKeys: readonly { unitId: string; revision?: string; questions: readonly { id: string; answer: string }[] }[]; /** 「스스로」 근거 한 건씩(처음 듣고 이해·혼자 읽은 책·확인된 말·맞게 쓴 문장). 없으면 네 칸 모두 「아직 재지 않아요」. */ mottoEvents?: readonly MottoEvent[]; /** 하루 계획 재료(§3.2) — 없으면 지금처럼 서버 예산 그대로 */ day?: { stage: PlayStage | null; schoolGrade: number | null } }
export interface MottoEvent { skill: MottoSkill; at: string }

/** §7.4 네 칸 집계 — 출처가 없으면 null(0 으로 꾸미지 않는다). */
export function mottoCounts(events: readonly MottoEvent[] | undefined, included: (at: string) => boolean): Record<MottoSkill, number | null> {
  const out = {} as Record<MottoSkill, number | null>
  for (const skill of MOTTO_SKILLS) out[skill] = events ? events.filter(event => event.skill === skill && included(event.at)).length : null
  return out
}

const DAY_MS = 86400000
const KST_MS = 9 * 3600000
const instant = (value: string) => { const ms = Date.parse(value); if (!Number.isFinite(ms)) throw new Error('Invalid receipt time'); return ms }
const dateStart = (value: string) => instant(`${value}T00:00:00+09:00`)
const words = (course: KidsCourse | undefined): string[] => course ? [...new Set(course.activities.flatMap(activityWords).map(word => word.word))] : []

/** Several course IDs can contain the same book. Rewards follow the book, not its entry route. */
export function kidsBookIdentity(course: KidsCourse): { bookId: string; pages: number } {
  const book = course.activities.find(activity => activity.kind === 'book')
  const unit = course.unitId
  const bookId = course.id === 'sun-moon-v0-01' ? 'sun-moon' : unit && /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,99}$/.test(unit) ? unit : null
  if (!bookId || !book || book.pages.length < 1 || book.pages.length > 100) throw new Error('Unknown Kids book')
  return { bookId, pages: book.pages.length }
}

/**
 * R10 — 책 별은 그 아이가 그 책을 처음 끝까지 읽었을 때 한 번만(날이 바뀌어도 다시 읽기는 별 0).
 * 별은 저장하지 않고 기록에서 매번 다시 센다. 그래서 이 날(KST) 전에 끝낸 읽기는 옛 규칙(같은 책 하루 한 번)으로
 * 그대로 세어, 이미 받은 별·남은 별이 줄지 않게 한다. 이 날부터 끝낸 읽기는 그 책의 앞선 완독(이 날 전 포함)이 없을 때만 별.
 */
export const FIRST_READ_STARS_FROM = '2026-12-26'
/**
 * R64 — 읽은 양은 보상하지 않는다. 이 시각부터 끝낸 읽기는 별 0(기록은 보호자 리포트용으로 남는다).
 * 이 시각 전 완독은 위 규칙 그대로 세어 이미 받은 별은 줄지 않는다. DB play_book_stars 의 TIMESTAMPTZ 리터럴과 같다.
 */
export const BOOK_STARS_FROZEN_AT = '2026-12-29T00:00:00+09:00'
export function bookStars(books: readonly KidsBookReceipt[], from: string = FIRST_READ_STARS_FROM, frozenAt: string = BOOK_STARS_FROZEN_AT): number {
  const frozen = instant(frozenAt)
  const done = books.filter((row): row is KidsBookReceipt & { completed_at: string } => row.completed_at !== null && instant(row.completed_at) < frozen)
    .map(row => ({ row, at: instant(row.completed_at) })).sort((a, b) => a.at - b.at)
  const finishedBefore = new Set<string>(), legacyDays = new Set<string>()
  let stars = 0
  for (const { row } of done) {
    const day = kstDate(row.completed_at)
    if (day < from) { const key = `${row.book_id}:${day}`; if (!legacyDays.has(key)) { legacyDays.add(key); stars++ } }
    else if (!finishedBefore.has(row.book_id)) stars++
    finishedBefore.add(row.book_id)
  }
  return stars
}

export function previousKstWeek(now: Date): { from: string; to: string } {
  const day = kstDate(now), dayStart = dateStart(day)
  const weekday = new Date(dayStart + KST_MS).getUTCDay()
  const thisMonday = dayStart - ((weekday + 6) % 7) * DAY_MS
  return { from: kstDate(new Date(thisMonday - 7 * DAY_MS)), to: kstDate(new Date(thisMonday - DAY_MS)) }
}

/** Defensively union raw server intervals so replay/parallel tabs cannot multiply reported time. */
export function usageSeconds(rows: readonly KidsUsageReceipt[], from: string, to: string): number {
  const start = dateStart(from), end = dateStart(to) + DAY_MS
  const intervals: [number, number][] = []
  for (const row of rows) {
    if ((row.interval_start === null) !== (row.interval_end === null)) throw new Error('Incomplete usage interval')
    if (row.interval_start === null || row.interval_end === null) continue
    const a = instant(row.interval_start), b = instant(row.interval_end)
    if (!row.active || b < a || b - a > 30000 || b > instant(row.received_at)) throw new Error('Invalid usage interval')
    const left = Math.max(start, a), right = Math.min(end, b)
    if (right > left) intervals.push([left, right])
  }
  intervals.sort((a, b) => a[0] - b[0])
  let total = 0, left = 0, right = 0
  for (const [a, b] of intervals) {
    if (a > right) { total += right - left; left = a; right = b }
    else right = Math.max(right, b)
  }
  return Math.floor((total + right - left) / 1000)
}

/** Mirrors the SQL interval bounds for deterministic boundary tests; DB clock is authoritative. */
export function boundedUsageInterval(previousAt: string, latestCreditedEnd: string | null, now: Date, active: boolean): { start: string; end: string } | null {
  const end = now.getTime(), previous = instant(previousAt)
  if (!active || end <= previous || end - previous > 45000) return null
  const start = Math.max(previous, end - 30000, latestCreditedEnd ? instant(latestCreditedEnd) : previous)
  return start < end ? { start: new Date(start).toISOString(), end: now.toISOString() } : null
}

export function projectKidsRewards(input: KidsRewardInput, now: Date): KidsRewardsState {
  const { courses, progress, quizzes, books, purchases, usage, curriculum } = input
  const today = kstDate(now), week = previousKstWeek(now)
  const limit = input.settings?.daily_limit ?? 30
  if (![15, 30, 45].includes(limit)) throw new Error('Invalid guardian limit')
  const completed = progress.filter(row => row.completed_at !== null)
  const firstPass = new Map<string, CurriculumQuizReceipt>()
  for (const row of [...quizzes].sort((a, b) => a.attempt_no - b.attempt_no)) if (row.score >= 4 && !firstPass.has(row.unit_id)) firstPass.set(row.unit_id, row)
  // 리포트의 「읽은 책」(같은 책 하루 한 번)은 읽은 양이라 다시 읽기도 센다. 별은 bookStars(처음 완독만, R10).
  const finishedBooks = new Map<string, KidsBookReceipt>()
  for (const row of books) if (row.completed_at) finishedBooks.set(`${row.book_id}:${kstDate(row.completed_at)}`, row)
  const earnedStars = new Set(completed.map(row => row.course_id)).size * 3 + firstPass.size * 5 + bookStars(books)
  const purchasedItemIds = purchases.map(row => row.item_id)
  if (new Set(purchasedItemIds).size !== purchasedItemIds.length || purchases.some(row => ROOM_ITEMS.find(item => item.id === row.item_id)?.price !== row.price)) throw new Error('Invalid purchase receipt')
  const spentStars = purchases.reduce((sum, row) => sum + row.price, 0)
  if (spentStars > earnedStars) throw new Error('Invalid reward balance')
  const equipped = input.settings?.equipped ?? {}
  for (const [slot, itemId] of Object.entries(equipped)) if (!purchasedItemIds.includes(itemId) || !ROOM_ITEMS.some(item => item.id === itemId && item.slot === slot)) throw new Error('Invalid equipment')
  // 앱 예산(§3.2): 보호자가 고른 값 > 구간 기본(5~6세 20분 상한) — 서버 값(limit)보다 길지 않다. 구간을 모르면 서버 값 그대로.
  const stage = input.day?.stage ?? null
  const budget = dayBudget({ stage, storedLimit: input.settings?.daily_limit ?? null, chosen: input.settings?.daily_limit_chosen ?? null, schoolGrade: input.day?.schoolGrade ?? null })
  const usedSeconds = usageSeconds(usage, today, today), limitReached = usedSeconds >= budget.minutes * 60
  const remainingSeconds = Math.max(0, budget.minutes * 60 - usedSeconds)
  const currentCourse = courses.find(course => course.id === curriculum.courseId)
  const hasStarted = input.starts.some(row => row.course_id === currentCourse?.id && row.revision === currentCourse.revision)
  // 시간 문은 책이 있다고 보고 센다(책 재고는 오늘의 책 고르기가 따로 본다). 구간을 모르면 지금처럼 코스 먼저·넘김 없음.
  const plan = stage ? planDay(stage, budget.minutes, { hasCourse: !!currentCourse, hasBook: true }) : null
  const dayOrder: DayOrder = stage ? STAGE_INFO[stage].order : 'course-first'
  const continueCourse = mayContinueCourse({ order: dayOrder, deferLastActivity: plan?.deferLastActivity ?? false, bookMinutes: plan?.bookMinutes ?? 0, limitReached, remainingSeconds, status: curriculum.status, activityIndex: curriculum.activityIndex, activityCount: currentCourse?.activities.length ?? 0, started: hasStarted })
  const timeBudget: KidsTimeBudget = { limitMinutes: limit, usedSeconds, remainingSeconds, limitReached, mayStartCourse: !limitReached, mayContinueCourse: continueCourse, mayStartFreeActivity: !limitReached, mayStartTodayBook: true, planMinutes: budget.minutes, budgetSource: budget.source, ...(stage ? { stage } : {}), dayOrder }
  function period(from: string, to: string): KidsReportPeriod {
    const included = (at: string | null) => at !== null && kstDate(at) >= from && kstDate(at) <= to
    const courseRows = completed.filter(row => included(row.completed_at))
    const bookRows = [...finishedBooks.values()].filter(row => included(row.completed_at))
    const bookWords = bookRows.flatMap(row => courses.find(course => course.id === row.course_id)?.activities.filter(activity => activity.kind === 'book').flatMap(activityWords).map(word => word.word) ?? [])
    const exposedWords = [...new Set([...courseRows.flatMap(row => words(courses.find(course => course.id === row.course_id))), ...bookWords])]
    const independentCorrectWords = [...new Set(quizzes.filter(row => row.attempt_no === 1 && row.assisted === false && included(row.submitted_at)).flatMap(row => {
      const keys = input.quizKeys.find(quiz => quiz.unitId === row.unit_id && (!quiz.revision || quiz.revision===row.revision))?.questions ?? []
      return row.answers.flatMap(answer => keys.some(key => key.id === answer.questionId && key.answer === answer.choiceWord) ? [answer.choiceWord] : [])
    }))]
    return { from, to, activeSeconds: usageSeconds(usage, from, to), completedCourses: new Set(courseRows.map(row => row.course_id)).size, finishedBooks: bookRows.length, unitPasses: [...firstPass.values()].filter(row => included(row.submitted_at)).length, exposedWords, independentCorrectWords, motto: mottoCounts(input.mottoEvents, included) }
  }
  const index = courses.findIndex(course => course.id === curriculum.courseId)
  const monthStart=`${today.slice(0,7)}-01`
  const calendar=Array.from({length:Number(today.slice(-2))},(_,index)=>{
    const date=`${today.slice(0,7)}-${String(index+1).padStart(2,'0')}`,day=period(date,date)
    return {date,completedCourses:day.completedCourses,finishedBooks:day.finishedBooks,activeSeconds:day.activeSeconds}
  })
  const bookReadCounts:Record<string,number>={}
  // Every finished read is counted here (reading amount); stars count only a book's first finish (bookStars, R10).
  for(const row of books) if(row.completed_at) bookReadCounts[row.book_id]=(bookReadCounts[row.book_id]??0)+1
  const report: KidsGuardianReport = { today: period(today, today), lastWeek: period(week.from, week.to), month:period(monthStart,today),calendar,bookReadCounts,currentWords: words(courses[index]), nextWords: index >= 0 ? words(courses[index + 1]) : [], exposureOnly: true }
  return { available: true, earnedStars, spentStars, balance: earnedStars - spentStars, purchasedItemIds, equipped, items: ROOM_ITEMS, timeBudget, report, mission: projectPlayMission(progress, now),
    notifications: projectGuardianNotifications({ courses, starts: input.starts, progress, lastWeek: report.lastWeek }, now) }
}

export function unavailableKidsRewards(now: Date): KidsRewardsState {
  const today = kstDate(now), week = previousKstWeek(now)
  const empty = (from: string, to: string): KidsReportPeriod => ({ from, to, activeSeconds: 0, completedCourses: 0, finishedBooks: 0, unitPasses: 0, exposedWords: [], independentCorrectWords: [] })
  return { available: false, earnedStars: 0, spentStars: 0, balance: 0, purchasedItemIds: [], equipped: {}, items: ROOM_ITEMS, mission: { available: false },
    timeBudget: { limitMinutes: 30, usedSeconds: 0, remainingSeconds: 0, limitReached: false, mayStartCourse: false, mayContinueCourse: true, mayStartFreeActivity: false },
    report: { today: empty(today, today), lastWeek: empty(week.from, week.to), currentWords: [], nextWords: [], exposureOnly: true }, notifications: unavailableGuardianNotifications(now) }
}
