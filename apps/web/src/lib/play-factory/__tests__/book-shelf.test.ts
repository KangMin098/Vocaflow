// apps/web/src/lib/play-factory/__tests__/book-shelf.test.ts
import { describe, expect, it } from 'vitest'
import { adaptationBlockedReason, measureBookFit, rankShelfCandidates, titleWords, type ShelfCatalogRow } from '../book-shelf'

const row = (source_id: string, title: string, sw: ShelfCatalogRow['sw']): ShelfCatalogRow => ({ source_id, title, sw })

describe('book shelf ranking', () => {
  it('matches singular and plural title words', () => {
    expect(titleWords('Too Many Cats!').has('cat')).toBe(true)
    expect(titleWords('The Red Raincoat').has('red')).toBe(true)
  })

  it('ranks word overlap above topic, prefers originals and low levels, skips out-of-range books', () => {
    const rows = [
      row('a', 'A Day at the Farm', { level: '1', categories: ['Animal Stories'], derivation: 'original', reads: 10 }),
      row('b', 'The Cat and the Dog', { level: '2', categories: [], derivation: 'derived', reads: 5 }),
      row('c', 'Cat Science', { level: '4', categories: ['Animal Stories'], derivation: 'original', reads: 9999 }),
      row('d', 'Unrelated', { level: '1', categories: ['Fiction'], derivation: 'original', reads: 9999 }),
      row('e', 'Fish Friends', { level: '5', categories: ['Animal Stories'], derivation: 'original', reads: 1, korean_editions: [{ slug: 'k', title: '물고기' }] }),
    ]
    const ranked = rankShelfCandidates({ words: ['cat', 'dog', 'fish'], topics: ['Animal Stories'] }, rows, new Map([['e', 'book-e']]))
    expect(ranked.map((c) => c.sourceId)).toEqual(['b', 'e', 'a'])
    expect(ranked[0]).toMatchObject({ wordHits: ['cat', 'dog'], bookId: null })
    expect(ranked[1]).toMatchObject({ wordHits: ['fish'], categoryHits: ['Animal Stories'], koreanEditions: 1, bookId: 'book-e' })
  })
})

describe('book fit', () => {
  const known = new Set(['rain', 'sky', 'red', 'sun', 'said'])
  it('recommends by known-token ratio and lists unknown words', () => {
    const vocab = [{ lemma: 'rain', frequency: 10 }, { lemma: 'Rain', frequency: 3 }, { lemma: 'sky', frequency: 5 }, { lemma: 'raincoat', frequency: 4 }, { lemma: 'cloud', frequency: 1 }]
    const fit = measureBookFit(vocab, known, ['rain', 'sun', 'red'], 'CC BY 4.0')
    expect(fit).toMatchObject({ tokens: 20, knownTokens: 15, knownRatio: 0.75, unitHits: ['rain'], recommend: 'play_edition', adaptationBlocked: null })
    expect(fit.unknown.map((u) => u.lemma)).toEqual(['raincoat', 'cloud'])
    expect(measureBookFit([{ lemma: 'rain', frequency: 3 }], known, [], 'CC BY 4.0').recommend).toBe('original')
    expect(measureBookFit([{ lemma: 'zebra', frequency: 3 }], known, [], 'CC BY 4.0').recommend).toBe('picture_walk')
    expect(measureBookFit([], known, [], 'CC BY 4.0').recommend).toBe('picture_walk')
  })

  it('blocks adaptation for share-alike, no-derivatives, non-commercial and unknown licenses', () => {
    expect(adaptationBlockedReason('CC BY 4.0')).toBeNull()
    expect(adaptationBlockedReason('CC BY-SA 4.0')).toMatch(/개작 배정 금지/)
    expect(adaptationBlockedReason('CC BY-ND 4.0')).toMatch(/변경 금지/)
    expect(adaptationBlockedReason('CC BY-NC 4.0')).toMatch(/비영리/)
    expect(adaptationBlockedReason(null)).toMatch(/모른다/)
    const fit = measureBookFit([{ lemma: 'zebra', frequency: 3 }], known, [], 'CC BY-SA 4.0')
    expect(fit).toMatchObject({ recommend: 'original' })
    expect(fit.adaptationBlocked).toMatch(/SA/)
  })
})
