// apps/web/src/app/kids/_data/open-sea-server.ts
// 56차 — 열린 바다 들머리 책장(개발에서만). 개발 열림 혼자 읽기 책 중 쓰임 'open' 책을 소리 없는 쪽으로 만든다.
// 57차 — 같은 책을 콘텐츠 차림표(33차) 주제 × 단계로 항구에 놓고(harbor), 책마다 「읽은 뒤 한 가지」를 서버에 쥔다(after — 한 권씩만 내보낸다).
// 운영·시험은 늘 빈 책장(운영 규칙 그대로 — 운영 책장은 어드민 열린 바다 쓰임 판정·소리가 온 뒤). DB 는 읽기만 한다.
import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createAdminClient } from '@/lib/supabase/admin'
import { loadDevOpenBooks } from '@/lib/play-factory/band-stock-server'
import { releaseEnvFromProcess, type ReleaseEnv } from '@/lib/play-factory/dev-release'
import { bundleToTodayBook } from '@/lib/play-content/today-book-shelf'
import type { TodayBook } from '@/lib/play-content/book-reads'
import { openSeaBookIds, openSeaShelf, type OpenSeaShelfBook } from '@/lib/play-content/open-sea-shelf'
import { openSeaAfterRead, openSeaHarbor, type OpenSeaAfterRead, type OpenSeaHarborTheme, type OpenSeaMenu } from '@/lib/play-content/open-sea-harbor'
import seaMenu from '@/lib/play-content/open-sea-menu-r33.generated.json'
import { WORD_ART } from '@/components/kids/papercut/game-art/word-art.generated'
import { DEV_OPEN_TTL_MS, devReleaseRows, shelfBooksOf } from './today-book-server'

export interface OpenSeaBooks {
  shelf: OpenSeaShelfBook[]
  byId: Map<string, TodayBook>
  /** 항구 차림(배 = 주제 · 칸 = 단계). 차림표에 없는 책은 놓지 않는다(dropped 는 서버 쪽 수 — 아이에게 보내지 않는다) */
  harbor: OpenSeaHarborTheme[]
  dropped: number
  /** 책 id → 읽은 뒤 한 가지. 없는 책은 읽은 뒤 화면을 건너뛴다 */
  after: Map<string, OpenSeaAfterRead>
}

const EMPTY = (): OpenSeaBooks => ({ shelf: [], byId: new Map(), harbor: [], dropped: 0, after: new Map() })
const MENU = seaMenu as unknown as OpenSeaMenu

let memo: { at: number; books: Promise<OpenSeaBooks> } | null = null

/** 돛 그림 — 판정 통과한 낱말 그림이 있을 때만(없으면 그 주제 첫 책 표지) */
const sailPicture = (word: string): string | null => WORD_ART[word] ?? null

async function build(load: typeof loadDevOpenBooks, db: SupabaseClient, menu: OpenSeaMenu): Promise<OpenSeaBooks> {
  const stages = openSeaBookIds(await load())
  const ids = [...stages.keys()]
  if (!ids.length) return EMPTY()
  const [rows, books] = await Promise.all([devReleaseRows(db, ids), shelfBooksOf(db, ids)])
  const byBook = new Map(books.map(book => [book.id, book]))
  const devOpen = new Set(ids)
  const byId = new Map<string, TodayBook>()
  for (const row of rows) {
    if (byId.has(row.book_id)) continue
    const book = bundleToTodayBook(row, byBook.get(row.book_id), { devOpen, sea: true })
    if (book) byId.set(row.book_id, book)
  }
  const shelf = openSeaShelf([...byId.values()], stages)
  const { themes, dropped } = openSeaHarbor(shelf, menu, sailPicture)
  const after = new Map<string, OpenSeaAfterRead>()
  for (const { id } of shelf) {
    const item = openSeaAfterRead(id, menu.after[id], byBook.get(id)?.illustrations ?? [], byId.get(id)?.pages ?? [])
    if (item) after.set(id, item)
  }
  return { shelf, byId, harbor: themes, dropped, after }
}

/** 개발에서만 열린 바다 책(단계별 책장 + 항구 차림 + 책 + 읽은 뒤 한 가지). nowMs 동안(DEV_OPEN_TTL_MS) 같은 결과를 쓴다. 읽지 못하면 빈 책장. */
export async function loadOpenSeaBooks(env: ReleaseEnv = releaseEnvFromProcess(), nowMs: number = Date.now(), load: typeof loadDevOpenBooks = loadDevOpenBooks, menu: OpenSeaMenu = MENU): Promise<OpenSeaBooks> {
  if (env !== 'development') return EMPTY()
  if (!memo || nowMs - memo.at > DEV_OPEN_TTL_MS) {
    const books = build(load, createAdminClient() as unknown as SupabaseClient, menu).catch(() => { memo = null; return EMPTY() })
    memo = { at: nowMs, books }
  }
  return memo.books
}
