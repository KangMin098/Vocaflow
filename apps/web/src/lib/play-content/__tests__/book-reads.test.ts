// apps/web/src/lib/play-content/__tests__/book-reads.test.ts
import { describe, expect, it } from 'vitest'
import { rereadBooks, bookCoverage, bookTokens, bookReadMottoEvents, createMemoryBookReads, defaultModeForIsland, easierModes, isIndependentRead, pickTodayBook, questionCountForIsland, storedBookMode, todayBookQuestions, todayBookSlot, type TodayBook } from '../book-reads'
import { createMemoryOutputConfirmations } from '../output-confirmations'
import { TODAY_BOOKS_FIXTURE } from '../today-books.fixture'
import { materialReadiness } from '../motto'

const now = new Date('2026-12-14T00:00:00Z')
const q = { promptAudio: '/a.wav', choices: [{ image: '/x.webp', imageAlt: 'x' }, { image: '/y.webp', imageAlt: 'y' }], answer: '/x.webp' }
const book = (id: string, texts: string[], level = 5): TodayBook => ({ id, title: id, level, cover: '/c.webp', pages: texts.map(text => ({ image: '/p.webp', imageAlt: 'p', text, audio: '/p.wav' })), questions: [q, q, q] })
const cats = book('cats', ['The cat is big.', 'The cat can run.'])
const zoo = book('zoo', ['The zebra and the yak.', 'A big cat.'])

it('returns only readable finished books, newest first, without answer or guardian data', () => {
  const shelf = rereadBooks([cats, { ...zoo, guardian: TODAY_BOOKS_FIXTURE[0].guardian }, book('unread', ['Hi'])],
    ['gone', 'zoo', 'cats', 'zoo'].map(bookId => ({ bookId })))
  expect(shelf.map(item => item.id)).toEqual(['zoo', 'cats'])
  expect(Object.keys(shelf[0]).sort()).toEqual(['cover', 'id', 'level', 'pages', 'title'])
  expect(shelf[0].pages).toEqual(zoo.pages)
})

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

describe('today book modes by island (§5.2)', () => {
  it('defaults: islands 1-2 aloud, 3-4 together, 5-6 alone', () => {
    expect([1, 2, 3, 4, 5, 6].map(defaultModeForIsland)).toEqual(['aloud', 'aloud', 'together', 'together', 'alone', 'alone'])
    for (const [level, mode] of [[1, 'aloud'], [3, 'together'], [5, 'alone']] as const) {
      const pick = pickTodayBook([book('cats', ['The cat is big.', 'The cat can run.'], level)], { learnedWords: ['cat', 'big', 'run'], readBookIds: [], now })
      expect(pick).toMatchObject({ mode, independentEligible: mode === 'alone' })
    }
  })
  it('only easier modes are offered', () => {
    expect(easierModes('alone')).toEqual(['aloud', 'together', 'alone'])
    expect(easierModes('together')).toEqual(['aloud', 'together'])
    expect(easierModes('aloud')).toEqual(['aloud'])
  })
  it('switching easier than the island default records assisted; together stored as aloud', () => {
    expect(storedBookMode('alone', 5)).toBe('alone')
    expect(storedBookMode('together', 5)).toBe('aloud')
    expect(storedBookMode('aloud', 6)).toBe('aloud')
    expect(storedBookMode('together', 3)).toBe('aloud')
    expect(storedBookMode('alone', 3)).toBe('aloud')
    const read = { childId: 'c', bookId: 'b', mode: storedBookMode('together', 5), at: now.toISOString(), coverage: 1, questionFirstResponses: [0, 1, 2].map(index => ({ index, choice: 'x', correct: true })) }
    expect(isIndependentRead(read)).toBe(false)
  })
  it('question count: islands 1-2 one, 3-6 three', () => {
    expect([1, 2, 3, 6].map(questionCountForIsland)).toEqual([1, 1, 3, 3])
    expect(todayBookQuestions(book('a', ['A cat.'], 2))).toHaveLength(1)
    expect(todayBookQuestions(book('a', ['A cat.'], 4))).toHaveLength(3)
  })
})

describe('today book slot in the day order (PLAY_METHOD_ALIGNMENT §3.2)', () => {
  // KST 12-14 10:00 = 12-14T01:00Z
  const now = new Date('2026-12-14T01:00:00Z')
  const yesterday = '2026-12-13T05:00:00Z'
  const base = { bookReadAt: [] as string[], now }
  it('course-first (가·나): after the course, never pushed to the next day — any budget', () => {
    expect(todayBookSlot({ ...base, order: 'course-first' }, 'complete')).toBe('after-course')
    expect(todayBookSlot({ ...base, order: 'course-first', deferLastActivity: true }, 'complete')).toBe('after-course')
    expect(todayBookSlot({ ...base, order: 'course-first' }, 'home')).toBe('none')
  })
  it('course-first short budget: book first on home only at the last activity', () => {
    expect(todayBookSlot({ ...base, order: 'course-first', deferLastActivity: true, atLastActivity: true }, 'home')).toBe('first')
    expect(todayBookSlot({ ...base, order: 'course-first', deferLastActivity: true, atLastActivity: false }, 'home')).toBe('none')
    expect(todayBookSlot({ ...base, order: 'course-first', deferLastActivity: false, atLastActivity: true }, 'home')).toBe('none')
  })
  it('course-first: course done today or not a course day → first on home (never pushed to tomorrow)', () => {
    expect(todayBookSlot({ ...base, order: 'course-first', courseOpen: false }, 'home')).toBe('first')
    expect(todayBookSlot({ ...base, order: 'course-first', courseOpen: true }, 'home')).toBe('none')
    expect(todayBookSlot({ order: 'course-first', courseOpen: false, bookReadAt: ['2026-12-13T15:30:00Z'], now }, 'home')).toBe('none')
  })
  it('book-first (다·라): first on home, after the course when the course came first', () => {
    expect(todayBookSlot({ ...base, order: 'book-first' }, 'home')).toBe('first')
    expect(todayBookSlot({ ...base, order: 'book-first' }, 'complete')).toBe('after-course')
  })
  it('read today (KST) → none everywhere; read yesterday does not count', () => {
    for (const order of ['course-first', 'book-first'] as const) for (const place of ['home', 'complete'] as const) {
      // KST 12-14 00:30 = 12-13T15:30Z — the same KST day
      expect(todayBookSlot({ order, deferLastActivity: true, atLastActivity: true, bookReadAt: ['2026-12-13T15:30:00Z'], now }, place)).toBe('none')
    }
    // KST 12-13 23:59 — the previous KST day
    expect(todayBookSlot({ order: 'book-first', bookReadAt: [yesterday, '2026-12-13T14:59:00Z'], now }, 'home')).toBe('first')
  })
})

describe('낱말 가르기 — 굽은 따옴표(17차) · 줄임꼴 풀기', () => {
  it('don’t · I’m · Pip’s 는 곧은 따옴표와 같은 낱말로 센다 · 줄임꼴은 풀어서 센다', () => {
    const curly = bookTokens(book('curly', ['I don’t see Pip’s hat. I‘m ok. Itʼs fun.']))
    const straight = bookTokens(book('straight', ["I don't see Pip's hat. I'm ok. It's fun."]))
    expect(curly).toEqual(straight)
    // don't → do + not · I'm → i + am · It's → it + is (모두 기능어) · Pip's → pip
    expect(curly.counts["don't"]).toBeUndefined()
    expect(curly.counts.don).toBeUndefined()
    expect(curly.counts.t).toBeUndefined()
    expect(curly.counts).toEqual({ see: 1, pip: 1, hat: 1, ok: 1, fun: 1 })
    expect(curly.totalTokens).toBe(12)
  })
  it('줄임꼴은 기능어가 아니다 — 뜻 낱말 부분은 따로 판정된다', () => {
    expect(bookTokens(book('wont', ['We won’t go.'])).counts).toEqual({ will: 1, go: 1 })
    expect(bookTokens(book('lets', ['Let’s go.'])).counts).toEqual({ let: 1, us: 1, go: 1 })
  })
  it('굽은 따옴표 책: can’t 는 can + not 으로 덮인다(둘 다 기능어)', () => {
    const b = book('cant', ['I can’t run.'])
    expect(bookCoverage(b, ['run'], now)).toBe(1)
    expect(bookCoverage(b, [], now)).toBeLessThan(1)
  })
})
