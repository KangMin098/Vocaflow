// apps/web/src/lib/library/catalog/__tests__/genre-map.test.ts
import { describe, expect, it } from 'vitest'
import { aggregateGenreMap, genreMapEligible, type GenreMapCatalogRow } from '../genre-map'

function row(over: Partial<GenreMapCatalogRow> = {}): GenreMapCatalogRow {
  return {
    source: 'gutenberg', language: 'en', genre: 'Romance fiction', subjects: ['romance'],
    curation_meta: { rights: { verdict: 'pass' }, value: { audience_fit: { child: 0.1, teen: 0.8, adult: 0.6 } } },
    ...over,
  }
}

describe('genre map receivable candidates', () => {
  it('requires English, passing rights and a supported body route', () => {
    expect(genreMapEligible(row())).toBe(true)
    expect(genreMapEligible(row({ language: 'fr' }))).toBe(false)
    expect(genreMapEligible(row({ curation_meta: { rights: { verdict: 'hold' } } }))).toBe(false)
    expect(genreMapEligible(row({ source: 'scp_int' }))).toBe(false)
    expect(genreMapEligible(row({
      curation_meta: { rights: { verdict: 'pass' }, body_source: null },
    }))).toBe(false)
    expect(genreMapEligible(row({
      curation_meta: { rights: { verdict: 'pass' }, work: { primary: false } },
    }))).toBe(false)
    expect(genreMapEligible(row({
      source: 'hathitrust',
      curation_meta: { rights: { verdict: 'pass' }, body_source: { source: 'gutenberg' } },
    }))).toBe(true)
    expect(genreMapEligible(row({ source: 'librivox' }))).toBe(false)
    expect(genreMapEligible(row({
      source: 'librivox',
      curation_meta: { rights: { verdict: 'pass' }, body_source: { source: 'gutenberg' } },
    }))).toBe(true)
  })

  it('counts every matching genre only for explicitly fitted audiences and normalizes forms', () => {
    const article = row({
      source: 'simple_wikipedia',
      curation_meta: {
        content_type: 'article', rights: { verdict: 'pass' },
        value: { audience_fit: { child: 0, teen: 0.7, adult: 0.5 } },
      },
    })
    const map = aggregateGenreMap([row(), article])
    expect(map.find((x) => x.genre === 'romance' && x.audience === 'teen' && x.form === 'book')?.eligible).toBe(1)
    expect(map.find((x) => x.genre === 'romance' && x.audience === 'child' && x.form === 'book')?.eligible).toBe(0)
    expect(map.find((x) => x.genre === 'romance' && x.audience === 'teen' && x.form === 'article')?.eligible).toBe(1)
  })
})
