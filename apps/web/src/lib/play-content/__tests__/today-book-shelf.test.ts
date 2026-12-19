// apps/web/src/lib/play-content/__tests__/today-book-shelf.test.ts
import { describe, expect, it } from 'vitest'
import { bundleToTodayBook, todayBookShelf, type ShelfBook, type ShelfBundleRow } from '../today-book-shelf'
import { pickTodayBook } from '../book-reads'
import spreads from '../biryani-spreads.json'

const q = (answer: string) => ({ promptAudio: '/a/q.wav', prompt: 'Which?', choices: [{ image: answer, imageAlt: 'a' }, { image: '/x/other.webp', imageAlt: 'b' }], answer })
const elements = (over: Record<string, unknown> = {}) => ({
  level: 3,
  narration: [{ page: 1, audio: '/a/p1.wav' }, { page: 2, audio: '/a/p2.wav' }],
  page_words: [{ page: 2, text: 'The cat runs.', words: ['cat'] }, { page: 1, text: 'A cat.', words: ['cat'] }],
  motto_questions: [q('/i/1.webp'), q('/i/2.webp'), q('/i/1.webp')],
  ...over,
})
const book: ShelfBook = { id: 'b1', title: 'Cat Book', illustrations: [{ idx: 1, url: '/i/2.webp', alt: 'cat running' }, { idx: 0, url: '/i/1.webp', alt: 'a cat' }] }
const row = (over: Partial<ShelfBundleRow> = {}): ShelfBundleRow => ({ book_id: 'b1', status: 'approved', elements: elements(), ...over })
const NOW = new Date('2026-12-14T00:00:00Z')

describe('reviewed V2 picture mappings', () => {
  const narration_v2 = { schema: 'vocaflow/play-narration@2', direction: {}, sentences: [] }
  it('pairs each Biryani text page with its facing illustration only for the reviewed edition', () => {
    const b = { ...book, id: spreads.bookId, illustrations: spreads.files.map((file, idx) =>
      ({ idx, url: '/art/' + file, alt: idx === 0 || idx % 2 ? 'story' : '' })) }
    const r = row({ book_id: b.id, elements: elements({ narration_v2 }) })
    expect(bundleToTodayBook(r, b)?.pages.map(p => p.image)).toEqual([b.illustrations[0].url, b.illustrations[2].url])
    b.illustrations[2].url = '/new.jpg'
    expect(bundleToTodayBook(r, b)).toBeNull()
  })
  it('binds wordless narration to reviewed scenes and refuses mismatched descriptions', () => {
    const b = { ...book, illustrations: [0, 1, 2, 3, 4].map(idx => ({ idx, url: '/art/' + idx })) }
    const scenes = [2, 3, 4].map((illustration, i) => ({ illustration, words: ['cat'], describe_en: ['A cat.', 'The cat runs.', 'The cat rests.'][i] }))
    const r = row({ elements: elements({ narration_v2,
      wordless: { version: 1, scenes, judged: { kind: 'human', at: NOW.toISOString(), images_viewed: true } },
      narration: scenes.map((_, i) => ({ page: i + 1, audio: '/a/voice.wav' })),
      page_words: scenes.map((s, i) => ({ page: i + 1, text: s.describe_en, words: s.words })),
    }) })
    expect(bundleToTodayBook(r, b)?.pages.map(p => p.image)).toEqual(['/art/2', '/art/3', '/art/4'])
    scenes[0].describe_en = 'Another cat.'
    expect(bundleToTodayBook(r, b)).toBeNull()
  })
})

describe('bundleToTodayBook', () => {
  it('carries only the matching, hash-bound sentence audio and protects early clear playback', () => {
    const clip = { url: 'https://example.org/story.wav', sha256: 'b'.repeat(64), seconds: 1, privateNote: 'hidden' }
    const s1 = { id: '1', page: 1, text: 'A cat.', story: clip, clear: { ...clip, url: 'https://example.org/clear.wav' } }
    const s2 = { ...s1, id: '2', page: 2, text: 'The cat runs.' }
    const make = (sentences: unknown[], level = 3) => bundleToTodayBook(row({ elements: elements({
      level, narration_v2: { schema: 'vocaflow/play-narration@2', direction: { note: 'private' }, sentences },
    }) }), book)
    const both = make([s1, s2])
    expect(both?.pages[0].voice?.[0].clear?.url).toBe(s1.clear.url)
    expect(JSON.stringify(both?.pages)).not.toMatch(/private|hidden/)
    expect(make([{ ...s1, text: 'Different.' }, s2])?.pages[0].voice).toBeUndefined()
    expect(make([{ ...s1, clear: null }, s2], 1)).toBeNull()
    expect(make([s1, s2], 1)?.pages[0].voice).toHaveLength(1)
  })
  it('skips textless inserts only for V2 narration page numbers', () => {
    const inserted = { ...book, illustrations: [...book.illustrations, { idx: 0.5, url: '/insert' }] }
    const v2 = { schema: 'vocaflow/play-narration@2', direction: {}, sentences: [] }
    expect(bundleToTodayBook(row({ elements: elements({ narration_v2: v2 }) }), inserted)?.pages[1].image).toBe('/i/2.webp')
    expect(bundleToTodayBook(row(), inserted)?.pages[1].image).toBe('/insert')
  })
  it('builds pages in page order with illustrations and narration', () => {
    const today = bundleToTodayBook(row(), book)!
    expect(today).toMatchObject({ id: 'b1', title: 'Cat Book', level: 3, cover: '/i/1.webp' })
    expect(today.pages.map(page => [page.image, page.text, page.audio])).toEqual([['/i/1.webp', 'A cat.', '/a/p1.wav'], ['/i/2.webp', 'The cat runs.', '/a/p2.wav']])
    expect(today.pictureLed).toBeUndefined()
  })
  it('rejects unapproved, unleveled, incomplete or picture-less bundles', () => {
    expect(bundleToTodayBook(row({ status: 'in_review' }), book)).toBeNull()
    expect(bundleToTodayBook(row({ elements: elements({ level: undefined }) }), book)).toBeNull()
    expect(bundleToTodayBook(row({ elements: elements({ narration: undefined }) }), book)).toBeNull()
    expect(bundleToTodayBook(row({ elements: elements({ motto_questions: [q('/i/1.webp')] }) }), book)).toBeNull()
    expect(bundleToTodayBook(row(), { ...book, illustrations: [book.illustrations[1]] })).toBeNull()
    expect(bundleToTodayBook(row(), undefined)).toBeNull()
  })
  it('keeps one book per id and carries the picture-led flag', () => {
    const shelf = todayBookShelf([row({ elements: elements({ level: 1, picture_led: true }) }), row()], [book])
    expect(shelf).toHaveLength(1)
    expect(shelf[0].pictureLed).toBe(true)
  })
})

describe('pickTodayBook on islands 1–2 (§8.3 picture-led)', () => {
  const shelf = todayBookShelf([row({ elements: elements({ level: 1, picture_led: true }) })], [book])
  it('gives a picture-led book read aloud with no word-ratio shortage', () => {
    expect(pickTodayBook(shelf, { learnedWords: [], readBookIds: [], now: NOW, island: 1 })).toMatchObject({ mode: 'aloud', independentEligible: false, levelShortage: false, book: { id: 'b1' } })
  })
  it('returns null (skip the slot) when no picture-led book is left', () => {
    expect(pickTodayBook(shelf, { learnedWords: [], readBookIds: ['b1'], now: NOW, island: 2 })).toBeNull()
    expect(pickTodayBook(todayBookShelf([row()], [book]), { learnedWords: [], readBookIds: [], now: NOW, island: 1 })).toBeNull()
  })
})

describe('withoutAnswers — 아이 화면으로 나가는 오늘의 책', () => {
  it('clears every question answer and keeps choices', async () => {
    const { withoutAnswers } = await import('../book-reads')
    const pick = { mode: 'aloud', book: { id: 'b', title: 't', level: 1, cover: 'c', pages: [], questions: [{ promptAudio: 'a', choices: [{ image: 'x', imageAlt: 'x' }, { image: 'y', imageAlt: 'y' }], answer: 'x' }] } } as never
    const out = withoutAnswers(pick) as { book: { questions: { answer: string; choices: unknown[] }[] } }
    expect(out.book.questions.every(q => q.answer === '')).toBe(true)
    expect(out.book.questions[0].choices).toHaveLength(2)
    expect(JSON.stringify(out)).not.toContain('"answer":"x"')
  })
})
