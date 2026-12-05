// apps/web/src/lib/library/catalog/browse-query.ts
//
// 「추천 시드 › 카탈로그」 서버 쿼리 — library_seed_catalog_view 를 jsonb 경로 필터·쪽 나누기로 읽는다.
// 필터 정규화·행 정규화는 ./browse.ts (순수). 호출은 requireAdminApi 뒤 서버 라우트에서만.

import type { SupabaseClient } from '@supabase/supabase-js'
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
  'id, source, source_id, title, author, genre, source_url, imported_to_books, imported_book_id, fetched_at, curation_meta'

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
const SUMMARY_PAGE = 1000

/** 깔때기·행렬 요약 — 필터와 무관한 전체 그림. 평평한 열만 1,000행씩 읽어 집계한다. */
export async function summarizeSeedCatalog(client: SupabaseClient): Promise<CatalogSummary> {
  const all: CatalogSummaryInput[] = []
  for (let from = 0; ; from += SUMMARY_PAGE) {
    const { data, error } = await client
      .from('library_seed_catalog_view')
      .select(SUMMARY_COLUMNS)
      .eq('shadowed_by_se', false)
      .order('id', { ascending: true })
      .range(from, from + SUMMARY_PAGE - 1)
    if (error) throw new Error(`summarizeSeedCatalog failed: ${error.message}`)
    const page = (data ?? []) as unknown[]
    for (const raw of page) {
      const r = toSummaryInput(raw)
      if (r) all.push(r)
    }
    if (page.length < SUMMARY_PAGE) break
  }
  return summarizeCatalog(all)
}
