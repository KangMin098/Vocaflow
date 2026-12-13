// apps/web/src/lib/play-video-sources/inventory-server.ts
//
// **Play 발행 재고 집계(서버).** 원천 준비도·시작 후보 검토(play-readiness.ts)에 넣을 수치를 DB 에서 센다.
//   · 열린 영상 수업: 제공 중(published) 개정 → 후보의 원천·원천 ID
//   · StoryWeaver: 도서 공정의 발행·대기 책, Play 원문 수준(book_v_level ≤ 1), 카탈로그(Emergent·Level 1·적재)
//   · Play 판·책 꾸러미 상태별 수
// 수를 못 읽으면 0 으로 삼키지 않고 던진다(없는 테이블도 head 요청은 count=null 이다). 저장하지 않는다.

import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { createAdminClient } from '@/lib/supabase/admin'

import type { PlayInventory } from './play-readiness'

export class InventoryReadError extends Error {}

interface CountResult { count: number | null; error: { message: string } | null }
interface RowsResult { data: Record<string, unknown>[] | null; error: { message: string } | null }

function counted(label: string, result: CountResult): number {
  if (result.error || typeof result.count !== 'number') throw new InventoryReadError(`${label} 수를 읽지 못했습니다.`)
  return result.count
}

function rows(label: string, result: RowsResult): Record<string, unknown>[] {
  if (result.error || !Array.isArray(result.data)) throw new InventoryReadError(`${label} 목록을 읽지 못했습니다.`)
  return result.data
}

/** 상태 칸을 세어 { 상태: 수 } 로. */
export function tallyStatus(list: readonly Record<string, unknown>[]): Record<string, number> {
  const out: Record<string, number> = {}
  for (const row of list) {
    const status = typeof row.status === 'string' ? row.status : 'unknown'
    out[status] = (out[status] ?? 0) + 1
  }
  return out
}

/** 제공 중 수업 → 원천별 수 · 결속 후보 키. 후보가 없는 수업은 세지 않는다(결속이 깨진 행). */
export function servedFromLessons(
  lessons: readonly Record<string, unknown>[],
  candidates: readonly Record<string, unknown>[],
): Pick<PlayInventory, 'lessonsPublished' | 'servedCandidates'> {
  const byId = new Map<string, { source: string; external: string }>()
  for (const c of candidates) if (typeof c.id === 'string' && typeof c.source_id === 'string' && typeof c.external_id === 'string') byId.set(c.id, { source: c.source_id, external: c.external_id })
  const lessonsPublished: Record<string, number> = {}
  const served = new Set<string>()
  for (const lesson of lessons) {
    const candidate = typeof lesson.candidate_id === 'string' ? byId.get(lesson.candidate_id) : undefined
    if (!candidate) continue
    lessonsPublished[candidate.source] = (lessonsPublished[candidate.source] ?? 0) + 1
    served.add(`${candidate.source}:${candidate.external}`)
  }
  return { lessonsPublished, servedCandidates: [...served].sort() }
}

export async function loadPlayInventory(client: SupabaseClient = createAdminClient() as unknown as SupabaseClient): Promise<PlayInventory> {
  const head = { count: 'exact' as const, head: true }
  const books = () => client.from('library_books').select('id', head).eq('source', 'storyweaver')
  const catalog = () => client.from('library_seed_catalog').select('id', head).eq('source', 'storyweaver')
  const [lessons, candidates, editions, bundles, published, ready, v01, total, emergent, level1, imported] = await Promise.all([
    client.from('play_open_video_lessons').select('candidate_id').eq('status', 'published'),
    client.from('play_video_sources').select('id,source_id,external_id').limit(1000),
    client.from('play_book_editions').select('status').limit(5000),
    client.from('play_book_bundles').select('status').limit(5000),
    books().eq('status', 'published'),
    books().eq('status', 'ready'),
    books().in('status', ['published', 'ready']).lte('book_v_level', 1),
    catalog(),
    catalog().eq('curation_meta->storyweaver->>emergent', 'true'),
    catalog().eq('curation_meta->storyweaver->>level', '1'),
    catalog().eq('imported_to_books', true),
  ])
  return {
    ...servedFromLessons(rows('제공 중 수업', lessons as RowsResult), rows('영상 원천 후보', candidates as RowsResult)),
    storyweaver: {
      booksPublished: counted('StoryWeaver 발행 책', published as CountResult),
      booksReady: counted('StoryWeaver 대기 책', ready as CountResult),
      booksV01: counted('StoryWeaver 원문 수준 책', v01 as CountResult),
      catalogTotal: counted('StoryWeaver 카탈로그', total as CountResult),
      catalogEmergent: counted('StoryWeaver Emergent', emergent as CountResult),
      catalogLevel1: counted('StoryWeaver Level 1', level1 as CountResult),
      catalogImported: counted('StoryWeaver 적재', imported as CountResult),
    },
    editionsByStatus: tallyStatus(rows('Play 판', editions as RowsResult)),
    bundlesByStatus: tallyStatus(rows('책 꾸러미', bundles as RowsResult)),
  }
}
