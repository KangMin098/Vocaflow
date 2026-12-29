// apps/web/src/app/kids/_data/__tests__/first-read-rewards.test.ts
// R10 — 보상은 책을 처음 끝까지 읽은 한 번만. 다시 읽기는 읽은 양(리포트)에는 남고 별·금화·계단에는 0.
import { describe, expect, it } from 'vitest'
import { KIDS_COURSES } from '../catalog'
import { BOOK_STARS_FROZEN_AT, bookStars, FIRST_READ_STARS_FROM, kidsBookIdentity, projectKidsRewards, type KidsBookReceipt, type KidsRewardInput } from '../rewards'
import { coinsEarned } from '@/lib/play-content/coins'
import { computeGrowth, independentStair } from '@/lib/play-content/growth'
import { emptyMoments, guideGrowthReceipts, type GuideMomentsRow } from '@/lib/play-content/guide-moments'

const now = new Date('2026-12-28T10:00:00Z')
const input = (): KidsRewardInput => ({ courses: KIDS_COURSES, progress: [], quizzes: [], books: [], purchases: [], usage: [], starts: [], settings: null, quizKeys: [], curriculum: { status: 'course', unitId: 'sky-things', dayInUnit: 1, courseId: KIDS_COURSES[0].id, activityIndex: 0, completedCourseIds: [], quizAttemptNo: 1 } })
const book = (courseIndex: number, at: string, id: string): KidsBookReceipt => {
  const course = KIDS_COURSES[courseIndex], identity = kidsBookIdentity(course)
  return { read_id: id, course_id: course.id, revision: course.revision, book_id: identity.bookId, page_count: identity.pages, opened_at: at, page_receipts: Array.from({ length: identity.pages }, (_, page) => ({ page, at })), completed_at: at }
}
const stars = (books: KidsBookReceipt[]) => { const data = input(); data.books = books; return projectKidsRewards(data, now) }

describe('R10 book stars count only the first finish', () => {
  it('the rule starts after today so no star already shown is recounted', () => {
    expect(FIRST_READ_STARS_FROM > '2026-12-25').toBe(true)
  })
  it('reread on the same day gives no extra star', () => {
    const state = stars([book(0, '2026-12-26T01:00:00Z', 'a'), book(0, '2026-12-26T02:00:00Z', 'b')])
    expect(state.earnedStars).toBe(1)
    expect(state.report.bookReadCounts).toEqual({ 'sun-moon': 2 })
  })
  it('reread on a later day gives no star but still counts as reading', () => {
    const state = stars([book(0, '2026-12-26T01:00:00Z', 'a'), book(0, '2026-12-27T01:00:00Z', 'b'), book(0, '2026-12-28T01:00:00Z', 'c')])
    expect(state.earnedStars).toBe(1)
    expect(state.report.bookReadCounts).toEqual({ 'sun-moon': 3 })
    expect(state.report.today.finishedBooks).toBe(1)
  })
  it('two different books each give one star', () => {
    const a = book(1, '2026-12-26T01:00:00Z', 'a'), b = book(5, '2026-12-26T01:00:00Z', 'b')
    expect(a.book_id).not.toBe(b.book_id)
    expect(stars([a, b]).earnedStars).toBe(2)
    expect(stars([a, b, book(1, '2026-12-27T01:00:00Z', 'c'), book(5, '2026-12-27T01:00:00Z', 'd')]).earnedStars).toBe(2)
  })
  it('the reward from rereads is zero, whatever the receipt order', () => {
    const first = [book(1, '2026-12-26T01:00:00Z', 'a'), book(5, '2026-12-26T02:00:00Z', 'b')]
    const rereads = [book(1, '2026-12-27T01:00:00Z', 'c'), book(5, '2026-12-27T01:00:00Z', 'd'), book(1, '2026-12-28T01:00:00Z', 'e')]
    expect(bookStars([...first, ...rereads]) - bookStars(first)).toBe(0)
    expect(bookStars([...rereads, ...first].reverse())).toBe(bookStars(first))
    // unfinished opens never count
    expect(bookStars([{ ...book(1, '2026-12-26T01:00:00Z', 'x'), completed_at: null }])).toBe(0)
  })
  it('a book already finished before the rule start gives no new star after it', () => {
    expect(bookStars([book(0, '2026-12-20T01:00:00Z', 'a'), book(0, '2026-12-26T01:00:00Z', 'b')])).toBe(1)
  })
  it('keeps stars already given: reads before the rule start keep the old one-per-book-per-day count', () => {
    const past = [book(0, '2026-12-01T01:00:00Z', 'a'), book(0, '2026-12-01T05:00:00Z', 'b'), book(0, '2026-12-02T01:00:00Z', 'c'), book(1, '2026-12-03T01:00:00Z', 'd')]
    expect(bookStars(past)).toBe(3)
    // a purchase paid with those past stars stays valid
    const data = input(); data.books = past; data.purchases = [{ item_id: 'shell-seat', price: 3, purchased_at: '2026-12-04T01:00:00Z' }]
    expect(projectKidsRewards(data, now)).toMatchObject({ earnedStars: 3, spentStars: 3, balance: 0 })
    // new reads only add, never subtract
    expect(bookStars([...past, book(0, '2026-12-26T01:00:00Z', 'e'), book(5, '2026-12-26T02:00:00Z', 'f')])).toBe(4)
  })
})

describe('R64 book completions earn no new stars (amount read is never rewarded)', () => {
  const later = new Date('2027-01-20T03:00:00Z')
  const at = (books: KidsBookReceipt[], purchases: KidsRewardInput['purchases'] = []) => { const data = input(); data.books = books; data.purchases = purchases; return projectKidsRewards(data, later) }
  it('freezes at the fixed cutover', () => { expect(BOOK_STARS_FROZEN_AT).toBe('2026-12-29T00:00:00+09:00') })
  it('a first finish at or after the cutover gives no star but stays in the reading report', () => {
    const state = at([book(1, '2026-12-28T15:00:00Z', 'a'), book(5, '2027-01-20T01:00:00Z', 'b')])
    expect(state.earnedStars).toBe(0)
    expect(state.report.bookReadCounts).toEqual({ [book(1, '2027-01-01T00:00:00Z', 'x').book_id]: 1, [book(5, '2027-01-01T00:00:00Z', 'y').book_id]: 1 })
    expect(state.report.today.finishedBooks).toBe(1)
  })
  it('one second before the cutover still counts; balances from before never drop', () => {
    const past = [book(0, '2026-12-01T01:00:00Z', 'a'), book(0, '2026-12-02T01:00:00Z', 'b'), book(1, '2026-12-28T14:59:59Z', 'c')]
    expect(bookStars(past)).toBe(3)
    const more = [...past, book(5, '2026-12-29T01:00:00Z', 'd'), book(6, '2027-01-10T01:00:00Z', 'e'), book(0, '2027-01-11T01:00:00Z', 'f')]
    expect(bookStars(more)).toBe(3)
    expect(at(more, [{ item_id: 'shell-seat', price: 3, purchased_at: '2026-12-28T01:00:00Z' }])).toMatchObject({ earnedStars: 3, spentStars: 3, balance: 0 })
  })
})

describe('R10 coins and the stair ignore guide rereads', () => {
  const row = (readAt: string, reread: boolean): GuideMomentsRow => ({ childId: 'c', bookId: 'b1', readAt,
    moments: { ...emptyMoments(1), check: { method: 'tap', firstResponse: ['cat'], correct: true, assisted: false, independent: true, unseen: true, island: 3 }, sayOne: 'heard', reread } })
  it('a reread adds no coin and no stair evidence', () => {
    const first = [row('2026-12-26T01:00:00Z', false)]
    const withReread = [...first, row('2026-12-26T01:00:00Z', true), row('2026-12-27T01:00:00Z', true)]
    expect(guideGrowthReceipts(withReread)).toEqual(guideGrowthReceipts(first))
    const coins = (rows: GuideMomentsRow[]) => coinsEarned(computeGrowth(guideGrowthReceipts(rows), [], now))
    expect(coins(withReread)).toEqual(coins(first))
    expect(independentStair(guideGrowthReceipts(withReread))).toEqual(independentStair(guideGrowthReceipts(first)))
  })
})
