// apps/web/src/lib/library/seed-fetchers/__tests__/cc-nonfiction.test.ts
// inbox ⑧-5 CC BY 논픽션 수확 파서 — 실제 응답에서 잘라 만든 고정 픽스처(네트워크 없음, 시계 주입).

import { describe, expect, it } from 'vitest'
import { gvContentStats, gvPostToRow, parseGvFeedAuthors } from '../global-voices'
import { openStaxChapterToRow, openStaxLicense, parseRexSitemapChapters, titleFromSlug } from '../openstax'
import { otlBookToRow, otlLicense } from '../open-textbook-library'
import { owidLicense, owidToRow, parseOwidPage, parseOwidSitemap } from '../owid'
import { nasaPostToRow, parseVoaFeedList, parseVoaRss, voaItemToRow } from '../us-gov-news'
import { roomToReadToRow, swYear } from '../room-to-read'

const NOW = new Date('2026-12-05T09:00:00Z')

describe('global voices', () => {
  const post = {
    id: 861100,
    date: '2026-12-04T20:06:47',
    slug: 'online-and-offline-violence',
    link: 'https://globalvoices.org/2026/12/04/online-and-offline-violence/',
    title: { rendered: 'Online and offline violence are two sides of the same coin for LGBTQ+ people in Egypt' },
    excerpt: { rendered: '<p>In Egypt, LGBTQ+ people face escalating abuse</p>\n' },
    content: { rendered: '<p>One two three.</p><img src="x.jpg"><blockquote>tweet</blockquote><p>This post was originally published by UntoldMag.</p>' },
    _embedded: { 'wp:term': [[{ name: 'Egypt', taxonomy: 'category' }, { name: 'English', taxonomy: 'category' }, { name: 'West Asia &amp; North Africa', taxonomy: 'category' }]] },
  }
  it('feed authors by link', () => {
    const xml = '<item><title>T</title><link>https://globalvoices.org/a/</link><dc:creator><![CDATA[Masudul Zarif]]></dc:creator></item>'
    expect(parseGvFeedAuthors(xml).get('https://globalvoices.org/a/')).toBe('Masudul Zarif')
  })
  it('content stats flag images, quotes, partner republish', () => {
    const s = gvContentStats(post.content.rendered)
    expect(s).toMatchObject({ images: 1, blockquotes: 1, embeds: 0, partner_republish: true })
  })
  it('row', () => {
    const r = gvPostToRow(post, { rank: 1, author: 'UntoldMag', now: NOW, scope: 'latest' })
    expect(r.source_id).toBe('861100')
    expect(r.subjects).toEqual(['Egypt', 'West Asia & North Africa'])
    expect(r.curation_meta.license).toBe('CC BY 3.0')
    expect(r.curation_meta.content_type).toBe('article')
    expect(r.curation_meta.harvest.harvested_at).toBe('2026-12-05')
    expect(r.published_year).toBe(2026)
  })
})

describe('openstax', () => {
  const xml = [
    'https://openstax.org/books/astronomy-2e/pages/preface',
    'https://openstax.org/books/astronomy-2e/pages/1-introduction',
    'https://openstax.org/books/astronomy-2e/pages/1-1-the-nature-of-astronomy',
    'https://openstax.org/books/astronomy-2e/pages/1-2-the-nature-of-science',
    'https://openstax.org/books/astronomy-2e/pages/2-introduction',
    'https://openstax.org/books/astronomy-2e/pages/2-1-the-sky-above',
  ].map((u) => `<url><loc>${u}</loc></url>`).join('')
  it('chapters from sitemap', () => {
    const ch = parseRexSitemapChapters(xml, 'astronomy-2e')
    expect(ch.map((c) => c.number)).toEqual([1, 2])
    expect(ch[0]!.sections).toEqual(['The Nature of Astronomy', 'The Nature of Science'])
  })
  it('chapters whose first page is not N-introduction (Astronomy 2e thinking-ahead)', () => {
    const x = [
      'https://openstax.org/books/astronomy-2e/pages/1-introduction',
      'https://openstax.org/books/astronomy-2e/pages/1-1-the-nature-of-astronomy',
      'https://openstax.org/books/astronomy-2e/pages/2-thinking-ahead',
      'https://openstax.org/books/astronomy-2e/pages/2-1-the-sky-above',
      'https://openstax.org/books/astronomy-2e/pages/2-key-terms',
      'https://openstax.org/books/astronomy-2e/pages/3-key-terms',
      'https://openstax.org/books/astronomy-2e/pages/3-introduction',
    ].map((u) => `<url><loc>${u}</loc></url>`).join('')
    const ch = parseRexSitemapChapters(x, 'astronomy-2e')
    expect(ch.map((c) => [c.number, c.introUrl.split('/').pop()])).toEqual([
      [1, '1-introduction'],
      [2, '2-thinking-ahead'],
      [3, '3-introduction'],
    ])
  })
  it('each chapter carries its own book licence + URL (NC book stays NC, BY book stays BY)', () => {
    const ch = parseRexSitemapChapters(xml, 'astronomy-2e')[0]!
    const base = { id: 1, meta: { slug: 'b' }, title: 'B' }
    const nc = openStaxChapterToRow(
      { ...base, license_name: 'Creative Commons Attribution-NonCommercial-ShareAlike License', license_version: '4.0', license_url: 'https://creativecommons.org/licenses/by-nc-sa/4.0/' },
      ch,
      { bookRank: 1, chapterCount: 1, now: NOW, scope: 's' },
    )
    const by = openStaxChapterToRow(
      { ...base, license_name: 'Creative Commons Attribution License', license_version: '4.0', license_url: 'https://creativecommons.org/licenses/by/4.0/' },
      ch,
      { bookRank: 1, chapterCount: 1, now: NOW, scope: 's' },
    )
    expect(nc.curation_meta).toMatchObject({ license: 'CC BY-NC-SA 4.0', license_url: 'https://creativecommons.org/licenses/by-nc-sa/4.0/' })
    expect(by.curation_meta).toMatchObject({ license: 'CC BY 4.0', license_url: 'https://creativecommons.org/licenses/by/4.0/' })
  })
  it('license mapping keeps NC/SA', () => {
    expect(openStaxLicense('Creative Commons Attribution-NonCommercial-ShareAlike License', '4.0')).toBe('CC BY-NC-SA 4.0')
    expect(openStaxLicense('Creative Commons Attribution License', '4.0')).toBe('CC BY 4.0')
    expect(openStaxLicense(null, '4.0')).toBeNull()
    expect(titleFromSlug('the-sky-above')).toBe('The Sky Above')
  })
  it('chapter row id is <book>#<chapter>', () => {
    const book = {
      id: 1,
      meta: { slug: 'astronomy-2e' },
      title: 'Astronomy 2e',
      publish_date: '2022-03-03',
      license_name: 'Creative Commons Attribution License',
      license_version: '4.0',
      license_url: 'https://creativecommons.org/licenses/by/4.0/',
      book_subjects: [{ subject_name: 'Science' }],
      authors: [{ value: { name: 'Andrew Fraknoi', senior_author: true } }],
    }
    const ch = parseRexSitemapChapters(xml, 'astronomy-2e')[0]!
    const r = openStaxChapterToRow(book, ch, { bookRank: 1, chapterCount: 2, now: NOW, scope: 's' })
    expect(r.source_id).toBe('astronomy-2e#1')
    expect(r.curation_meta).toMatchObject({ content_type: 'chapter', license: 'CC BY 4.0', origin_country: 'US' })
    expect(r.author).toBe('Andrew Fraknoi')
  })
})

describe('open textbook library', () => {
  it('license + row', () => {
    expect(otlLicense('Attribution-NonCommercial-ShareAlike')).toBe('CC BY-NC-SA')
    expect(otlLicense('Free Documentation License (GNU)')).toBe('Free Documentation License (GNU)')
    const r = otlBookToRow(
      {
        id: 5,
        title: 'A First Course in Linear Algebra',
        copyright_year: 2015,
        license: 'Attribution',
        language: 'eng',
        description: 'Intro.',
        contributors: [{ contribution: 'Author', first_name: 'Robert', middle_name: 'A.', last_name: 'Beezer', corporate: false }],
        subjects: [{ name: 'Algebra', parent_subject_id: 7 }],
        rating: '4.5',
        textbook_reviews_count: 11,
        url: 'https://open.umn.edu/opentextbooks/textbooks/5',
      },
      { now: NOW, scope: 'p1' },
    )
    expect(r.author).toBe('Robert A. Beezer')
    expect(r.curation_meta.license).toBe('CC BY')
    expect(r.curation_meta.harvest.signals).toEqual({ reviews: 11, rating: 4.5 })
  })
})

describe('owid', () => {
  it('sitemap keeps top-level pages only', () => {
    const xml =
      '<url><loc>https://ourworldindata.org/search</loc></url><url><loc>https://ourworldindata.org/grapher/x</loc></url>' +
      '<url><loc>https://ourworldindata.org/wrong-about-the-world</loc><lastmod>2026-11-01</lastmod></url>'
    expect(parseOwidSitemap(xml)).toEqual([{ slug: 'wrong-about-the-world', url: 'https://ourworldindata.org/wrong-about-the-world', lastmod: '2026-11-01' }])
  })
  it('page meta + row', () => {
    const html =
      '<meta name="description" content="The majority of people believe…"/><meta property="og:title" content="Most of us are wrong about how the world has changed"/>' +
      '<meta name="citation_author" content="Max Roser"/>{"type":"article","publishedAt":"2018-07-27T17:00:00.000Z"}' +
      '<a href="https://creativecommons.org/licenses/by/4.0/">CC BY</a>'
    const p = parseOwidPage(html)
    expect(p).toMatchObject({ doc_type: 'article', authors: ['Max Roser'], published_at: '2018-07-27T17:00:00.000Z' })
    expect(owidLicense(p, html)).toBe('CC BY 4.0')
    const r = owidToRow({ slug: 'wrong-about-the-world', url: 'https://ourworldindata.org/wrong-about-the-world', lastmod: null }, p, 'CC BY 4.0', { rank: 3, now: NOW, scope: 's' })
    expect(r.published_year).toBe(2018)
    expect(r.curation_meta.excluded_parts).toContain('third-party data and charts (sources credited per chart)')
  })
})

describe('nasa / voa', () => {
  it('nasa row keeps gov-work label', () => {
    const r = nasaPostToRow(
      { id: 1069907, date: '2026-12-04T10:01:22', link: 'https://www.nasa.gov/x/', title: { rendered: 'NASA Volunteers Tracked Artemis II' }, excerpt: { rendered: '<p>As NASA prepares [&hellip;]</p>' } },
      { rank: 1, now: NOW, scope: 'latest' },
    )
    expect(r.curation_meta.license).toMatch(/^US Government work/)
    expect(r.description).toBe('As NASA prepares…')
  })
  it('voa feeds + rss', () => {
    expect(parseVoaFeedList('<a href="/api/" /><a href="/api/zbmroml-vomx-tpeqboo_" >')).toEqual([
      'https://learningenglish.voanews.com/api/',
      'https://learningenglish.voanews.com/api/zbmroml-vomx-tpeqboo_',
    ])
    const items = parseVoaRss(
      '<item><title>Everyday Grammar Video: Ramen</title><description></description><link>https://learningenglish.voanews.com/a/8008342.html</link><pubDate>Tue, 29 Apr 2025 22:05:00 +0000</pubDate><category>Everyday Grammar Video</category></item>',
    )
    const r = voaItemToRow(items[0]!, { rank: 1, now: NOW, scope: 'rss' })
    expect(r.source_id).toBe('8008342')
    expect(r.published_year).toBe(2025)
    expect(r.curation_meta.media_kind).toBe('video')
  })
})

describe('room to read', () => {
  it('row without per-item license', () => {
    expect(swYear('04-04-2019')).toBe(2019)
    const r = roomToReadToRow(
      { id: 39753, title: 'Rabbit Becomes a Chef', level: '2', slug: '39753-rabbit-becomes-a-chef', authors: [{ name: 'Magdalena  Cooper' }], illustrators: [{ name: 'Chamath Prasanga Lokuliyana' }], readsCount: 100575, likesCount: 15315 },
      { copyrightNotice: "This story 'Rabbit Becomes a Chef' has been published on StoryWeaver by Room to Read.", publishedDate: '04-04-2019', isTranslation: true },
      { rank: 1, now: NOW, scope: 'p' },
    )
    expect(r.author).toBe('Magdalena Cooper')
    expect(r.curation_meta.license).toBeNull()
    expect(r.curation_meta.harvest.signals).toEqual({ reads: 100575, likes: 15315 })
  })
})
