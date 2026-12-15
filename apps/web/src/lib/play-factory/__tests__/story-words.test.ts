// apps/web/src/lib/play-factory/__tests__/story-words.test.ts
import { describe, expect, it } from 'vitest'

import { bookFrequencyOf, buildStoryWordBench, dictionaryCandidates, wordClipIds } from '../story-words'

describe('story word bench (W2)', () => {
  const pages = ['Cube Cat has a cone.', 'Gappu sees a pyramid. A pyramid!', 'I read a book.']
  const corpus = [{ tokens: ['cone', 'pyramid'] }, { tokens: ['cone'] }, { tokens: ['cone', 'read', 'book'] }]
  const base = {
    book: { id: 'b1', pages },
    bookFrequency: bookFrequencyOf(corpus),
    bookInCorpus: true,
    dictionary: new Map([['cone', { kidSafe: null }], ['pyramid', { kidSafe: true }], ['have', { kidSafe: true }], ['read', { kidSafe: true }], ['book', { kidSafe: true }], ['cube', { kidSafe: false }]]),
    gated: new Set(['book']),
    island: 1,
    names: new Set(['gappu']),
  }
  it('lists new words in page order with gate, frequency and clip/crop slots', () => {
    const b = buildStoryWordBench(base)
    const by = Object.fromEntries(b.rows.map((r) => [r.word, r]))
    expect(Object.keys(by)).not.toContain('cat') // island word
    expect(Object.keys(by)).not.toContain('gappu') // listed name
    expect(b.names).toEqual(['gappu'])
    expect(by.cone).toMatchObject({ firstPage: 1, otherBooks: 2, inDictionary: true, gate: 'needs_kid_safe', crop: { page: 1, status: 'missing' } })
    expect(by.pyramid).toMatchObject({ firstPage: 2, timesInBook: 2, otherBooks: 0, gate: 'ready' })
    expect(by.cube.gate).toBe('not_kid_safe')
    expect(by.book.gate).toBe('passed')
    expect(by.read.readThisWay).toBe(true)
    expect(by.cone.readThisWay).toBe(false)
    expect(by.cone.clips).toEqual([{ id: 'word/cone', status: 'missing' }, { id: 'word/cone@b1', status: 'missing' }])
    expect(b.counts.ready).toBeGreaterThanOrEqual(2)
  })
  it('without names the character name is a new word with no dictionary', () => {
    const b = buildStoryWordBench({ ...base, names: undefined })
    expect(b.rows.find((r) => r.word === 'gappu')?.gate).toBe('no_dictionary')
  })
  it('marks present clips and helpers', () => {
    const b = buildStoryWordBench({ ...base, existingClips: new Set(['word/cone']) })
    expect(b.rows.find((r) => r.word === 'cone')!.clips[0].status).toBe('present')
    expect(wordClipIds('tongue', 'x')).toEqual(['word/tongue', 'word/tongue@x'])
    expect(dictionaryCandidates('ties')).toContain('tie')
    expect(dictionaryCandidates('is')).toEqual(['is'])
  })
})
