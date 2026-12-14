// apps/web/src/components/kids/__tests__/play-monthly-collection.test.tsx
// @vitest-environment happy-dom
import { TODAY_BOOKS_FIXTURE } from '@/lib/play-content/today-books.fixture'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { kstMonthStart, monthlyCollection, pickRetellClip, sentenceFromTokens, type MonthlyCollection } from '@/app/kids/_data/monthly-collection'
import type { BookReadRecord } from '@/lib/play-content/book-reads'

vi.mock('@/app/kids/_data/monthly-collection-actions', () => ({ readMonthlyCollection: vi.fn() }))
vi.mock('@/app/kids/_data/output-confirmation-actions', () => ({ confirmPlayOutput: vi.fn(), playOutputConfirmed: vi.fn(async () => false) }))
const { PlayMonthlyCollection } = await import('../PlayMonthlyCollection')

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const NOW = new Date('2026-12-14T03:00:00Z') // 12:00 KST
const read = (over: Partial<BookReadRecord>): BookReadRecord => ({ childId: 'c', bookId: 'fixture-animals', mode: 'alone', coverage: 1, at: '2026-12-10T00:00:00Z', questionFirstResponses: [0, 1, 2].map(index => ({ index, choice: 'x', correct: true })), ...over })
const write = (tokens: unknown, at: string, correct: unknown = true, kind = 'write-frame') => ({ activity_id: `w-${at}`, response: { kind, correct, firstResponse: tokens }, created_at: at })

describe('monthly collection (pure)', () => {
  it('uses the Asia/Seoul month boundary from the injected now', () => {
    expect(kstMonthStart(new Date('2026-11-30T15:30:00Z'))).toBe('2026-11-30T15:00:00.000Z') // 12-01 00:30 KST
    expect(kstMonthStart(new Date('2026-11-30T14:59:00Z'))).toBe('2026-10-31T15:00:00.000Z') // 11-30 23:59 KST
  })
  it('keeps only this month’s independent reads, once per book, with fixture cover and title', () => {
    const result = monthlyCollection({ now: NOW, receipts: [], books: TODAY_BOOKS_FIXTURE, bookReads: [
      read({}), read({ at: '2026-12-11T00:00:00Z' }),
      read({ bookId: 'fixture-colors', at: '2026-11-30T14:59:00Z' }), // 11월(KST)
      read({ bookId: 'fixture-numbers', mode: 'aloud' }),
      read({ bookId: 'fixture-things', coverage: 0.5 }),
      read({ bookId: 'unknown-book' }),
    ] })
    expect(result.books).toEqual([{ bookId: 'fixture-animals', title: '동물 그림책', cover: '/kids/media/curriculum/animals.webp' }])
  })
  it('reconstructs sentences from first-response tokens, correct write-frame only, newest three', () => {
    expect(sentenceFromTokens(['milk', 'and', 'cake'])).toBe('Milk and cake.')
    expect(sentenceFromTokens(['I', 'like', 'bread.'])).toBe('I like bread.')
    expect(sentenceFromTokens(['<b>'])).toBeNull(); expect(sentenceFromTokens([])).toBeNull(); expect(sentenceFromTokens(null)).toBeNull()
    const result = monthlyCollection({ now: NOW, bookReads: [], receipts: [
      write(['cake', 'and', 'milk'], '2026-12-01T00:00:00Z'), write(['milk', 'and', 'cake'], '2026-12-02T00:00:00Z'),
      write(['i', 'like', 'cake'], '2026-12-03T00:00:00Z'), write(['red', 'hat'], '2026-12-04T00:00:00Z'),
      write(['milk', 'and', 'cake'], '2026-12-05T00:00:00Z'), write(['wrong'], '2026-12-06T00:00:00Z', false),
      write(['say'], '2026-12-07T00:00:00Z', true, 'say-frame'), write(['old', 'one'], '2026-11-20T00:00:00Z'),
    ] })
    expect(result.sentences).toEqual(['Milk and cake.', 'Red hat.', 'I like cake.'])
    expect(result.sayActivityIds).toEqual(['w-2026-12-07T00:00:00Z'])
  })
  it('picks the newest this-month clip from a say-* activity', () => {
    const start = Date.parse(kstMonthStart(NOW)), col = { monthStart: kstMonthStart(NOW), sayActivityIds: ['say-1'] }
    const clips = [{ id: 'a', createdAt: start + 1000, activityId: 'say-1' }, { id: 'b', createdAt: start + 5000, activityId: 'say-1' }, { id: 'c', createdAt: start + 9000, activityId: 'write-1' }, { id: 'd', createdAt: start - 1, activityId: 'say-1' }, { id: 'e', createdAt: start + 9999 }]
    expect(pickRetellClip(clips, col, NOW)?.id).toBe('b')
    expect(pickRetellClip([], col, NOW)).toBeNull()
  })
})

describe('PlayMonthlyCollection', () => {
  let host: HTMLDivElement, root: Root
  beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
  afterEach(() => { act(() => root.unmount()); host.remove() })
  const empty: MonthlyCollection = { monthStart: kstMonthStart(NOW), books: [], sentences: [], sayActivityIds: [] }
  it('shows 「아직 모인 것이 없어요」 with no numbers when nothing was collected', async () => {
    const load = vi.fn(async () => empty)
    await act(async () => root.render(<PlayMonthlyCollection childId="c" load={load} now={() => NOW} />))
    expect(load).toHaveBeenCalledWith('c')
    expect(host.querySelector('[data-monthly-empty]')?.textContent).toBe('아직 모인 것이 없어요')
  })
  it('shows covers and sentences as real objects', async () => {
    const load = vi.fn(async () => ({ ...empty, books: [{ bookId: 'fixture-animals', title: '동물 그림책', cover: '/x.webp' }], sentences: ['Milk and cake.'] }))
    await act(async () => root.render(<PlayMonthlyCollection childId="c" load={load} now={() => NOW} />))
    expect(host.querySelector('img')?.getAttribute('alt')).toBe('동물 그림책 표지')
    expect(host.querySelector('[data-monthly=sentences] li')?.textContent).toBe('Milk and cake.')
    expect(host.querySelector('[data-monthly-empty]')).toBeNull()
    expect(host.textContent).not.toMatch(/\d/)
  })
  it('reports a load failure honestly', async () => {
    await act(async () => root.render(<PlayMonthlyCollection childId="c" load={() => Promise.reject(new Error('x'))} now={() => NOW} />))
    expect(host.querySelector('[role=alert]')).not.toBeNull()
  })
})
