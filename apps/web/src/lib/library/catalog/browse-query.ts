// apps/web/src/lib/library/catalog/browse-query.ts
//
// 「추천 시드 › 카탈로그」 서버 쿼리 — library_seed_catalog_view 를 jsonb 경로 필터·쪽 나누기로 읽는다.
// 필터 정규화·행 정규화는 ./browse.ts (순수). 호출은 requireAdminApi 뒤 서버 라우트에서만.

import type { SupabaseClient } from '@supabase/supabase-js'
import {
  AUDIENCE_FIT_MIN,
  CATALOG_PAGE_SIZE,
  normalizeCatalogRow,
  type CatalogBrowseFilter,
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
  if (f.search) q = q.or(`title.ilike.%${f.search}%,author.ilike.%${f.search}%`)

  if (f.sort === 'title') q = q.order('title', { ascending: true })
  else if (f.sort === 'recent') q = q.order('fetched_at', { ascending: false })
  else {
    q = q
      .order(`${VALUE}->popularity->pct`, { ascending: false, nullsFirst: false })
      .order('popularity_rank', { ascending: true, nullsFirst: false })
  }
  q = q.order('id', { ascending: true }).range(f.offset, f.offset + CATALOG_PAGE_SIZE - 1)

  const { data, error, count } = await q
  if (error) throw new Error(`browseSeedCatalog failed: ${error.message}`)
  if (count == null) throw new Error('browseSeedCatalog: count 없음')
  const rows = (data ?? []).map(normalizeCatalogRow).filter((r): r is CatalogBrowseRow => r !== null)
  return { rows, total: count }
}
