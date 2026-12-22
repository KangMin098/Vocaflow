// apps/web/src/lib/play-content/__tests__/more-books.test.ts
import { describe, expect, it } from 'vitest'
import { moreBookRank, pickMoreBooks, seriesStep } from '../more-books'
import type { TodayBook } from '../book-reads'

const now = new Date('2026-12-21T00:00:00Z')
const book = (id: string, text: string, over: Partial<TodayBook> = {}): TodayBook => ({ id, title: id, level: 5, cover: '', pages: [{ image: '', imageAlt: '', text, audio: '' }], questions: [], ...over })
// 기능어(the·is·a) 밖 낱말: cat·dog·run — learned 에 모두 있으면 100%, 하나 빠지면 아래로.
const easy = 'The cat is a cat. The dog can run.'
const learned = ['cat', 'dog', 'run']

describe('한 권 더 고르기', () => {
  it('98% 미만은 빼고, 읽은 책·방금 읽은 책도 뺀다', () => {
    const books = [book('a', easy), book('b', easy), book('hard', 'The zebra jumps.'), book('read', easy), book('today', easy)]
    const picks = pickMoreBooks(books, { learnedWords: learned, readBookIds: ['read'], after: { id: 'today', level: 5 }, now })
    expect(picks.map(p => p.book.id)).toEqual(['a', 'b'])
    expect(picks[0].mode).toBe('alone')
    expect(picks[0].independentEligible).toBe(true)
  })
  it('세 권까지, 같은 묶음 먼저, 그다음 같은 단계', () => {
    const books = [book('a', easy, { level: 4 }), book('b', easy), book('c', easy, { series: { id: 'hero:pip', order: 2 } }), book('d', easy, { level: 6 }), book('e', easy)]
    const picks = pickMoreBooks(books, { learnedWords: learned, readBookIds: [], after: { id: 'x', level: 5, series: { id: 'hero:pip', order: 1 } }, now })
    expect(picks.map(p => p.book.id)).toEqual(['c', 'b', 'e'])
  })
  it('묶음이 없으면 같은 글쓴이·같은 단계로 대신', () => {
    expect(moreBookRank({ id: 'a', level: 5, author: 'Ann' }, { id: 'x', level: 5, author: 'ann ' })).toBe(1)
    expect(moreBookRank({ id: 'a', level: 4, author: 'Ann' }, { id: 'x', level: 5, author: 'Ann' })).toBe(3)
    expect(moreBookRank({ id: 'a', level: 5, author: 'Bo' }, { id: 'x', level: 5, author: 'Ann' })).toBe(2)
    // 묶음이 있는 책 뒤에는 글쓴이가 같아도 묶음이 달라 1순위가 아니다
    expect(moreBookRank({ id: 'a', level: 5, author: 'Ann', series: { id: 'theme:q', order: 1 } }, { id: 'x', level: 5, author: 'Ann', series: { id: 'theme:p', order: 1 } })).toBe(2)
  })
  it('책갈피 책이 맨 앞', () => {
    const books = [book('a', easy, { series: { id: 'theme:p', order: 2 } }), book('mark', easy, { level: 3 })]
    const picks = pickMoreBooks(books, { learnedWords: learned, readBookIds: [], after: { id: 'x', level: 5, series: { id: 'theme:p', order: 1 } }, bookmarkId: 'mark', now })
    expect(picks[0].book.id).toBe('mark')
    expect(picks[0].mode).toBe('together')
  })
  it('섬 1~2 아이는 그림 책(읽어 주기)만 — 같은 구간 · 적합도 바닥(80%)을 지난 책만(5차 §1)', () => {
    const books = [
      book('p', easy, { level: 2, pictureLed: true }),
      book('zero', 'The zebra jumps.', { level: 2, pictureLed: true }),
      book('ga', easy, { level: 1, pictureLed: true }),
      book('q', easy, { level: 2 }),
    ]
    const picks = pickMoreBooks(books, { learnedWords: learned, readBookIds: [], after: null, island: 2, now })
    expect(picks.map(p => [p.book.id, p.mode, p.independentEligible])).toEqual([['p', 'aloud', false]])
    // 아는 낱말이 없으면(0%) 읽어 줄 책도 없다 — 대체로 맞지 않는 책을 내지 않는다
    expect(pickMoreBooks(books, { learnedWords: [], readBookIds: [], after: null, island: 2, now })).toEqual([])
  })
  it('섬 3 아이에게 구간 다(단계 4~5) 책은 98%여도 내지 않는다', () => {
    const books = [book('na', easy, { level: 3 }), book('da', easy, { level: 5 })]
    expect(pickMoreBooks(books, { learnedWords: learned, readBookIds: [], after: null, island: 3, now }).map(p => p.book.id)).toEqual(['na'])
  })
  it('같은 묶음 안에서는 바로 다음 차례부터, 앞 차례는 뒤로(계약 판 8 §22)', () => {
    const s = (order: number) => ({ series: { id: 'hero:pip', order } })
    const books = [book('p1', easy, s(1)), book('p4', easy, s(4)), book('p3', easy, s(3)), book('other', easy, { series: { id: 'hero:bo', order: 3 } })]
    const picks = pickMoreBooks(books, { learnedWords: learned, readBookIds: [], after: { id: 'p2', level: 5, series: { id: 'hero:pip', order: 2 } }, now })
    expect(picks.map(p => p.book.id)).toEqual(['p3', 'p4', 'p1'])
    expect(seriesStep({ series: { id: 'hero:pip', order: 3 } }, { id: 'p2', level: 5, series: { id: 'hero:pip', order: 2 } })).toBe(1)
    expect(seriesStep({}, { id: 'p2', level: 5, series: { id: 'hero:pip', order: 2 } })).toBe(Number.MAX_SAFE_INTEGER)
  })
  it('후보가 없으면 빈 목록', () => {
    expect(pickMoreBooks([], { learnedWords: [], readBookIds: [], after: null, now })).toEqual([])
  })
})
