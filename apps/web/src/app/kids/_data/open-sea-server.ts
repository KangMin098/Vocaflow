// apps/web/src/app/kids/_data/open-sea-server.ts
// 56차 — 열린 바다 들머리 책장(개발에서만). 개발 열림 혼자 읽기 책 중 쓰임 'open' 책을 소리 없는 쪽으로 만든다.
// 운영·시험은 늘 빈 책장(운영 규칙 그대로 — 운영 책장은 어드민 열린 바다 쓰임 판정·소리가 온 뒤). DB 는 읽기만 한다.
import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createAdminClient } from '@/lib/supabase/admin'
import { loadDevOpenBooks } from '@/lib/play-factory/band-stock-server'
import { releaseEnvFromProcess, type ReleaseEnv } from '@/lib/play-factory/dev-release'
import { bundleToTodayBook } from '@/lib/play-content/today-book-shelf'
import type { TodayBook } from '@/lib/play-content/book-reads'
import { openSeaBookIds, openSeaShelf, type OpenSeaShelfBook } from '@/lib/play-content/open-sea-shelf'
import { DEV_OPEN_TTL_MS, devReleaseRows, shelfBooksOf } from './today-book-server'

let memo: { at: number; books: Promise<{ shelf: OpenSeaShelfBook[]; byId: Map<string, TodayBook> }> } | null = null

async function build(load: typeof loadDevOpenBooks, db: SupabaseClient): Promise<{ shelf: OpenSeaShelfBook[]; byId: Map<string, TodayBook> }> {
  const stages = openSeaBookIds(await load())
  const ids = [...stages.keys()]
  if (!ids.length) return { shelf: [], byId: new Map() }
  const [rows, books] = await Promise.all([devReleaseRows(db, ids), shelfBooksOf(db, ids)])
  const byBook = new Map(books.map(book => [book.id, book]))
  const devOpen = new Set(ids)
  const byId = new Map<string, TodayBook>()
  for (const row of rows) {
    if (byId.has(row.book_id)) continue
    const book = bundleToTodayBook(row, byBook.get(row.book_id), { devOpen, sea: true })
    if (book) byId.set(row.book_id, book)
  }
  return { shelf: openSeaShelf([...byId.values()], stages), byId }
}

/** 개발에서만 열린 바다 책(단계별 책장 + 책). nowMs 동안(DEV_OPEN_TTL_MS) 같은 결과를 쓴다. 읽지 못하면 빈 책장. */
export async function loadOpenSeaBooks(env: ReleaseEnv = releaseEnvFromProcess(), nowMs: number = Date.now(), load: typeof loadDevOpenBooks = loadDevOpenBooks): Promise<{ shelf: OpenSeaShelfBook[]; byId: Map<string, TodayBook> }> {
  if (env !== 'development') return { shelf: [], byId: new Map() }
  if (!memo || nowMs - memo.at > DEV_OPEN_TTL_MS) {
    const books = build(load, createAdminClient() as unknown as SupabaseClient).catch(() => { memo = null; return { shelf: [], byId: new Map<string, TodayBook>() } })
    memo = { at: nowMs, books }
  }
  return memo.books
}
