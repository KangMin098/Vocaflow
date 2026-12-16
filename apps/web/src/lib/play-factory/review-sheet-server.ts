// apps/web/src/lib/play-factory/review-sheet-server.ts
// 검수 한 장 읽기 — 개발 발행(elements.release 'dev') 이끎 꾸러미(판 없는 책 꾸러미, 책마다 최신 개정)와 책 쪽 그림. 읽기만.
import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createAdminClient } from '@/lib/supabase/admin'
import type { BundleRow } from './book-shelf-server'
import { bundleRelease } from './dev-release'
import { buildReviewSheet, type ReviewSheet, type SheetPage } from './review-sheet'

type Ill = { idx?: number; url?: string }
type Row = BundleRow & { book?: { title?: string; illustrations?: unknown } }

const pagesOf = (ills: unknown): SheetPage[] =>
  (Array.isArray(ills) ? (ills as Ill[]) : [])
    .map((i, pos) => ({ illustration: typeof i?.idx === 'number' ? i.idx : pos, image: typeof i?.url === 'string' ? i.url : '' }))
    .sort((a, b) => a.illustration - b.illustration)

export async function loadReviewSheets(client = createAdminClient() as unknown as SupabaseClient): Promise<ReviewSheet[]> {
  const { data, error } = await client.from('play_book_bundles').select('*, book:library_books(title,illustrations)').is('edition_id', null).order('revision', { ascending: false }).limit(500)
  if (error) throw new Error(`꾸러미 목록을 읽지 못했다: ${error.message}`)
  const latest = new Map<string, Row>()
  for (const r of (data ?? []) as Row[]) if (r.elements?.guide && !latest.has(r.book_id)) latest.set(r.book_id, r)
  return [...latest.values()]
    .filter((r) => bundleRelease(r.elements) === 'dev')
    .map((r) => buildReviewSheet({ id: r.id, book_id: r.book_id, title: r.book?.title ?? '', revision: r.revision, elements: r.elements as unknown as Record<string, unknown> }, pagesOf(r.book?.illustrations)))
    .sort((a, b) => a.title.localeCompare(b.title))
}
