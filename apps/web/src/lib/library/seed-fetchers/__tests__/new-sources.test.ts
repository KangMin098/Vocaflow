// apps/web/src/lib/library/seed-fetchers/__tests__/new-sources.test.ts
// 신규 plan 전용 소스(GDL·Book Dash·Bloom) — 녹화한 응답(2026-12-04)으로 파싱·라이선스 판정 확인.
// Bloom 은 OPDS 키가 없어 녹화하지 못했다 → OPDS 1.2 Atom 형식의 합성 픽스처(아래 BLOOM_OPDS)로 파서만 검증한다.

import { describe, expect, it } from 'vitest'

import { bloomLicenseLabel, createBloomFetcher, parseBloomOpds } from '../bloom'
import { BOOK_DASH_LICENSE, bookDashTags, createBookDashFetcher, type BookDashPost } from '../book-dash'
import { createGdlFetcher, GDL_BOOKS_URL, type GdlBook } from '../gdl'
import type { HttpGet } from '../http'
import { classifyLicense } from '../../sourcing/rights'
import gdlFixture from './fixtures/gdl-books-en.2026-12-04.json'
import bookDashFixture from './fixtures/book-dash-books-en.2026-12-04.json'

const json = (body: unknown, headers: Record<string, string> = {}) => ({ status: 200, text: JSON.stringify(body), headers })

describe('Global Digital Library', () => {
  it('공개 content-api 응답을 행으로 — 책별 라이선스를 그대로 넘긴다', async () => {
    const calls: string[] = []
    const get: HttpGet = async (url) => {
      calls.push(url)
      return json({ books: gdlFixture.books as unknown as GdlBook[] })
    }
    const f = createGdlFetcher(get)
    const a = await f.fetchBatch({ limit: 4 })
    const b = await f.fetchBatch({ limit: 4, offset: 4 })
    expect(calls).toEqual([GDL_BOOKS_URL]) // 전량 응답은 한 번만 받는다
    expect(a.next_offset).toBe(4)
    expect(b.next_offset).toBeNull()
    const rows = [...a.fetched, ...b.fetched]
    expect(rows).toHaveLength(gdlFixture.books.length)
    const mom = rows.find((r) => r.title === 'I Love My Mom')!
    expect(mom).toMatchObject({ source: 'gdl', source_id: 'i-love-my-mom-3', license: 'CC-BY-4.0', popularity_rank: null })
    expect(mom.cover_url).toMatch(/coverImage\.jpg$/)
    expect(mom.subjects).toContain('publisher:StoryWeaver')
    // HTML 엔티티 해제
    expect(rows.some((r) => r.title.includes('&amp;'))).toBe(false)
  })

  it('라이선스 분류 — CC BY 만 cc_by, NC·SA(소문자 슬러그 포함)는 걸러진다', async () => {
    const f = createGdlFetcher(async () => json({ books: gdlFixture.books }))
    const classes = Object.fromEntries((await f.fetchBatch({ limit: 50 })).fetched.map((r) => [r.license, classifyLicense(r.license ?? null)]))
    expect(classes).toEqual({
      'CC-BY-4.0': 'cc_by',
      'CC-BY-3.0': 'cc_by',
      'CC-BY-NC-4.0': 'cc_nc',
      'cc-by-nc-sa-4-0': 'cc_nc',
      'CC-BY-SA 4.0': 'cc_by_sa',
    })
  })

  it('HTTP 오류는 던지고 캐시하지 않는다', async () => {
    let n = 0
    const f = createGdlFetcher(async () => (++n === 1 ? { status: 503, text: '', headers: {} } : json({ books: [] })))
    await expect(f.fetchBatch({})).rejects.toThrow('gdl HTTP 503')
    await expect(f.fetchBatch({})).resolves.toMatchObject({ fetched: [] })
  })
})

describe('Book Dash', () => {
  it('English 언어 term 으로 거르고 전권 CC BY 4.0 · 주제 태그만 남긴다', async () => {
    const urls: string[] = []
    const get: HttpGet = async (url) => {
      urls.push(url)
      if (url.includes('/languages?')) return json([{ id: 621 }])
      return json(bookDashFixture as unknown as BookDashPost[], { 'x-wp-total': '214' })
    }
    const r = await createBookDashFetcher(get).fetchBatch({ limit: 3 })
    expect(urls[1]).toContain('languages=621')
    expect(r.total_available).toBe(214)
    expect(r.next_offset).toBe(3)
    const first = r.fetched[0]!
    expect(first).toMatchObject({ source: 'book_dash', title: 'Let’s Go Looking', license: BOOK_DASH_LICENSE, author: null })
    expect(first.cover_url).toMatch(/^https:\/\/bookdash\.org\/wp-content\//)
    expect(first.subjects).not.toContain('event-bd25-johannesburg-19-september-2025')
    expect(classifyLicense(first.license ?? null)).toBe('cc_by')
  })
  it('bookDashTags — 행사·제목 태그 제외', () => {
    expect(bookDashTags(['tag-animal', 'tag-event-x', 'tag-title-y', 'languages-eng'])).toEqual(['animal'])
  })
})

// OPDS 1.2 Atom 형식 합성 픽스처(키가 없어 실응답 녹화 불가 — 2026-12-04 /v1/books 는 키 안내 문구만 반환)
const BLOOM_OPDS = `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:opds="http://opds-spec.org/2010/catalog">
  <title>Bloom Library Books</title>
  <entry>
    <id>urn:bloom:book:AbC123</id>
    <title>The Hungry Goat</title>
    <author><name>Jane Doe</name></author>
    <updated>2024-05-01T00:00:00Z</updated>
    <summary>A goat eats everything.</summary>
    <dcterms:license>cc-by</dcterms:license>
    <category term="Animal Stories" />
    <link rel="http://opds-spec.org/image" href="https://bloomlibrary.org/c/AbC123.png" type="image/png" />
    <link rel="alternate" href="https://bloomlibrary.org/book/AbC123" type="text/html" />
  </entry>
  <entry>
    <id>urn:bloom:book:NoNc9</id>
    <title>Market Day &amp; More</title>
    <author><name>Sam Roe</name></author>
    <dcterms:license>cc-by-nc-sa</dcterms:license>
  </entry>
  <entry>
    <id>urn:bloom:book:Zero1</id>
    <title>Count to Ten</title>
    <link rel="license" href="https://creativecommons.org/publicdomain/zero/1.0/" />
  </entry>
</feed>`

describe('Bloom Library', () => {
  it('OPDS 파싱 — CC BY·CC0 만 통과 분류, NC·SA 는 rights.ts 가 거른다', () => {
    const rows = parseBloomOpds(BLOOM_OPDS)
    expect(rows.map((r) => [r.source_id, r.title, r.license, classifyLicense(r.license ?? null)])).toEqual([
      ['AbC123', 'The Hungry Goat', 'CC BY 4.0', 'cc_by'],
      ['NoNc9', 'Market Day & More', 'CC BY-NC-SA 4.0', 'cc_nc'],
      ['Zero1', 'Count to Ten', 'CC0', 'cc0'],
    ])
    expect(rows[0]).toMatchObject({ author: 'Jane Doe', cover_url: 'https://bloomlibrary.org/c/AbC123.png', published_year: 2024 })
    expect(rows[0]!.subjects).toContain('Animal Stories')
  })
  it('라이선스 표기 변환', () => {
    expect(bloomLicenseLabel('cc-by-nd')).toBe('CC BY-ND 4.0')
    expect(bloomLicenseLabel('https://creativecommons.org/licenses/by/4.0/')).toBe('CC BY 4.0')
    expect(bloomLicenseLabel(null)).toBeNull()
  })
  it('키가 없으면 네트워크 없이 사유와 함께 실패(plan 은 다른 소스로 진행)', async () => {
    let called = false
    const f = createBloomFetcher({ apiKey: () => undefined, get: async () => ((called = true), json({})) })
    await expect(f.fetchBatch({})).rejects.toThrow(/BLOOM_API_KEY/)
    expect(called).toBe(false)
  })
  it('키가 있으면 OPDS 를 한 번 받아 나눠 준다', async () => {
    const urls: string[] = []
    const f = createBloomFetcher({
      apiKey: () => 'me@x.org:k',
      get: async (url) => (urls.push(url), { status: 200, text: BLOOM_OPDS, headers: {} }),
    })
    const a = await f.fetchBatch({ limit: 2 })
    const b = await f.fetchBatch({ limit: 2, offset: 2 })
    expect(urls).toHaveLength(1)
    expect(urls[0]).toContain('key=me%40x.org%3Ak')
    expect([a.next_offset, b.next_offset]).toEqual([2, null])
  })
})
