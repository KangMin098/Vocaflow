// apps/web/src/lib/play-content/reading-amount.ts
/**
 * 읽은 양·들은 양(PLAY_METHOD_ALIGNMENT_DESIGN §3.4) — 순수 함수. 기록은 play_book_reads 의 way·source·word_count·listened_seconds·page_count·quick_pages.
 * - 읽은 책: 끝까지 넘긴 책을 방식(혼자·같이·읽어 주기)으로 나눠 센다. 듣기만(way='listen')은 책 수에 넣지 않는다.
 * - 읽은 낱말: 본문 낱말 수 × 끝까지 읽은 횟수. 혼자 읽기·같이 읽기만.
 * - 같은 책은 하루(한국 날짜) 한 번까지. 쪽당 2초 미만인 쪽이 절반 이상이면 읽은 책으로 세지 않는다.
 * - 들은 시간: 읽어 주기와 듣기만의 낭독 길이 합.
 * 이 값은 계단·금화·별 조건에 쓰지 않는다(화면과 보호자 리포트에만).
 * 시각은 기록 값(at)과 주입한 now 로만 다룬다.
 */
import type { TodayBook, TodayBookMode } from './book-reads'
import { normalizeQuotes } from './word-tokens'

export type ReadWay = 'alone' | 'together' | 'aloud' | 'listen'
export type ReadSource = 'today' | 'more' | 'shelf' | 'listen-only'
export const READ_WAYS: readonly ReadWay[] = ['alone', 'together', 'aloud', 'listen']
export const READ_SOURCES: readonly ReadSource[] = ['today', 'more', 'shelf', 'listen-only']

/** 쪽 하나에 이보다 짧게 머물면 「빨리 넘긴 쪽」. */
export const QUICK_PAGE_SECONDS = 2
/** DB CHECK 와 같은 상한(word_count 0..100000 · listened_seconds 0..7200 · page_count 0..500). */
export const READING_LIMITS = { wordCount: 100000, listenedSeconds: 7200, pageCount: 500 } as const
/** 아이 화면 Read 가지의 이정표 — 지나간 것만 보인다(남은 수는 보이지 않는다). */
export const READ_WORD_MILESTONES: readonly number[] = [1000, 5000, 10000, 30000, 50000, 100000]

/** 읽은 양 계산에 필요한 기록 한 건(BookReadRecord 의 부분). way 가 없으면 옛 기록 — mode 로 짐작한다. */
export interface ReadingRecord {
  bookId: string
  at: string
  mode: 'alone' | 'aloud'
  way?: ReadWay
  source?: ReadSource
  wordCount?: number
  listenedSeconds?: number
  pageCount?: number
  quickPages?: number
}

export interface ReadingTotals {
  /** 읽은 책(같은 책 하루 한 번, 빨리 넘긴 책·듣기만 제외) — 처음 읽은 날만(12차: 다시 읽기는 rereads) */
  books: number
  /** 다시 읽은 책(12차): 앞선 날에 이미 읽은 책을 다른 날 다시 읽은 것(같은 책 하루 한 번). 읽은 책·방식·읽은 낱말·이정표에 넣지 않는다. */
  rereads: number
  byWay: Record<'alone' | 'together' | 'aloud', number>
  /** 읽은 낱말(혼자·같이만) */
  words: number
  /** 들은 시간(초) */
  listenedSeconds: number
}

const clampInt = (value: number, max: number) => Math.min(max, Math.max(0, Math.round(value)))

/**
 * 쪽 넘김 시각(ms) → 쪽마다 머문 초. turns[0] = 첫 쪽을 펼친 때, turns[i] = i 번째 쪽으로 넘어간 때, 마지막 = 끝낸 때.
 * 뒤로 간 시각(시계 어긋남)은 0초로 본다.
 */
export function pageDwellSeconds(turns: readonly number[]): number[] {
  const out: number[] = []
  for (let i = 1; i < turns.length; i++) out.push(Math.max(0, (turns[i] - turns[i - 1]) / 1000))
  return out
}

/** 빨리 넘긴 쪽 수(2초 미만). 숫자가 아닌 값은 빠른 쪽으로 본다(재지 못한 쪽을 믿지 않는다). */
export function countQuickPages(pageSeconds: readonly number[]): number {
  return pageSeconds.filter(seconds => !Number.isFinite(seconds) || seconds < QUICK_PAGE_SECONDS).length
}

/** 쪽당 2초 미만인 쪽이 절반 이상이면 읽은 책으로 세지 않는다. 쪽 수를 모르면(옛 기록) 센다. */
export function isSkimmed(pageCount: number | undefined, quickPages: number | undefined): boolean {
  if (pageCount === undefined || quickPages === undefined || pageCount <= 0) return false
  return quickPages * 2 >= pageCount
}

/**
 * 클라이언트가 보낸 쪽별 체류 초 → 저장 값. 쪽 수는 서버가 아는 책 쪽 수, 길이가 다르면 모자란 쪽은 빠른 쪽으로 친다.
 * 체류 값이 아예 없으면 quickPages = pageCount(모두 빠름 — 재지 못한 완독을 읽은 책으로 세지 않는다).
 */
export function dwellSummary(pageCount: number, pageSeconds: readonly unknown[] | undefined): { pageCount: number; quickPages: number } {
  const count = clampInt(pageCount, READING_LIMITS.pageCount)
  const seconds = Array.isArray(pageSeconds) ? pageSeconds.slice(0, count).map(value => typeof value === 'number' ? value : NaN) : []
  const quick = countQuickPages(seconds) + Math.max(0, count - seconds.length)
  return { pageCount: count, quickPages: Math.min(count, quick) }
}

/**
 * 본문 낱말 수: 꾸러미 값(계약 판 8 §21 word_count — 판권·제목 쪽을 뺀 두 셈 일치 값)이 있으면 그것, 없으면 쪽 글에서 센다(영어 낱말 토큰).
 * 꾸러미 값 0 은 글 없는 책(그림 설명은 세지 않는다)이라 그대로 0 — 쪽 글(그림 설명)로 다시 세지 않는다.
 */
export function bookWordCount(book: Pick<TodayBook, 'pages'> & { wordCount?: number }): number {
  if (typeof book.wordCount === 'number' && Number.isInteger(book.wordCount) && book.wordCount >= 0) return Math.min(READING_LIMITS.wordCount, book.wordCount)
  let total = 0
  // 읽기 양(겉 낱말 수) — 줄임꼴은 한 낱말(don’t = 1). 서버 play_record_book_read(17차)처럼 굽은 따옴표만 곧은 ' 로 바꾼 뒤 센다.
  for (const page of book.pages) total += (normalizeQuotes(page.text).match(/[A-Za-z]+(?:'[A-Za-z]+)?/g) ?? []).length
  return Math.min(READING_LIMITS.wordCount, total)
}

/** 이야기 낭독 길이(초): 문장마다 이야기 소리(없으면 또렷한 소리). 문장 소리가 없는 쪽이 하나라도 있으면 null(재지 않음). */
export function bookStorySeconds(book: Pick<TodayBook, 'pages'>): number | null {
  let total = 0
  for (const page of book.pages) {
    if (!page.voice?.length) return null
    for (const sentence of page.voice) {
      const clip = sentence.story ?? sentence.clear
      if (!clip || !Number.isFinite(clip.seconds) || clip.seconds < 0) return null
      total += clip.seconds
    }
  }
  return clampInt(total, READING_LIMITS.listenedSeconds)
}

const WAY_RANK: Record<'alone' | 'together' | 'aloud', number> = { aloud: 0, together: 1, alone: 2 }
const ISLAND_BASE = (level: number): 'alone' | 'together' | 'aloud' => level <= 2 ? 'aloud' : level <= 4 ? 'together' : 'alone'

/** 아이가 끝낸 방식 → 기록 방식. 섬 기본보다 어려운 방식(클라이언트 조작)은 섬 기본으로 내린다. */
export function clampWay(used: TodayBookMode, level: number): 'alone' | 'together' | 'aloud' {
  const base = ISLAND_BASE(level)
  return WAY_RANK[used] <= WAY_RANK[base] ? used : base
}

/** 기록 방식. 옛 기록(way 없음)은 mode 로: alone → 혼자, aloud → 읽어 주기(같이 읽기와 구분할 수 없어 낱말로 세지 않는다). */
export function wayOf(record: Pick<ReadingRecord, 'way' | 'mode'>): ReadWay {
  return record.way ?? (record.mode === 'alone' ? 'alone' : 'aloud')
}

const kstDay = (at: string) => new Date(Date.parse(at) + 9 * 3600000).toISOString().slice(0, 10)

/**
 * 기간 안의 읽은 양. included 는 기록 시각(at)으로 기간을 고른다.
 * 같은 책은 하루 한 번 — 그날 가장 혼자에 가까운 방식 한 건만 책·낱말로 센다. 들은 시간은 빨리 넘기지 않은 기록마다 더한다.
 * 앞선 날에 읽은 책을 다시 읽은 날은 rereads 로만 센다(12차 — 읽은 책·방식·읽은 낱말·이정표에 넣지 않는다, 들은 시간은 더한다).
 */
export function readingTotals(records: readonly ReadingRecord[], included: (at: string) => boolean = () => true): ReadingTotals {
  const totals: ReadingTotals = { books: 0, rereads: 0, byWay: { alone: 0, together: 0, aloud: 0 }, words: 0, listenedSeconds: 0 }
  // 12차: 책마다 처음 읽은 날(기간 밖 기록까지 모두 본다) — 그 뒤 날의 읽기는 다시 읽기.
  const firstDay = new Map<string, string>()
  for (const record of records) {
    if (!Number.isFinite(Date.parse(record.at)) || isSkimmed(record.pageCount, record.quickPages) || wayOf(record) === 'listen') continue
    const day = kstDay(record.at)
    if (!firstDay.has(record.bookId) || day < firstDay.get(record.bookId)!) firstDay.set(record.bookId, day)
  }
  const best = new Map<string, ReadingRecord>()
  for (const record of records) {
    if (!Number.isFinite(Date.parse(record.at)) || !included(record.at)) continue
    if (isSkimmed(record.pageCount, record.quickPages)) continue
    const way = wayOf(record)
    if (way === 'aloud' || way === 'listen') totals.listenedSeconds += clampInt(record.listenedSeconds ?? 0, READING_LIMITS.listenedSeconds)
    if (way === 'listen') continue
    const key = `${record.bookId}:${kstDay(record.at)}`
    const previous = best.get(key)
    if (!previous || WAY_RANK[way] > WAY_RANK[wayOf(previous) as 'alone' | 'together' | 'aloud']) best.set(key, record)
  }
  for (const record of best.values()) {
    const way = wayOf(record) as 'alone' | 'together' | 'aloud'
    if (kstDay(record.at) > firstDay.get(record.bookId)!) { totals.rereads += 1; continue }
    totals.books += 1
    totals.byWay[way] += 1
    if (way === 'alone' || way === 'together') totals.words += clampInt(record.wordCount ?? 0, READING_LIMITS.wordCount)
  }
  return totals
}

/** 지나온 이정표만(오름차순). 다음 이정표·남은 수는 돌려주지 않는다. */
export function passedMilestones(words: number): number[] {
  return READ_WORD_MILESTONES.filter(milestone => words >= milestone)
}

/** 책장 한 줄: 읽은 책으로 센 기록의 책 id, 최근 순, 중복 없이. 듣기만·빨리 넘긴 책은 꽂지 않는다. */
export function readShelfIds(records: readonly ReadingRecord[], limit = 12): string[] {
  const out: string[] = []
  for (const record of [...records].filter(r => Number.isFinite(Date.parse(r.at))).sort((a, b) => b.at.localeCompare(a.at))) {
    if (wayOf(record) === 'listen' || isSkimmed(record.pageCount, record.quickPages) || out.includes(record.bookId)) continue
    out.push(record.bookId)
    if (out.length >= limit) break
  }
  return out
}

/** 한국 날짜 from~to(포함) 기간 고르기. */
export function kstRange(from: string, to: string): (at: string) => boolean {
  return at => { const day = kstDay(at); return day >= from && day <= to }
}

/** 보호자 리포트용: 기간의 읽은 양과 그 앞 같은 길이 기간의 읽은 양. 혼자 읽은 비율(0~1, 책이 없으면 null). */
export interface ReadingWeek { week: ReadingTotals; before: ReadingTotals; /** 리포트 주 다음 월요일~오늘(이번 주 지금까지). 오늘을 모르면 없다. */ now?: ReadingTotals }
export function aloneShare(totals: ReadingTotals): number | null {
  return totals.books > 0 ? totals.byWay.alone / totals.books : null
}

/** 하루 전 날짜(YYYY-MM-DD, 한국 날짜 문자열 산술). */
export function shiftDay(day: string, days: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10)
}

export function readingWeek(records: readonly ReadingRecord[], from: string, to: string, today?: string): ReadingWeek {
  const out: ReadingWeek = { week: readingTotals(records, kstRange(from, to)), before: readingTotals(records, kstRange(shiftDay(from, -7), shiftDay(to, -7))) }
  // 이번 주 지금까지(5차 §3) — 첫 주에도 읽은 양이 보이게. 리포트 주 바로 다음 날부터 오늘까지.
  if (today && today > to) out.now = readingTotals(records, kstRange(shiftDay(to, 1), today))
  return out
}

/** 이 기록이 하루 순서의 「오늘의 책」 완독인가(옛 기록은 모두 오늘의 책). 한 권 더·다시 읽기·듣기만은 아니다. */
export function isTodayBookRead(record: Pick<ReadingRecord, 'source'>): boolean {
  return record.source === undefined || record.source === 'today'
}

/**
 * 쪽 넘김 시각을 모으는 시계(리더가 쪽을 펼칠 때마다 at(page)). 쪽마다 머문 초를 더한다 — 앞뒤로 오가도 그 쪽에 머문 시간만 쌓인다.
 * 한 번도 펼치지 않은 쪽은 0초(빠른 쪽). now 는 주입한다(밀리초).
 */
export interface PageClock { at(page: number): void; finish(): number[] }
export function createPageClock(pageCount: number, now: () => number): PageClock {
  const seconds = Array.from({ length: Math.max(0, pageCount) }, () => 0)
  let current: { page: number; since: number } | null = null
  const settle = () => {
    if (!current) return
    const elapsed = Math.max(0, now() - current.since) / 1000
    if (current.page >= 0 && current.page < seconds.length) seconds[current.page] += elapsed
  }
  return {
    at(page) {
      if (current?.page === page) return
      settle()
      current = { page, since: now() }
    },
    finish() {
      settle()
      current = null
      return seconds.map(value => Math.round(value * 10) / 10)
    },
  }
}
