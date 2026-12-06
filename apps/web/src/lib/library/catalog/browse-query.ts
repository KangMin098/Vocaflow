// apps/web/src/lib/library/catalog/browse-query.ts
//
// 「추천 시드 › 카탈로그」 서버 쿼리 — library_seed_catalog_view 를 jsonb 경로 필터·쪽 나누기로 읽는다.
// 필터 정규화·행 정규화는 ./browse.ts (순수). 호출은 requireAdminApi 뒤 서버 라우트에서만.

import type { SupabaseClient } from '@supabase/supabase-js'
import { aggregateGenreMap, genreMapEligible, genreMapForm, genreMapMatches, genreMapMatchesAudience, type GenreMapGenre, type GenreMapRow } from './genre-map'
import {
  AUDIENCE_FIT_MIN,
  CATALOG_PAGE_SIZE,
  normalizeCatalogRow,
  summarizeCatalog,
  toSummaryInput,
  type CatalogBrowseFilter,
  type CatalogSummary,
  type CatalogSummaryInput,
  type CatalogBrowseRow,
} from './browse'

const VALUE = 'curation_meta->value'
const COLUMNS =
  'id, source, source_id, title, author, language, genre, subjects, source_url, imported_to_books, imported_book_id, fetched_at, curation_meta'

export async function browseSeedCatalog(
  client: SupabaseClient,
  f: CatalogBrowseFilter,
): Promise<{ rows: CatalogBrowseRow[]; total: number }> {
  // SE 가 같은 책을 가진 Gutenberg 중복은 숨긴다(BulkFetchTab 기본 정책과 같다).
  let q = client.from('library_seed_catalog_view').select(COLUMNS, { count: 'exact' }).eq('shadowed_by_se', false)

  if (f.source) q = q.eq('source', f.source)
  if (f.genre) q = q.ilike('curation_meta->>genre_norm', `%${f.genre}%`)
  if (f.audience) q = q.gte(`${VALUE}->audience_fit->${f.audience}`, AUDIENCE_FIT_MIN)
  if (f.verdict === 'none') q = q.is('curation_meta->rights->>verdict', null)
  else if (f.verdict) q = q.eq('curation_meta->rights->>verdict', f.verdict)
  if (f.popMin != null) q = q.gte(`${VALUE}->popularity->pct`, f.popMin)
  if (f.owned === 'owned') {
    q = q.or('imported_to_books.eq.true,curation_meta->work->>owned_book_id.not.is.null')
  } else if (f.owned === 'not_owned') {
    q = q.eq('imported_to_books', false).is('curation_meta->work->>owned_book_id', null)
  }
  if (f.flag === 'kr_only') q = q.eq('curation_meta->rights->>territory', 'kr_only')
  else if (f.flag === 'legal') q = q.eq('curation_meta->rights->>needs_legal_check', 'true')
  else if (f.flag === 'share_alike') q = q.eq('curation_meta->rights->>share_alike', 'true')
  else if (f.flag === 'takedown') q = q.eq('curation_meta->rights->>takedown_on_request', 'true')
  if (f.contentType === 'book') q = q.or('curation_meta->>content_type.is.null,curation_meta->>content_type.eq.book')
  else if (f.contentType) q = q.eq('curation_meta->>content_type', f.contentType)
  if (f.search) q = q.or(`title.ilike.%${f.search}%,author.ilike.%${f.search}%`)

  if (f.sort === 'title') q = q.order('title', { ascending: true })
  else if (f.sort === 'recent') q = q.order('fetched_at', { ascending: false })
  else {
    q = q
      .order(`${VALUE}->popularity->pct`, { ascending: false, nullsFirst: false })
      .order('popularity_rank', { ascending: true, nullsFirst: false })
  }
  q = q.order('id', { ascending: true }).range(f.offset, f.offset + (f.limit ?? CATALOG_PAGE_SIZE) - 1)

  const { data, error, count } = await q
  if (error) throw new Error(`browseSeedCatalog failed: ${error.message}`)
  if (count == null) throw new Error('browseSeedCatalog: count 없음')
  const rows = (data ?? []).map(normalizeCatalogRow).filter((r): r is CatalogBrowseRow => r !== null)
  return { rows, total: count }
}

const SUMMARY_COLUMNS =
  'source, imported_to_books, verdict:curation_meta->rights->>verdict, owned_book_id:curation_meta->work->>owned_book_id, work_key:curation_meta->work->>key, pop:curation_meta->value->popularity->>pct, territory:curation_meta->rights->>territory, legal:curation_meta->rights->>needs_legal_check, sa:curation_meta->rights->>share_alike, takedown:curation_meta->rights->>takedown_on_request'
const GENRE_MAP_PAGE = 1000

/** 관리자 진입 시 전체 카탈로그를 한 번만 읽어 깔때기와 장르 지도를 함께 집계한다. */
export async function summarizeSeedCatalogAndGenreMap(client: SupabaseClient): Promise<{ summary: CatalogSummary; genreMap: GenreMapRow[] }> {
  const all: CatalogSummaryInput[] = []
  const genreRows: Record<string, unknown>[] = []
  const columns = `${SUMMARY_COLUMNS}, language, genre, subjects, curation_meta`
  for (let from = 0; ; from += GENRE_MAP_PAGE) {
    const { data, error } = await client.from('library_seed_catalog_view').select(columns)
      .eq('shadowed_by_se', false).order('id', { ascending: true }).range(from, from + GENRE_MAP_PAGE - 1)
    if (error) throw new Error(`catalog summary query failed: ${error.message}`)
    const page = (data ?? []) as Record<string, unknown>[]
    for (const raw of page) {
      const summary = toSummaryInput(raw)
      if (summary) all.push(summary)
      genreRows.push(raw)
    }
    if (page.length < GENRE_MAP_PAGE) break
  }
  return {
    summary: summarizeCatalog(all),
    genreMap: aggregateGenreMap(genreRows.map((row) => ({
      source: String(row['source'] ?? ''),
      language: typeof row['language'] === 'string' ? row['language'] : null,
      genre: typeof row['genre'] === 'string' ? row['genre'] : null,
      subjects: Array.isArray(row['subjects']) ? row['subjects'].filter((x): x is string => typeof x === 'string') : null,
      curation_meta: row['curation_meta'] && typeof row['curation_meta'] === 'object' ? row['curation_meta'] as Record<string, unknown> : null,
    }))),
  }
}

export async function browseSeedCatalogGenre(
  client: SupabaseClient,
  filter: { genre: GenreMapGenre; audience: 'child' | 'teen' | 'adult'; form?: string | null; offset: number; limit: number },
): Promise<{ rows: CatalogBrowseRow[]; total: number }> {
  const candidates: CatalogBrowseRow[] = []
  for (let from = 0; ; from += GENRE_MAP_PAGE) {
    const { data, error } = await client.from('library_seed_catalog_view').select(COLUMNS)
      .eq('shadowed_by_se', false).order('id', { ascending: true }).range(from, from + GENRE_MAP_PAGE - 1)
    if (error) throw new Error(`genre map candidate query failed: ${error.message}`)
    const page = (data ?? []) as Record<string, unknown>[]
    const matching = page.filter((row) => {
      const shaped = {
        source: String(row['source'] ?? ''),
        language: typeof row['language'] === 'string' ? row['language'] : null,
        genre: typeof row['genre'] === 'string' ? row['genre'] : null,
        subjects: Array.isArray(row['subjects']) ? row['subjects'].filter((x): x is string => typeof x === 'string') : null,
        curation_meta: row['curation_meta'] && typeof row['curation_meta'] === 'object' ? row['curation_meta'] as Record<string, unknown> : null,
      }
      return genreMapEligible(shaped) && genreMapMatches(shaped, filter.genre) && genreMapMatchesAudience(shaped, filter.audience)
        && (!filter.form || genreMapForm(shaped) === filter.form)
    })
    candidates.push(...matching.map(normalizeCatalogRow).filter((row): row is CatalogBrowseRow => row !== null))
    if (page.length < GENRE_MAP_PAGE) break
  }
  candidates.sort((a, b) => (b.popularityPct ?? -1) - (a.popularityPct ?? -1) || a.title.localeCompare(b.title))
  return { rows: candidates.slice(filter.offset, filter.offset + filter.limit), total: candidates.length }
}
