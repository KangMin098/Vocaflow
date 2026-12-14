// apps/web/src/lib/play-content/__tests__/book-reads.test.ts
import { describe, expect, it } from 'vitest'
import { bookCoverage, bookReadMottoEvents, createMemoryBookReads, isIndependentRead, pickTodayBook, type TodayBook } from '../book-reads'
import { createMemoryOutputConfirmations } from '../output-confirmations'
import { TODAY_BOOKS_FIXTURE } from '../today-books.fixture'
import { materialReadiness } from '../motto'

const now = new Date('2026-12-14T00:00:00Z')
const q = { promptAudio: '/a.wav', choices: [{ image: '/x.webp', imageAlt: 'x' }, { image: '/y.webp', imageAlt: 'y' }], answer: '/x.webp' }
const book = (id: string, texts: string[]): TodayBook => ({ id, title: id, level: 1, cover: '/c.webp', pages: texts.map(text => ({ image: '/p.webp', imageAlt: 'p', text, audio: '/p.wav' })), questions: [q, q, q] })
const cats = book('cats', ['The cat is big.', 'The cat can run.'])
const zoo = book('zoo', ['The zebra and the yak.', 'A big cat.'])

describe('today book picker', () => {
  it('measures coverage with learned words and function words as known', () => {
    expect(bookCoverage(cats, ['cat', 'big', 'run'], now)).toBe(1)
    expect(bookCoverage(cats, ['cat'], now)).toBeLessThan(0.95)
    expect(bookCoverage(book('p', ['Cats.']), ['cat'], now)).toBe(1)
  })
  it('picks an unread fitting book in alone mode, independent-eligible at 98%', () => {
    const pick = pickTodayBook([zoo, cats], { learnedWords: ['cat', 'big', 'run'], readBookIds: [], now })
    expect(pick).toMatchObject({ mode: 'alone', independentEligible: true, levelShortage: false })
    expect(pick!.book.id).toBe('cats')
  })
  it('skips books already read', () => {
    const pick = pickTodayBook([zoo, cats], { learnedWords: ['cat', 'big', 'run'], readBookIds: ['cats'], now })
    expect(pick!.book.id).toBe('zoo')
  })
  it('falls back to a lower-coverage book read aloud and flags level shortage', () => {
    const pick = pickTodayBook([zoo, cats], { learnedWords: [], readBookIds: [], now })
    expect(pick).toMatchObject({ mode: 'aloud', independentEligible: false, levelShortage: true })
  })
  it('returns null when every book has been read', () => {
    expect(pickTodayBook([cats], { learnedWords: [], readBookIds: ['cats'], now })).toBeNull()
  })
  it('fixture books carry today materials with real narration paths', () => {
    expect(TODAY_BOOKS_FIXTURE).toHaveLength(4)
    for (const b of TODAY_BOOKS_FIXTURE) {
      const ready = materialReadiness({ narration: b.pages.map((p, page) => ({ page, audio: p.audio })), page_words: b.pages.map((p, page) => ({ page, text: p.text, words: [] })), questions: b.questions })
      expect(ready.today).toBe(true)
      expect(b.pages.every(p => p.audio.startsWith('/kids/media/curriculum/'))).toBe(true)
    }
  })
})

describe('book reads port', () => {
  const read = (extra = {}) => ({ childId: 'c1', bookId: 'cats', mode: 'alone' as const, questionFirstResponses: [0, 1, 2].map(index => ({ index, choice: '/x.webp', correct: index !== 2 })), at: '2026-12-10T01:00:00Z', coverage: 0.99, ...extra })
  it('records and lists per child', async () => {
    const port = createMemoryBookReads()
    await port.record(read())
    await port.record(read({ childId: 'c2' }))
    expect(await port.list('c1')).toHaveLength(1)
  })
  it('rejects invalid mode and duplicate first responses', async () => {
    const port = createMemoryBookReads()
    await expect(port.record(read({ mode: 'skim' as never }))).rejects.toThrow()
    await expect(port.record(read({ questionFirstResponses: [{ index: 0, choice: 'a', correct: true }, { index: 0, choice: 'b', correct: false }] }))).rejects.toThrow()
  })
  it('counts an independent read only alone, at 98%+, 2 of 3 first responses, once per book', () => {
    expect(isIndependentRead(read())).toBe(true)
    expect(isIndependentRead(read({ mode: 'aloud' }))).toBe(false)
    expect(isIndependentRead(read({ coverage: 0.96 }))).toBe(false)
    expect(isIndependentRead(read({ questionFirstResponses: [{ index: 0, choice: 'a', correct: true }] }))).toBe(false)
    expect(bookReadMottoEvents([read(), read({ at: '2026-12-11T00:00:00Z' }), read({ bookId: 'zoo' })])).toEqual([{ skill: 'read', at: '2026-12-10T01:00:00Z' }, { skill: 'read', at: '2026-12-10T01:00:00Z' }])
  })
})

describe('output confirmations port', () => {
  it('confirms once per clip and stores no audio', async () => {
    const port = createMemoryOutputConfirmations()
    const first = await port.confirm({ childId: 'c1', clipId: 'clip-1', activityId: 'say-1', word: 'cat', at: '2026-12-10T00:00:00Z' })
    await port.confirm({ childId: 'c1', clipId: 'clip-1', activityId: 'say-1', at: '2026-12-11T00:00:00Z' })
    expect(await port.list('c1')).toEqual([first])
    expect(Object.keys(first).sort()).toEqual(['activityId', 'at', 'childId', 'clipId', 'word'])
    expect(await port.isConfirmed('c1', 'clip-1')).toBe(true)
    expect(await port.isConfirmed('c2', 'clip-1')).toBe(false)
    await expect(port.confirm({ childId: 'c1', clipId: 'bad id!', activityId: 'x', at: '2026-12-10T00:00:00Z' })).rejects.toThrow()
  })
})
