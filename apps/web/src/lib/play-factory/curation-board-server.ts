// apps/web/src/lib/play-factory/curation-board-server.ts
//
// Play 큐레이션 보드(curation-board.ts)에 넣을 행을 DB 에서 읽는다. 읽기만 한다.
// 영상 후보·수업은 기존 목록 함수를 그대로 쓰고(같은 매핑·같은 한도), 책·판·꾸러미는 상태 열만 읽는다.
// 재고(inventory)를 못 읽으면 보드는 재고 없이 그리고 오류를 따로 알린다 — 할 일 목록까지 막지 않는다.

import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { createAdminClient } from '@/lib/supabase/admin'
import { loadPlayInventory } from '@/lib/play-video-sources/inventory-server'
import { listLessons } from '@/lib/play-video-sources/lesson-server'
import { approvalIsCurrent } from '@/lib/play-video-sources/model'
import { listVideoSourceCandidates } from '@/lib/play-video-sources/server'

import type { CurationBoardInput } from './curation-board'

type Rows = { data: Record<string, unknown>[] | null; error: { message: string } | null }

function rows(label: string, r: Rows): Record<string, unknown>[] {
  if (r.error || !Array.isArray(r.data)) throw new Error(`${label}을(를) 읽지 못했습니다.`)
  return r.data
}
const str = (v: unknown) => (typeof v === 'string' ? v : '')

export async function loadCurationBoardInput(client: SupabaseClient = createAdminClient() as unknown as SupabaseClient): Promise<{ input: CurationBoardInput; inventoryError: string | null }> {
  const [candidates, lessons, books, editions, bundles, inventory] = await Promise.all([
    listVideoSourceCandidates(),
    listLessons(),
    client.from('library_books').select('id,title,status,book_v_level,age_band').eq('source', 'storyweaver').in('status', ['published', 'ready']).order('book_v_level', { ascending: true }).limit(500) as unknown as Promise<Rows>,
    client.from('play_book_editions').select('id,book_id,status').limit(1000) as unknown as Promise<Rows>,
    client.from('play_book_bundles').select('id,book_id,status').limit(1000) as unknown as Promise<Rows>,
    loadPlayInventory(client).then(v => ({ ok: true as const, v }), () => ({ ok: false as const })),
  ])
  const input: CurationBoardInput = {
    inventory: inventory.ok ? inventory.v : null,
    videoCandidates: candidates.map(c => ({ id: c.id, sourceId: c.sourceId, externalId: c.externalId, title: c.title, status: c.status, approvalCurrent: approvalIsCurrent(c) })),
    lessons: lessons.map(l => ({ id: l.id, candidateId: l.candidateId, title: l.titleKo, status: l.status })),
    books: rows('StoryWeaver 책', books).map(b => ({ id: str(b.id), title: str(b.title), status: str(b.status), vLevel: typeof b.book_v_level === 'number' ? b.book_v_level : null, ageBand: typeof b.age_band === 'string' ? b.age_band : null })),
    editions: rows('Play 판', editions).map(e => ({ id: str(e.id), bookId: str(e.book_id), status: str(e.status) })),
    bundles: rows('책 꾸러미', bundles).map(b => ({ id: str(b.id), bookId: str(b.book_id), status: str(b.status) })),
  }
  return { input, inventoryError: inventory.ok ? null : 'Play 발행 재고를 읽지 못했습니다.' }
}
