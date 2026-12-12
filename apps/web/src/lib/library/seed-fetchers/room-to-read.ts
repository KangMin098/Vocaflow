// apps/web/src/lib/library/seed-fetchers/room-to-read.ts
//
// Room to Read 그림책(StoryWeaver 게시분) 카탈로그 수확 — 인증 없이 열리는 공개 JSON 만 쓴다.
//   목록: storyweaver.org.in/api/v1/books-search?publishers[]=Room to Read&languages[]=English&per_page=..&page=..
//   상세: /api/v1/stories/<slug> → copyrightNotice · publishedDate · originalStory(번역 원본)
//   두 API 모두 항목별 라이선스 필드가 없다 → license=null, 근거로 copyrightNotice 원문을 남긴다
//   (StoryWeaver 사이트 일반 고지는 CC BY 4.0 이지만 항목에서 확인되지 않아 넣지 않는다).

import { attribution, isoDay, type CatalogRow } from './cc-catalog-row'

export interface SwListBook {
  id: number
  title: string
  level: string | null
  slug: string
  authors?: Array<{ name: string }> | null
  illustrators?: Array<{ name: string }> | null
  readsCount?: number | null
  likesCount?: number | null
  description?: string | null
}

export interface SwStoryDetail {
  copyrightNotice?: string | null
  publishedDate?: string | null
  isTranslation?: boolean | null
  originalStory?: { name: string; slug: string; authors?: Array<{ name: string }> } | null
}

/** 'DD-MM-YYYY' → YYYY */
export function swYear(d: string | null | undefined): number | null {
  const m = /(\d{4})$/.exec(d ?? '')
  return m ? Number(m[1]) : null
}

export function roomToReadToRow(b: SwListBook, detail: SwStoryDetail | null, opts: { rank: number; now: Date; scope: string }): CatalogRow {
  const author = (b.authors ?? []).map((a) => a.name.replace(/\s+/g, ' ').trim()).join('; ') || null
  const url = `https://storyweaver.org.in/en/stories/${b.slug}`
  const year = swYear(detail?.publishedDate)
  const signals: Record<string, number> = {}
  if (b.readsCount != null) signals.reads = b.readsCount
  if (b.likesCount != null) signals.likes = b.likesCount
  return {
    source: 'room_to_read',
    source_id: String(b.id),
    title: b.title,
    author,
    author_birth_year: null,
    author_death_year: null,
    language: 'en',
    genre: 'Picture book',
    subjects: ['picture-book', 'children', ...(b.level ? [`storyweaver-level-${b.level}`] : [])],
    popularity_rank: opts.rank,
    cover_url: null,
    source_url: url,
    published_year: year,
    word_count: null,
    description: b.description?.trim() || null,
    est_v_level: null,
    curation_meta: {
      license: null,
      license_url: null,
      license_basis: 'no per-item license field in StoryWeaver public API — verify on reader page',
      copyright_notice: detail?.copyrightNotice ?? null,
      attribution_text: attribution({ title: b.title, author, site: 'Room to Read via StoryWeaver', license: null, url }),
      content_type: 'book',
      origin_country: null,
      author_nationality: null,
      first_published_year: year,
      illustrators: (b.illustrators ?? []).map((i) => ({ name: i.name, death_year: null })),
      is_translation: detail?.isTranslation ?? null,
      original_story: detail?.originalStory ? { title: detail.originalStory.name, slug: detail.originalStory.slug } : null,
      harvest: { signals, scopes: [`room_to_read:${opts.scope}`], harvested_at: isoDay(opts.now) },
    },
  }
}
