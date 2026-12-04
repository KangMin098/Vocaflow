// apps/web/src/lib/library/catalog/__tests__/browse.test.ts
import { describe, expect, it } from 'vitest'
import { catalogFilterQuery, fitAudiences, normalizeCatalogRow, parseCatalogFilter } from '../browse'

describe('parseCatalogFilter', () => {
  it('기본값', () => {
    const f = parseCatalogFilter(new URLSearchParams())
    expect(f).toMatchObject({ source: null, verdict: null, owned: 'all', sort: 'popularity', offset: 0, popMin: null })
  })
  it('알 수 없는 값·주입 문자를 버린다', () => {
    const f = parseCatalogFilter(
      new URLSearchParams({ source: 'evil', verdict: 'maybe', pop: '3', offset: '-5', genre: 'a,b)', q: 'x,y(%)', owned: 'zz', sort: 'drop' }),
    )
    expect(f).toMatchObject({ source: null, verdict: null, popMin: null, offset: 0, genre: null, owned: 'all', sort: 'popularity' })
    expect(f.search).toBe('x y')
  })
  it('왕복', () => {
    const qs = 'source=gutenberg&genre=adventure&audience=teen&verdict=none&pop=0.8&owned=not_owned&q=alice&sort=title&offset=30'
    expect(catalogFilterQuery(parseCatalogFilter(new URLSearchParams(qs)))).toBe(qs)
  })
})

describe('normalizeCatalogRow', () => {
  it('키가 없어도 안전', () => {
    const r = normalizeCatalogRow({ id: '1', title: 'T', source: 'gutenberg', source_id: 7, curation_meta: null })
    expect(r).toMatchObject({ sourceId: '7', appeal: null, verdict: null, popularityPct: null, knownFor: [], cautions: [], owned: false, audienceFit: null })
  })
  it('id·title 없으면 null', () => {
    expect(normalizeCatalogRow({ id: '1' })).toBeNull()
    expect(normalizeCatalogRow(null)).toBeNull()
  })
  it('value·rights·work 를 읽고 위험 링크를 버린다', () => {
    const r = normalizeCatalogRow({
      id: '1', title: 'T', source: 'gutenberg', source_id: '1', imported_to_books: false,
      source_url: 'javascript:alert(1)',
      curation_meta: {
        genre_norm: 'adventure',
        value: {
          appeal: ' 모험 ', cautions: ['폭력', 3], popularity: { pct: 1.4, raw: 9, signal: 'pg_downloads' },
          audience_fit: { child: 0.2, teen: 0.7, adult: 0.9 },
          known_for: [{ text: 'film', url: 'https://x.org' }, { text: 'bad', url: 'javascript:x' }, 'junk'],
        },
        rights: { verdict: 'hold', reasons: ['KR 미확인'], evidence_urls: ['https://e.org', 'ftp://no'] },
        work: { owned_book_id: 'b1', primary: false, alternates: [{}, {}] },
      },
    })!
    expect(r.sourceUrl).toBeNull()
    expect(r.appeal).toBe('모험')
    expect(r.cautions).toEqual(['폭력'])
    expect(r.popularityPct).toBe(1)
    expect(r.knownFor).toEqual([{ text: 'film', url: 'https://x.org' }])
    expect(r.verdict).toBe('hold')
    expect(r.rightsEvidence).toEqual(['https://e.org'])
    expect(r).toMatchObject({ owned: true, ownedBookId: 'b1', primary: false, alternates: 2, genre: 'adventure' })
    expect(fitAudiences(r.audienceFit)).toEqual(['teen', 'adult'])
  })
  it('알 수 없는 verdict 는 null, audience_fit 부분 누락은 null', () => {
    const r = normalizeCatalogRow({ id: '1', title: 'T', curation_meta: { rights: { verdict: 'ok' }, value: { audience_fit: { teen: 1 } } } })!
    expect(r.verdict).toBeNull()
    expect(r.audienceFit).toBeNull()
  })
})
