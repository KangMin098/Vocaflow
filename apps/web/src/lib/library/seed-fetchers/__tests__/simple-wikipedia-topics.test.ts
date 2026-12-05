// apps/web/src/lib/library/seed-fetchers/__tests__/simple-wikipedia-topics.test.ts
import { describe, expect, it } from 'vitest'
import { classifyTopic, harvestSimpleWikipedia, pageviewsTopUrl, parsePageviewsTop, simplePageToRow, skipTitle } from '../simple-wikipedia-topics'
import type { HttpGet } from '../http'

// 2026-12-05 Wikimedia pageviews / simple.wikipedia API 응답에서 잘라낸 고정 픽스처
const TOP = {
  items: [
    {
      articles: [
        { article: 'Main_Page', views: 261399, rank: 1 },
        { article: 'Black', views: 111703, rank: 3 },
        { article: 'List_of_European_countries', views: 81537, rank: 4 },
        { article: 'Albert_Einstein', views: 20000, rank: 40 },
      ],
    },
  ],
}
const PAGES = {
  query: {
    pages: [
      { pageid: 98, title: 'Black', categories: [{ title: 'Category:Basic English 850 words' }, { title: 'Category:Shades of black' }], revisions: [{ revid: 11091678, timestamp: '2026-12-01T03:23:31Z' }], extract: 'Black is the absence of color.' },
      {
        pageid: 2138,
        title: 'Albert Einstein',
        categories: [{ title: 'Category:1879 births' }, { title: 'Category:1955 deaths' }, { title: 'Category:German physicists' }],
        revisions: [{ revid: 11094963, timestamp: '2026-12-03T16:06:08Z' }],
        extract: 'Albert Einstein (14 March 1879 – 18 April 1955) was a German-born Jewish scientist.',
      },
    ],
  },
}

describe('simple-wikipedia-topics', () => {
  it('filters titles and classifies topics', () => {
    expect(skipTitle('Main_Page')).toBe('non_article')
    expect(skipTitle('Special:Search')).toBe('non_article')
    expect(skipTitle('List_of_European_countries')).toBe('list')
    expect(skipTitle('List_of_sex_positions')).toBe('list')
    expect(skipTitle('Sexual_intercourse')).toBe('unsuitable')
    expect(classifyTopic(['Category:1879 births', 'Category:German physicists'])).toBe('people')
    expect(classifyTopic(['Category:Planets of the Solar System'])).toBe('science')
    expect(classifyTopic(['Category:World War II'])).toBe('history')
    expect(classifyTopic(['Category:Shades of black'])).toBeNull()
    expect(classifyTopic(['Category:American pornographic film actors', 'Category:1990 births'])).toBeNull()
  })

  it('builds a row with revision attribution; no author death year for contributors', () => {
    const r = simplePageToRow(PAGES.query.pages[1], 20000, ['s'], '2026-12-05').row!
    expect(r.genre).toBe('people')
    expect(r.author).toBe('Simple English Wikipedia contributors')
    expect(r.author_death_year).toBeNull()
    expect(r.curation_meta.license).toBe('CC BY-SA 4.0')
    expect(r.curation_meta.wiki_revision_id).toBe(11094963)
    expect(r.curation_meta.subject_life_years).toEqual({ birth: 1879, death: 1955 })
    expect(String(r.curation_meta.attribution_text)).toContain('revision 11094963')
    expect(String(r.curation_meta.attribution_text)).toContain('Simple English Wikipedia contributors')
    expect(simplePageToRow(PAGES.query.pages[0], 1, [], 'd').skip).toBe('off_topic')
  })

  it('harvests top pages by pageviews (no network)', async () => {
    expect(parsePageviewsTop(TOP)).toHaveLength(4)
    const urls: string[] = []
    const get: HttpGet = async (url) => {
      urls.push(url)
      return { status: 200, text: JSON.stringify(url.startsWith('https://wikimedia.org') ? TOP : PAGES), headers: {} }
    }
    const res = await harvestSimpleWikipedia({ get, sleep: async () => {}, now: new Date('2026-12-05T00:00:00Z'), months: [{ year: 2026, month: 11 }], want: 10, maxTopicShare: 1 })
    expect(urls[0]).toBe(pageviewsTopUrl(2026, 11))
    expect(res.rows.map((r) => [r.title, r.popularity_rank])).toEqual([['Albert Einstein', 1]])
    expect(res.skips).toMatchObject({ non_article: 1, list: 1, off_topic: 1 })
  })
})
