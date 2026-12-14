// apps/web/src/lib/play-factory/book-sources-server.ts
//
// Play 그림책 원천(book-sources.ts)마다 은행·카탈로그 수를 조회 때 센다. 읽기만 한다.
//   은행 = library_books 발행·대기 · 쪽 그림 있음 = illustrations 첫 칸이 있음 · V0~1 = book_v_level ≤ 1
//   카탈로그 = library_seed_catalog 전체 · 권리 막힘 = curation_meta.rights.verdict ∈ hold·reject
// Gutenberg 카탈로그는 성인 고전이 대부분이라 그림책 수로 셀 수 없어 null 로 둔다.
// 수를 못 읽으면 0 으로 삼키지 않고 던진다.

import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { createAdminClient } from '@/lib/supabase/admin'

import { PLAY_BOOK_SOURCE_IDS, type BookSourceCounts, type PlayBookSourceId } from './book-sources'

interface CountResult { count: number | null; error: { message: string } | null }
interface RowsResult { data: Record<string, unknown>[] | null; error: { message: string } | null }

/** 작업대·보드가 함께 쓰는 은행 그림책 조건 — Gutenberg 는 아이 판정·그림책 표시된 책만. */
export const PICTURE_BOOK_FILTER =
  `source.in.(${PLAY_BOOK_SOURCE_IDS.filter(id => id !== 'gutenberg').join(',')}),and(source.eq.gutenberg,age_band.eq.kids,is_picture_book.eq.true)`

/** 은행 행 → 원천별 은행 수(순수). */
export function tallyBank(rows: readonly Record<string, unknown>[]): Record<string, Pick<BookSourceCounts, 'bank' | 'bankWithPages' | 'bankV01'>> {
  const out: Record<string, Pick<BookSourceCounts, 'bank' | 'bankWithPages' | 'bankV01'>> = {}
  for (const r of rows) {
    const s = String(r.source ?? '')
    const t = (out[s] ??= { bank: 0, bankWithPages: 0, bankV01: 0 })
    t.bank += 1
    if (r.first_page) t.bankWithPages += 1
    if (typeof r.book_v_level === 'number' && r.book_v_level <= 1) t.bankV01 += 1
  }
  return out
}

export type BookSourceTable = Record<PlayBookSourceId, BookSourceCounts>

export async function loadBookSourceCounts(client: SupabaseClient = createAdminClient() as unknown as SupabaseClient): Promise<BookSourceTable> {
  const head = { count: 'exact' as const, head: true }
  const catalogIds = PLAY_BOOK_SOURCE_IDS.filter(id => id !== 'gutenberg')
  const [bank, ...counts] = await Promise.all([
    client.from('library_books').select('source,book_v_level,first_page:illustrations->0').or(PICTURE_BOOK_FILTER).in('status', ['published', 'ready']).limit(5000) as unknown as Promise<RowsResult>,
    ...catalogIds.flatMap(id => [
      client.from('library_seed_catalog').select('id', head).eq('source', id) as unknown as Promise<CountResult>,
      client.from('library_seed_catalog').select('id', head).eq('source', id).in('curation_meta->rights->>verdict', ['hold', 'reject']) as unknown as Promise<CountResult>,
    ]),
  ])
  if (bank.error || !Array.isArray(bank.data)) throw new Error('은행 그림책 수를 읽지 못했습니다.')
  const num = (r: CountResult, label: string) => {
    if (r.error || typeof r.count !== 'number') throw new Error(`${label} 카탈로그 수를 읽지 못했습니다.`)
    return r.count
  }
  const banked = tallyBank(bank.data)
  const out = {} as BookSourceTable
  for (const id of PLAY_BOOK_SOURCE_IDS) {
    const i = (catalogIds as readonly PlayBookSourceId[]).indexOf(id)
    out[id] = {
      ...(banked[id] ?? { bank: 0, bankWithPages: 0, bankV01: 0 }),
      catalog: i < 0 ? null : num(counts[i * 2], id),
      catalogBlocked: i < 0 ? null : num(counts[i * 2 + 1], id),
    }
  }
  return out
}
