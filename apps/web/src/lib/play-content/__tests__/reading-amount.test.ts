// apps/web/src/lib/play-content/__tests__/reading-amount.test.ts
import { describe, expect, it } from 'vitest'
import {
  bookStorySeconds, bookWordCount, clampWay, countQuickPages, createPageClock, dwellSummary, isSkimmed, isTodayBookRead, pageDwellSeconds,
  passedMilestones, readingTotals, kstRange, readingWeek, readShelfIds, shiftDay, aloneShare, type ReadingRecord,
} from '../reading-amount'

const rec = (over: Partial<ReadingRecord>): ReadingRecord => ({ bookId: 'b1', at: '2026-12-21T01:00:00Z', mode: 'alone', way: 'alone', wordCount: 100, pageCount: 10, quickPages: 0, ...over })

describe('빨리 넘긴 쪽', () => {
  it('2초 미만만 빠른 쪽 — 2초 정각은 머문 쪽', () => {
    expect(countQuickPages([1.99, 2, 2.01, 0])).toBe(2)
    expect(countQuickPages([NaN])).toBe(1)
  })
  it('절반 이상이면 읽은 책이 아니다(경계: 정확히 절반)', () => {
    expect(isSkimmed(10, 4)).toBe(false)
    expect(isSkimmed(10, 5)).toBe(true)
    expect(isSkimmed(9, 4)).toBe(false)
    expect(isSkimmed(9, 5)).toBe(true)
    expect(isSkimmed(1, 1)).toBe(true)
    expect(isSkimmed(undefined, undefined)).toBe(false)
    expect(isSkimmed(0, 0)).toBe(false)
  })
  it('체류 값이 모자라거나 없으면 그 쪽은 빠른 쪽', () => {
    expect(dwellSummary(4, [3, 3])).toEqual({ pageCount: 4, quickPages: 2 })
    expect(dwellSummary(4, undefined)).toEqual({ pageCount: 4, quickPages: 4 })
    expect(dwellSummary(2, [3, 'x', 1])).toEqual({ pageCount: 2, quickPages: 1 })
    expect(dwellSummary(3, [5, 5, 5, 0.1, 0.1])).toEqual({ pageCount: 3, quickPages: 0 })
  })
  it('쪽 넘김 시각 → 쪽마다 초', () => {
    expect(pageDwellSeconds([0, 3000, 4500, 4000])).toEqual([3, 1.5, 0])
  })
  it('쪽 시계: 앞뒤로 오가면 그 쪽에 쌓이고, 펼치지 않은 쪽은 0', () => {
    let t = 0
    const clock = createPageClock(3, () => t)
    clock.at(0); t = 3000; clock.at(1); t = 4000; clock.at(0); t = 5000; clock.at(0); t = 6000
    expect(clock.finish()).toEqual([5, 1, 0])
  })
})

describe('읽은 양 세기', () => {
  it('읽은 낱말 = 낱말 수 × 완독, 혼자·같이만', () => {
    const totals = readingTotals([rec({ bookId: 'a', way: 'alone' }), rec({ bookId: 'b', way: 'together' }), rec({ bookId: 'c', way: 'aloud', mode: 'aloud', listenedSeconds: 60 })])
    expect(totals.words).toBe(200)
    expect(totals.books).toBe(3)
    expect(totals.byWay).toEqual({ alone: 1, together: 1, aloud: 1 })
    expect(totals.listenedSeconds).toBe(60)
  })
  it('같은 책은 하루(한국 날짜) 한 번 — 다음 날은 다시 읽은 책으로 센다(12차)', () => {
    const totals = readingTotals([
      rec({ at: '2026-12-21T00:00:00Z' }), rec({ at: '2026-12-21T14:59:00Z' }), // 한국 21일
      rec({ at: '2026-12-21T15:00:00Z' }), // 한국 22일
    ])
    expect(totals.books).toBe(1)
    expect(totals.rereads).toBe(1)
    expect(totals.words).toBe(100)
  })
  it('같은 날 같은 책은 가장 혼자에 가까운 방식 한 건', () => {
    const totals = readingTotals([rec({ way: 'aloud', mode: 'aloud', listenedSeconds: 30 }), rec({ way: 'alone', at: '2026-12-21T02:00:00Z' })])
    expect(totals.books).toBe(1)
    expect(totals.byWay.alone).toBe(1)
    expect(totals.words).toBe(100)
    expect(totals.listenedSeconds).toBe(30)
  })
  it('다시 읽기(12차): 앞선 날 읽은 책을 다른 날 다시 읽으면 rereads 로만 — 책·방식·낱말에 넣지 않고 들은 시간은 더한다', () => {
    const records = [
      rec({ at: '2026-12-10T01:00:00Z' }),
      rec({ at: '2026-12-21T01:00:00Z', way: 'aloud', mode: 'aloud', listenedSeconds: 50 }),
      rec({ at: '2026-12-21T03:00:00Z' }), // 같은 날 같은 책은 한 번
      rec({ bookId: 'b2', at: '2026-12-21T04:00:00Z' }),
      rec({ bookId: 'b2', at: '2026-12-22T04:00:00Z', source: 'shelf' }),
    ]
    const week = readingTotals(records, kstRange('2026-12-21', '2026-12-27'))
    expect(week).toEqual({ books: 1, rereads: 2, byWay: { alone: 1, together: 0, aloud: 0 }, words: 100, listenedSeconds: 50 })
    // 처음 읽은 날이 기간 안이면 그날은 읽은 책
    expect(readingTotals(records, kstRange('2026-12-10', '2026-12-10'))).toMatchObject({ books: 1, rereads: 0 })
    // 빨리 넘긴 첫 읽기는 처음 읽은 날이 아니다 — 다음 날 제대로 읽으면 그날이 처음
    expect(readingTotals([rec({ at: '2026-12-20T01:00:00Z', quickPages: 9 }), rec({ at: '2026-12-21T01:00:00Z' })])).toMatchObject({ books: 1, rereads: 0 })
    // 이정표(읽은 낱말)도 다시 읽기로 늘지 않는다
    expect(passedMilestones(readingTotals(Array.from({ length: 20 }, (_, i) => rec({ at: new Date(Date.UTC(2026, 11, 1 + i, 1)).toISOString() }))).words)).toEqual([])
  })
  it('빨리 넘긴 책은 책·낱말·들은 시간 모두 세지 않는다', () => {
    const totals = readingTotals([rec({ quickPages: 5 }), rec({ bookId: 'x', way: 'aloud', mode: 'aloud', listenedSeconds: 40, quickPages: 9 })])
    expect(totals).toEqual({ books: 0, rereads: 0, byWay: { alone: 0, together: 0, aloud: 0 }, words: 0, listenedSeconds: 0 })
  })
  it('듣기만은 책 수에 넣지 않고 들은 시간만', () => {
    const totals = readingTotals([rec({ way: 'listen', mode: 'aloud', source: 'listen-only', listenedSeconds: 120, pageCount: undefined, quickPages: undefined }), rec({ way: 'listen', mode: 'aloud', source: 'listen-only', listenedSeconds: 120, pageCount: undefined, quickPages: undefined })])
    expect(totals.books).toBe(0)
    expect(totals.words).toBe(0)
    expect(totals.listenedSeconds).toBe(240)
  })
  it('옛 기록(way 없음): alone → 혼자, aloud → 읽어 주기(낱말 없음)', () => {
    const totals = readingTotals([{ bookId: 'a', at: '2026-12-20T00:00:00Z', mode: 'alone', wordCount: 50 }, { bookId: 'b', at: '2026-12-20T00:00:00Z', mode: 'aloud', wordCount: 50 }])
    expect(totals.byWay).toEqual({ alone: 1, together: 0, aloud: 1 })
    expect(totals.words).toBe(50)
  })
  it('기간 고르기와 그 전 주', () => {
    const week = readingWeek([rec({ at: '2026-12-15T01:00:00Z' }), rec({ at: '2026-12-08T01:00:00Z', bookId: 'z' }), rec({ at: '2026-12-22T01:00:00Z' })], '2026-12-14', '2026-12-20')
    expect(week.week.books).toBe(1)
    expect(week.before.books).toBe(1)
    expect(week.now).toBeUndefined()
    // 이번 주 지금까지: 리포트 주 다음 날~오늘
    const withNow = readingWeek([rec({ at: '2026-12-22T01:00:00Z', bookId: 'n' }), rec({ at: '2026-12-15T01:00:00Z' })], '2026-12-14', '2026-12-20', '2026-12-22')
    expect(withNow.now?.books).toBe(1)
    expect(withNow.week.books).toBe(1)
    expect(shiftDay('2026-03-01', -7)).toBe('2026-02-22')
    expect(aloneShare(week.week)).toBe(1)
    expect(aloneShare(readingTotals([]))).toBeNull()
  })
})

describe('이정표·책장', () => {
  it('지나간 이정표만', () => {
    expect(passedMilestones(999)).toEqual([])
    expect(passedMilestones(1000)).toEqual([1000])
    expect(passedMilestones(30000)).toEqual([1000, 5000, 10000, 30000])
    expect(passedMilestones(100000)).toHaveLength(6)
  })
  it('책장은 최근 순·중복 없이, 듣기만·빨리 넘긴 책 제외', () => {
    expect(readShelfIds([rec({ bookId: 'a', at: '2026-12-01T00:00:00Z' }), rec({ bookId: 'b', at: '2026-12-03T00:00:00Z' }), rec({ bookId: 'a', at: '2026-12-04T00:00:00Z' }),
      rec({ bookId: 'l', way: 'listen', at: '2026-12-05T00:00:00Z' }), rec({ bookId: 's', quickPages: 10, at: '2026-12-06T00:00:00Z' })])).toEqual(['a', 'b'])
  })
})

describe('책 값(서버가 정한다)', () => {
  const pages = [{ image: '', imageAlt: '', audio: '', text: "The cat's hat. It is red!" }, { image: '', imageAlt: '', audio: '', text: 'Run, run, run.' }]
  it('낱말 수: 꾸러미 값 우선, 없으면 본문', () => {
    expect(bookWordCount({ pages })).toBe(9)
    expect(bookWordCount({ pages, wordCount: 120 })).toBe(120)
    // 읽기 양은 겉 낱말 — 줄임꼴은 한 낱말, 굽은 따옴표도 곧은 따옴표와 같다(서버 play_record_book_read 17차와 같은 수)
    expect(bookWordCount({ pages: [{ image: '', imageAlt: '', audio: '', text: 'I don’t see Pip‘s hat. Itʼs fun.' }] })).toBe(7)
    expect(bookWordCount({ pages: [{ image: '', imageAlt: '', audio: '', text: "I don't see Pip's hat. It's fun." }] })).toBe(7)
    // 계약 판 8 §21: 꾸러미 0 = 글 없는 책 — 쪽 글(그림 설명)로 다시 세지 않는다
    expect(bookWordCount({ pages, wordCount: 0 })).toBe(0)
    expect(bookWordCount({ pages, wordCount: -3 })).toBe(9)
    expect(bookWordCount({ pages, wordCount: 1.5 })).toBe(9)
  })
  it('낭독 길이: 이야기 소리, 없으면 또렷한 소리 · 문장 소리 없는 쪽이 있으면 null', () => {
    const clip = (seconds: number) => ({ url: 'https://x/a.wav', sha256: 'a', seconds })
    expect(bookStorySeconds({ pages: [{ ...pages[0], voice: [{ text: 'a', story: clip(2.4), clear: clip(3) }, { text: 'b', story: null, clear: clip(1.2) }] }] })).toBe(4)
    expect(bookStorySeconds({ pages })).toBeNull()
  })
  it('방식은 섬 기본보다 어려울 수 없다', () => {
    expect(clampWay('alone', 3)).toBe('together')
    expect(clampWay('alone', 5)).toBe('alone')
    expect(clampWay('together', 1)).toBe('aloud')
    expect(clampWay('aloud', 6)).toBe('aloud')
  })
  it('오늘의 책 완독인가: 옛 기록·today 만', () => {
    expect(isTodayBookRead({})).toBe(true)
    expect(isTodayBookRead({ source: 'today' })).toBe(true)
    expect(isTodayBookRead({ source: 'more' })).toBe(false)
    expect(isTodayBookRead({ source: 'listen-only' })).toBe(false)
  })
})
