// apps/web/src/lib/library/seed-fetchers/__tests__/wikinews.test.ts
import { describe, expect, it } from 'vitest'
import { cleanExtract, parsePublishedList, parseWikinewsPages, pickDiverse, publishDate, wikinewsLicense, wikinewsPageToRow } from '../wikinews'

// 2026-12-05 en.wikinews.org API 응답에서 잘라낸 고정 픽스처
const PAGES = {
  query: {
    pages: [
      {
        pageid: 3093065,
        title: 'Pope Leo XIV visits four nations in Africa',
        categories: [
          { title: 'Category:Africa' },
          { title: 'Category:April 24, 2026' },
          { title: 'Category:Archived' },
          { title: 'Category:Christianity' },
          { title: 'Category:Politics and conflicts' },
          { title: 'Category:Published' },
          { title: 'Category:Religion' },
        ],
        extract: 'Friday, April 24, 2026\n \n\nPope Leo XIV arrived by plane in Algeria on Monday, April 13.',
        lastrevid: 5024678,
        length: 4446,
      },
      { pageid: 2, title: 'Draft', categories: [{ title: 'Category:Health' }] },
    ],
  },
}

describe('wikinews', () => {
  it('reads publish date and per-item license by the Wikinews:Copyright boundaries', () => {
    expect(publishDate(['Category:April 24, 2026', 'Category:May 1, 2026'])).toBe('2026-04-24')
    expect(publishDate(['Category:Africa'])).toBeNull()
    expect(wikinewsLicense('2026-04-24').license).toBe('CC BY 4.0')
    expect(wikinewsLicense('2024-12-15').license).toBe('CC BY 2.5')
    expect(wikinewsLicense('2005-01-01').license).toBe('Public Domain')
    expect(wikinewsLicense(null).license).toBeNull()
  })

  it('builds a published row and skips unpublished pages', () => {
    const [pub, draft] = parseWikinewsPages(PAGES)
    const r = wikinewsPageToRow(pub, '2026-12-05').row!
    expect(r.genre).toBe('Politics and conflicts')
    expect(r.published_year).toBe(2026)
    expect(r.subjects).toEqual(['Africa', 'Christianity', 'Politics and conflicts', 'Religion'])
    expect(r.description).toBe('Pope Leo XIV arrived by plane in Algeria on Monday, April 13.')
    expect(r.curation_meta.license).toBe('CC BY 4.0')
    expect(r.curation_meta.content_type).toBe('article')
    expect(r.popularity_rank).toBeNull()
    expect(wikinewsPageToRow(draft, '2026-12-05').skip).toBe('not_published')
  })

  it('parses list continuation and picks topics round-robin', () => {
    const l = parsePublishedList({ continue: { cmcontinue: 'x|1' }, query: { categorymembers: [{ pageid: 1, title: 'A' }] } })
    expect(l).toEqual({ pages: [{ pageid: 1, title: 'A' }], cont: 'x|1' })
    const mk = (id: string, genre: string) => ({ ...wikinewsPageToRow(parseWikinewsPages(PAGES)[0], 'd').row!, source_id: id, genre })
    const picked = pickDiverse([mk('1', 'A'), mk('2', 'A'), mk('3', 'A'), mk('4', 'B')], 3)
    expect(picked.map((r) => r.source_id)).toEqual(['1', '4', '2'])
    expect(cleanExtract(undefined)).toBeNull()
  })
})
