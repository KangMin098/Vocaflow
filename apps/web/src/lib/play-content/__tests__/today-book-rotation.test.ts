// apps/web/src/lib/play-content/__tests__/today-book-rotation.test.ts
// 12차 — 섬 1~2 오늘의 책 차례: 읽은 책도 후보, 안 만난 책 먼저 → 가장 오래전에 만난 책, 오늘 내보인 책은 그날 그대로.
// 섬 3 이상(혼자 읽기 갈래)은 바뀌지 않는다 — 읽은 책은 빼고, 만남 기록은 보지 않는다.
import { describe, expect, it } from 'vitest'
import { pickTodayBook, type BookMeeting, type TodayBook } from '../book-reads'

const page = (text: string) => ({ image: '/p.png', imageAlt: '', text, audio: '' })
const book = (id: string, level: number, text = 'cat dog sun', extra: Partial<TodayBook> = {}): TodayBook => ({ id, title: id, level, cover: '', pictureLed: true, questions: [], pages: [page(text)], ...extra })
const learned = ['cat', 'dog', 'sun', 'big', 'run', 'red']
const now = new Date('2026-12-23T03:00:00Z') // KST 12-23 정오

describe('섬 1~2: 안 만난 책 먼저 → 가장 오래전에 만난 책', () => {
  const shelf = [book('a', 1), book('b', 1), book('c', 1)]
  const pick = (meetings: BookMeeting[], readBookIds: string[] = []) => pickTodayBook(shelf, { learnedWords: learned, readBookIds, now, island: 1, meetings })?.book.id ?? null

  it('읽은 책을 거르지 않는다 — 셋 다 읽었으면 가장 오래전에 읽은 책', () => {
    const reads = [{ bookId: 'a', at: '2026-12-20T03:00:00Z' }, { bookId: 'b', at: '2026-12-18T03:00:00Z' }, { bookId: 'c', at: '2026-12-21T03:00:00Z' }]
    expect(pick(reads, ['a', 'b', 'c'])).toBe('b')
  })
  it('안 만난 책이 있으면 그 책(앱 순서 — 미리 만나기 수 → 섬 → id)', () => {
    expect(pick([{ bookId: 'a', at: '2026-12-20T03:00:00Z' }], ['a'])).toBe('b')
    expect(pick([{ bookId: 'a', at: '2026-12-20T03:00:00Z' }, { bookId: 'b', at: '2026-12-21T03:00:00Z', shown: true }], ['a'])).toBe('c')
  })
  it('읽지 않고 지나간 날(기기의 내보인 기록)도 만남 — 다음 날 다른 책', () => {
    expect(pick([{ bookId: 'a', at: '2026-12-22T12:00:00+09:00', shown: true }])).toBe('b')
  })
  it('오늘 이미 내보인 책은 그날 그대로(다시 열어도 바뀌지 않는다)', () => {
    const meetings = [{ bookId: 'a', at: '2026-12-01T03:00:00Z' }, { bookId: 'c', at: '2026-12-23T12:00:00+09:00', shown: true }]
    expect(pick(meetings, ['a'])).toBe('c')
  })
  it('오늘 읽은 기록(한 권 더 등)은 그날 고정이 아니다 — 내보인 기록만 고정', () => {
    expect(pick([{ bookId: 'a', at: '2026-12-23T01:00:00Z' }], ['a'])).toBe('b')
  })
  it('만남 기록을 주지 않으면 읽은 책 기록(시각 모름 = 가장 오래전)으로 — 안 읽은 책 먼저, 다 읽었으면 다시', () => {
    const two = shelf.map(item => ({ ...item, level: 2 }))
    expect(pickTodayBook(two, { learnedWords: learned, readBookIds: ['a'], now, island: 2 })?.book.id).toBe('b')
    expect(pickTodayBook(two, { learnedWords: learned, readBookIds: ['a', 'b', 'c'], now, island: 2 })?.book.id).toBe('a')
  })
  it('되지 않는 책(80% 바닥 밑)은 만난 적이 없어도 내지 않는다', () => {
    const hard = book('0-hard', 1, 'zebra quilt yak')
    expect(pickTodayBook([hard, ...shelf], { learnedWords: learned, readBookIds: [], now, island: 1, meetings: [] })?.book.id).toBe('a')
    expect(pickTodayBook([hard], { learnedWords: learned, readBookIds: [], now, island: 1, meetings: [] })).toBeNull()
  })
})

describe('섬 3 이상은 바뀌지 않는다(혼자 읽기 갈래)', () => {
  const shelf = [book('n1', 3), book('n2', 3), book('d1', 5), book('d2', 5)]
  const meetings: BookMeeting[] = [{ bookId: 'n2', at: '2026-12-23T12:00:00+09:00', shown: true }, { bookId: 'd2', at: '2026-12-23T12:00:00+09:00', shown: true }]
  for (const island of [3, 5]) {
    it(`섬 ${island}: 읽은 책은 빼고, 만남 기록은 고르기를 바꾸지 않는다`, () => {
      const without = pickTodayBook(shelf, { learnedWords: learned, readBookIds: ['n1', 'd1'], now, island })
      const withMeetings = pickTodayBook(shelf, { learnedWords: learned, readBookIds: ['n1', 'd1'], now, island, meetings })
      expect(withMeetings).toEqual(without)
      expect(without?.book.id).toBe(island === 3 ? 'n2' : 'd2')
      // 모두 읽었으면 다시 내지 않는다(섬 3 구간 나: 자리 비움 · 섬 5: 같은 구간 책이 없으면 비움)
      expect(pickTodayBook(shelf.filter(item => item.level === island), { learnedWords: learned, readBookIds: shelf.map(item => item.id), now, island, meetings })).toBeNull()
    })
  }
})

describe('12권을 날마다 — 읽는 아이 · 읽지 않는 아이', () => {
  const shelf = Array.from({ length: 12 }, (_, i) => book(`w${String(i + 1).padStart(2, '0')}`, 1))
  function run(reads: boolean, days = 36) {
    const meetings: BookMeeting[] = []
    const picks: string[] = []
    for (let day = 0; day < days; day++) {
      const at = new Date(Date.parse('2026-12-01T03:00:00Z') + day * 86400000)
      const id = pickTodayBook(shelf, { learnedWords: learned, readBookIds: reads ? meetings.map(item => item.bookId) : [], now: at, island: 1, meetings })!.book.id
      // 그날 책 자리에 내보임(기기) · 읽으면 읽은 기록(서버)도
      meetings.push({ bookId: id, at: new Date(at.getTime() + 3600000).toISOString(), shown: true })
      if (reads) meetings.push({ bookId: id, at: new Date(at.getTime() + 7200000).toISOString() })
      picks.push(id)
    }
    return picks
  }
  for (const reads of [true, false]) {
    it(`${reads ? '읽는' : '읽지 않는'} 아이: 같은 책은 12일마다, 연속은 하루`, () => {
      const picks = run(reads)
      expect(picks.slice(0, 12)).toEqual(shelf.map(item => item.id))
      for (let day = 12; day < picks.length; day++) expect(picks[day]).toBe(picks[day - 12])
    })
  }
})
