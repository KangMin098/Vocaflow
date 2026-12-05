// apps/web/src/lib/library/seed-fetchers/open-textbook-library.ts
//
// Open Textbook Library(open.umn.edu) 카탈로그 수확 — 책별 라이선스 문자열을 그대로 기록.
//   API: /opentextbooks/textbooks.json?page=N (10권/페이지, id 순)
//   robots.txt Crawl-delay: 120 → 호출자가 120초 간격으로 소수 페이지만 읽는다.
//   API 에 목차가 없다(목차는 각 출판처 외부 사이트) → 챕터 단위가 아니라 책 단위(content_type=book) 행.
//   인기 신호: rating · textbook_reviews_count.

import { attribution, isoDay, type CatalogRow } from './cc-catalog-row'

export interface OtlBook {
  id: number
  title: string
  copyright_year: number | null
  license: string | null
  language: string | null
  description: string | null
  contributors?: Array<{ contribution: string; first_name: string | null; middle_name: string | null; last_name: string | null; corporate: boolean; title?: string | null }> | null
  subjects?: Array<{ name: string; parent_subject_id: number | null }> | null
  publishers?: Array<{ name: string }> | null
  formats?: Array<{ type: string; url: string }> | null
  rating?: string | null
  textbook_reviews_count?: number | null
  url: string
}

/** OTL 라이선스 이름 → 짧은 표기(원문은 license_raw 에 보존). 모르는 이름은 원문 그대로 */
export function otlLicense(raw: string | null): string | null {
  if (!raw) return null
  const m = /^Attribution(-NonCommercial)?(-NoDerivs|-NoDerivatives)?(-ShareAlike)?$/i.exec(raw.trim())
  if (!m) return raw
  return `CC BY${m[1] ? '-NC' : ''}${m[2] ? '-ND' : ''}${m[3] ? '-SA' : ''}`
}

export function otlAuthor(b: OtlBook): string | null {
  const names = (b.contributors ?? [])
    .filter((c) => /author|editor/i.test(c.contribution))
    .map((c) => [c.first_name, c.middle_name, c.last_name].filter(Boolean).join(' ').trim())
    .filter(Boolean)
  return names.length ? names.join('; ') : (b.publishers?.[0]?.name ?? null)
}

export function otlBookToRow(b: OtlBook, opts: { now: Date; scope: string }): CatalogRow {
  const license = otlLicense(b.license)
  const author = otlAuthor(b)
  const online = b.formats?.find((f) => f.type === 'Online')?.url ?? null
  const reviews = b.textbook_reviews_count ?? 0
  const rating = b.rating ? Number(b.rating) : null
  const signals: Record<string, number> = { reviews }
  if (rating != null && Number.isFinite(rating)) signals.rating = rating
  return {
    source: 'open_textbook_library',
    source_id: String(b.id),
    title: b.title,
    author,
    author_birth_year: null,
    author_death_year: null,
    language: 'en',
    genre: 'Textbook',
    subjects: ['textbook', ...(b.subjects ?? []).map((s) => s.name)],
    popularity_rank: null,
    cover_url: null,
    source_url: b.url,
    published_year: b.copyright_year ?? null,
    word_count: null,
    description: b.description ? b.description.slice(0, 600) : null,
    est_v_level: null,
    curation_meta: {
      license,
      license_url: null,
      license_raw: b.license,
      attribution_text: attribution({ title: b.title, author, site: 'Open Textbook Library', license, url: b.url }),
      content_type: 'book',
      chapter_split: 'unavailable: OTL API has no table of contents (chapters live on each publisher site)',
      origin_country: null,
      author_nationality: null,
      first_published_year: b.copyright_year ?? null,
      online_url: online,
      publishers: (b.publishers ?? []).map((p) => p.name),
      harvest: { signals, scopes: [`open_textbook_library:${opts.scope}`], harvested_at: isoDay(opts.now) },
    },
  }
}
