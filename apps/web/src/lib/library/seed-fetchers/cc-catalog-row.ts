// apps/web/src/lib/library/seed-fetchers/cc-catalog-row.ts
//
// inbox ⑧-5 「출처 표시(CC BY) 논픽션」 수확기가 함께 쓰는 카탈로그 행 모양(library_seed_catalog 후보).
// 권리 판정은 하지 않는다 — 라이선스 원문·근거만 curation_meta 에 담고 판정은 rights 단계가 한다.

export type CatalogContentType = 'book' | 'short_story' | 'article' | 'chapter'

export interface CatalogHarvest {
  signals: Record<string, number>
  scopes: string[]
  harvested_at: string
}

export interface CatalogCurationMeta {
  license: string | null
  license_url: string | null
  attribution_text: string
  content_type: CatalogContentType
  origin_country: string | null
  author_nationality: string | null
  first_published_year: number | null
  illustrators?: Array<{ name: string; death_year: number | null }>
  harvest: CatalogHarvest
  [key: string]: unknown
}

export interface CatalogRow {
  source: string
  source_id: string
  title: string
  author: string | null
  author_birth_year: number | null
  author_death_year: number | null
  language: string
  genre: string | null
  subjects: string[]
  popularity_rank: number | null
  cover_url: string | null
  source_url: string
  published_year: number | null
  word_count: number | null
  description: string | null
  est_v_level: null
  curation_meta: CatalogCurationMeta
}

/** YYYY-MM-DD(UTC) — 시계는 호출자가 주입한다 */
export function isoDay(now: Date): string {
  return now.toISOString().slice(0, 10)
}

export function yearOf(s: string | null | undefined): number | null {
  const m = /^(\d{4})/.exec(s ?? '')
  return m ? Number(m[1]) : null
}

/** 표시 문구 — 제목·저자(기여자)·소스·라이선스·원문 URL */
export function attribution(p: { title: string; author: string | null; site: string; license: string | null; url: string }): string {
  const by = p.author ? ` by ${p.author}` : ''
  const lic = p.license ? `, ${p.license}` : ''
  return `"${p.title}"${by} — ${p.site}${lic}. ${p.url}`
}
