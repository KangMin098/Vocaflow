// apps/web/src/lib/library/seed-fetchers/book-dash.ts
//
// Book Dash seed fetcher — 남아공 아동 그림책, 전권 CC BY 4.0(bookdash.org/about 라이선스 정책).
//   WordPress REST: GET /wp-json/wp/v2/books?languages=<English term id>&per_page&page&_embed=wp:featuredmedia
//   English 언어 term id 는 /wp-json/wp/v2/languages?slug=eng 로 찾는다(2026-12-04 = 621 · 214권).
//   목록에 저자·인기 신호가 없다 → author=null · popularity_rank=null. 정렬은 게시일 역순.
// plan 전용 — source CHECK 에 'book_dash' 가 없다(sourcing/committable.ts).

import { defaultHttpGet, getJson, stripHtml, type HttpGet } from './http'
import type { FetchBatchParams, FetchBatchResult, SeedRow, SourceFetcher, SourceOptions } from './types'

const BASE = 'https://bookdash.org/wp-json/wp/v2'
export const BOOK_DASH_LICENSE = 'CC BY 4.0'

export interface BookDashPost {
  id: number
  date: string | null
  slug: string
  link: string
  title: { rendered: string }
  excerpt?: { rendered: string } | null
  content?: { rendered: string } | null
  class_list?: string[] | null
  _embedded?: { 'wp:featuredmedia'?: Array<{ source_url?: string }> } | null
}

/** class_list 의 tag-* 중 주제 태그만(행사·제목 태그 제외) */
export function bookDashTags(classList: string[] | null | undefined): string[] {
  return (classList ?? [])
    .filter((c) => c.startsWith('tag-') && !c.startsWith('tag-event-') && !c.startsWith('tag-title-'))
    .map((c) => c.slice(4))
}

export function bookDashPostToRow(p: BookDashPost): SeedRow {
  return {
    source: 'book_dash',
    source_id: p.slug,
    title: stripHtml(p.title.rendered),
    author: null, // 크레디트는 책 페이지 HTML 에만 — 표시 문구는 'Book Dash' 로
    author_birth_year: null,
    author_death_year: null,
    language: 'en',
    genre: 'Picture book',
    subjects: ['book-dash', 'picture-book', 'children', ...bookDashTags(p.class_list)],
    popularity_rank: null,
    cover_url: p._embedded?.['wp:featuredmedia']?.[0]?.source_url ?? null,
    source_url: p.link,
    published_year: p.date ? Number(p.date.slice(0, 4)) || null : null,
    word_count: null,
    description: p.excerpt?.rendered ? stripHtml(p.excerpt.rendered) : null,
    license: BOOK_DASH_LICENSE,
  }
}

export function createBookDashFetcher(get: HttpGet = defaultHttpGet): SourceFetcher {
  let langId: Promise<number> | null = null
  const english = () => {
    langId ??= getJson<Array<{ id: number }>>(get, `${BASE}/languages?slug=eng&_fields=id`, 'book_dash languages').then((r) => {
      const id = r.body[0]?.id
      if (id == null) throw new Error('book_dash: English 언어 term 없음')
      return id
    })
    langId.catch(() => {
      langId = null
    })
    return langId
  }
  return {
    getOptions(): SourceOptions {
      return {
        sorts: [{ value: 'recent', label: '최근 게시순' }],
        genres: [{ value: '', label: '전체' }],
        advanced: ['search'],
        maxBatch: 100,
        hint: 'Book Dash — 남아공 아동 그림책, 전권 CC BY 4.0. plan 전용.',
      }
    },
    async fetchBatch(params: FetchBatchParams): Promise<FetchBatchResult> {
      const offset = params.offset ?? 0
      const perPage = Math.min(Math.max(params.limit ?? 50, 1), 100)
      const page = Math.floor(offset / perPage) + 1
      const qs = new URLSearchParams({
        languages: String(await english()),
        per_page: String(perPage),
        page: String(page),
        _embed: 'wp:featuredmedia',
      })
      if (params.search?.trim()) qs.set('search', params.search.trim())
      const { body, headers } = await getJson<BookDashPost[]>(get, `${BASE}/books?${qs}`, 'book_dash')
      const total = Number(headers['x-wp-total'] ?? '') || null
      const fetched = body.map(bookDashPostToRow)
      const more = total != null ? page * perPage < total : fetched.length === perPage
      return { source: 'book_dash', total_available: total, fetched, next_offset: more && fetched.length ? offset + fetched.length : null }
    },
  }
}

export const bookDashFetcher = createBookDashFetcher()
