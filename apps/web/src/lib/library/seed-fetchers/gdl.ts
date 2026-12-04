// apps/web/src/lib/library/seed-fetchers/gdl.ts
//
// Global Digital Library seed fetcher — 공개 콘텐츠 API(WordPress content-api).
//   GET https://content.digitallibrary.io/wp-json/content-api/v1/books/en → { books: [...] } 한 번에 전량(약 1.3k권 · 5.7MB).
//   옛 api.digitallibrary.io(book-api/v1)는 2026-12-04 연결 불가 — 새 경로만 쓴다.
//   책마다 라이선스가 다르다(CC-BY-4.0 · CC-BY-NC-4.0 · cc-by-nc-sa-4-0 …) → row.license 로 넘겨 rights.ts 가 거른다.
//   저자·레벨·인기 신호는 목록에 없다(popularity_rank=null — 신호 없는 것을 인기로 꾸미지 않는다).
// plan 전용 — library_seed_catalog/library_books source CHECK 에 'gdl' 이 없다(sourcing/committable.ts).

import { defaultHttpGet, getJson, stripHtml, type HttpGet } from './http'
import type { FetchBatchParams, FetchBatchResult, SeedRow, SourceFetcher, SourceOptions } from './types'

export const GDL_BOOKS_URL = 'https://content.digitallibrary.io/wp-json/content-api/v1/books/en'

interface GdlTerm {
  name: string
  slug: string
}

export interface GdlBook {
  postId: number
  title: string
  description: string | null
  post_name: string
  postLink: string
  lastChanged: string | null
  epubUrl: string | null
  publisher: string | null
  topic: GdlTerm[] | null
  language: GdlTerm[] | null
  license: GdlTerm[] | null
  h5pFiles: string[] | null
}

export function gdlBookToRow(b: GdlBook): SeedRow {
  const topics = (b.topic ?? []).map((t) => t.name)
  const publisher = b.publisher?.trim() || null
  const cover = (b.h5pFiles ?? []).find((f) => /coverImage\./i.test(f)) ?? null
  return {
    source: 'gdl',
    source_id: b.post_name,
    title: stripHtml(b.title),
    author: null, // 목록에 저자 없음 — 표시 문구는 출판사·라이선스로
    author_birth_year: null,
    author_death_year: null,
    language: 'en',
    genre: 'Picture book',
    subjects: ['gdl', 'picture-book', 'children', ...(publisher ? [`publisher:${publisher}`] : []), ...topics],
    popularity_rank: null,
    cover_url: cover,
    source_url: b.postLink,
    published_year: b.lastChanged ? Number(b.lastChanged.slice(0, 4)) || null : null,
    word_count: null,
    description: b.description ? stripHtml(b.description) : null,
    license: b.license?.[0]?.name ?? null,
  }
}

export function createGdlFetcher(get: HttpGet = defaultHttpGet): SourceFetcher {
  let cache: Promise<GdlBook[]> | null = null
  const all = () => {
    cache ??= getJson<{ books: GdlBook[] }>(get, GDL_BOOKS_URL, 'gdl', 60_000).then((r) => r.body.books ?? [])
    cache.catch(() => {
      cache = null // 실패는 캐시하지 않는다
    })
    return cache
  }
  return {
    getOptions(): SourceOptions {
      return {
        sorts: [{ value: 'default', label: '목록 순서' }],
        genres: [{ value: '', label: '전체' }],
        advanced: ['search'],
        maxBatch: 100,
        hint: 'Global Digital Library — 아동 그림책(CC BY 계열, 책마다 라이선스 다름). plan 전용.',
      }
    },
    async fetchBatch(params: FetchBatchParams): Promise<FetchBatchResult> {
      const offset = params.offset ?? 0
      const limit = params.limit ?? 50
      const q = params.search?.trim().toLowerCase()
      const rows = (await all())
        .filter((b) => (b.language ?? []).some((l) => l.slug === 'en'))
        .filter((b) => !q || `${b.title} ${b.description ?? ''}`.toLowerCase().includes(q))
        .map(gdlBookToRow)
      const page = rows.slice(offset, offset + limit)
      return {
        source: 'gdl',
        total_available: rows.length,
        fetched: page,
        next_offset: offset + page.length < rows.length && page.length > 0 ? offset + page.length : null,
      }
    },
  }
}

export const gdlFetcher = createGdlFetcher()
