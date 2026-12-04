// apps/web/src/lib/library/seed-fetchers/upsert.ts
// library_seed_catalog upsert 공용 헬퍼 — 관리자 라우트(fetch-seed-batch)와 소싱 CLI 가 같이 쓴다.
// 신규/기존을 사전 조회로 정확히 가른다(upsert 반환은 insert+update 를 모두 돌려준다).

import type { SupabaseClient } from '@supabase/supabase-js'
import type { SeedRow, SeedSource } from './types'

const CATALOG_COLUMNS = [
  'source',
  'source_id',
  'title',
  'author',
  'author_birth_year',
  'author_death_year',
  'language',
  'genre',
  'subjects',
  'popularity_rank',
  'cover_url',
  'source_url',
  'published_year',
  'word_count',
  'description',
  'reading_time_minutes',
  'enriched_at',
  'est_v_level',
] as const

/** 테이블 열만 남긴다(translators 같은 판정용 필드 제거). undefined 키는 빼서 기존 값을 덮지 않는다. */
export function toCatalogRow(r: SeedRow): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const k of CATALOG_COLUMNS) {
    const v = (r as unknown as Record<string, unknown>)[k]
    if (v !== undefined) out[k] = v
  }
  return out
}

export interface SeedUpsertResult {
  inserted: number
  skipped: number
  /** 신규로 들어간 source_id */
  insertedIds: string[]
}

export async function upsertSeedRows(
  // 생성 타입에 library_seed_catalog 가 없어 any 클라이언트를 받는다(기존 라우트와 동일).
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  client: SupabaseClient<any, any, any>,
  source: SeedSource,
  rows: SeedRow[],
  opts: { dryRun?: boolean } = {},
): Promise<SeedUpsertResult> {
  if (rows.length === 0) return { inserted: 0, skipped: 0, insertedIds: [] }
  const ids = rows.map((r) => r.source_id)
  const { data: existingRows, error: readErr } = await client
    .from('library_seed_catalog')
    .select('source_id')
    .eq('source', source)
    .in('source_id', ids)
  if (readErr) throw new Error(`library_seed_catalog 조회 실패: ${readErr.message}`)
  const existing = new Set(((existingRows ?? []) as Array<{ source_id: string }>).map((e) => e.source_id))
  const insertedIds = ids.filter((id) => !existing.has(id))

  if (!opts.dryRun) {
    const { error } = await client
      .from('library_seed_catalog')
      .upsert(rows.map(toCatalogRow), { onConflict: 'source,source_id', ignoreDuplicates: false })
    if (error) throw new Error(error.message)
  }
  return { inserted: insertedIds.length, skipped: rows.length - insertedIds.length, insertedIds }
}
