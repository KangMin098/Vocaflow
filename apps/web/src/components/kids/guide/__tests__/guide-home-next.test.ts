// apps/web/src/components/kids/guide/__tests__/guide-home-next.test.ts
import { describe, expect, it } from 'vitest'
import { nextGuideBook, shelfBooks } from '../GuideHomeShelf'
import { normalizeSearch, shelfMatch } from '../reader-modes'
import type { GuideBook } from '../guide-types'

const book = (id: string) => ({ id, guide: {} }) as unknown as GuideBook

describe('nextGuideBook · shelfBooks (N2 — 책 읽기 기록에서)', () => {
  it('skips every finished book, however many (the 8th book no longer comes back)', () => {
    const books = Array.from({ length: 10 }, (_, i) => book(`b${i}`))
    const read = books.slice(0, 9).map(b => b.id)
    expect(nextGuideBook(books, read)?.id).toBe('b9')
    expect(nextGuideBook(books, books.map(b => b.id))).toBeNull()
  })
  it('shelf lists finished books in recent-read order and drops books no longer readable', () => {
    const books = ['a', 'b', 'c'].map(book)
    expect(shelfBooks(books, ['c', 'gone', 'a']).map(b => b.id)).toEqual(['c', 'a'])
  })
})

describe('finished shelf search', () => {
  const story = { ...book('a'), title: 'A Quiet Day', pages: [
    { image: '', imageAlt: '', audio: null, text: 'He sleeps.' },
    { image: '', imageAlt: '', audio: null, text: 'Where’s   Pip? Where’s Pip now?' },
  ] }
  it('counts matching sentences with the reader’s apostrophe and whitespace rules', () => {
    expect(shelfMatch(story, normalizeSearch("WHERE'S pip"))).toEqual({ page: 1, count: 2, example: 'Where’s Pip?' })
  })
  it('does not stitch words across sentence boundaries or open a sentence for a title alone', () => {
    expect(shelfMatch(story, "pip? where")).toBeNull()
    expect(shelfMatch(story, 'quiet')).toEqual({ page: -1, count: 0, example: '' })
  })
})
