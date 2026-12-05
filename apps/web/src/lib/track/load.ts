// apps/web/src/lib/track/load.ts
//
// 목적 트랙의 서버 로더 — 목적마다 서가 수와 단어장 묶음을 DB 에서 실측한다(읽기 전용).
// 하나를 못 읽으면 그 목적의 그 부분만 「모름」 — 0 으로 접지 않는다.

import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { loadMyPosition } from '@/lib/curriculum/my-position'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'

import {
  PURPOSES,
  PURPOSE_DEFS,
  countState,
  purposeReady,
  setsForPurpose,
  type CountState,
  type Purpose,
  type WordSetRow,
} from './purposes'

/** 칸을 모를 때 원서 서가의 기준 — 일반 구간의 흔한 칸 */
export const DEFAULT_BOOK_RUNG = 6

export interface PurposeView {
  id: Purpose
  shelf: CountState
  sets: { id: string; title: string; wordCount: number | null }[]
  ready: boolean
}

export interface TrackData {
  signedIn: boolean
  rung: number
  rungDiagnosed: boolean
  purposes: PurposeView[]
}

async function countOf(run: () => PromiseLike<{ count: number | null; error: unknown }>): Promise<number | null> {
  try {
    const { count, error } = await run()
    return error ? null : count
  } catch {
    return null
  }
}

/**
 * 기출 문항 수 — csat_items RLS 는 학습자 세션에 닫혀 있어(qual=false) 세션 클라이언트로는 늘 0 이 된다.
 * 서버 전용 admin 클라이언트로 개수만(head) 센다. 못 읽으면 null(「집계 준비 중」) — 0 으로 접지 않는다.
 */
export async function countCsatItems(
  makeDb: () => SupabaseClient = () => createAdminClient() as unknown as SupabaseClient,
): Promise<number | null> {
  let db: SupabaseClient
  try {
    db = makeDb()
  } catch {
    return null
  }
  return countOf(() => db.from('csat_items').select('id', { count: 'exact', head: true }))
}

export async function loadTrack(): Promise<TrackData> {
  const me = await loadMyPosition()
  const rungDiagnosed = me?.level != null
  const rung = rungDiagnosed ? (me!.level as number) : DEFAULT_BOOK_RUNG
  let sb: SupabaseClient | null = null
  try {
    sb = (await createClient()) as unknown as SupabaseClient
  } catch {
    sb = null
  }

  let sets: WordSetRow[] | null = null
  if (sb) {
    try {
      const { data, error } = await sb
        .from('shared_word_sets')
        .select('id, slug, title, category, subcategory, word_count')
        .eq('is_published', true)
        .not('category', 'in', '("library_book","library_article")')
        .limit(500)
      if (!error && Array.isArray(data)) sets = data as WordSetRow[]
    } catch {
      sets = null
    }
  }

  const purposes = await Promise.all(
    PURPOSES.map(async (id): Promise<PurposeView> => {
      const spec = PURPOSE_DEFS[id].shelf
      let n: number | null = null
      if (spec.kind === 'exam_items') {
        n = await countCsatItems()
      } else if (sb) {
        const db = sb
        if (spec.kind === 'articles') {
          n = await countOf(() =>
            db
              .from('library_articles')
              .select('id', { count: 'exact', head: true })
              .eq('status', 'published')
              .overlaps('category_tags', [...spec.tags]),
          )
        } else {
          n = await countOf(() =>
            db
              .from('library_books')
              .select('id', { count: 'exact', head: true })
              .eq('status', 'published')
              .not('readable_from_v', 'is', null)
              .lte('readable_from_v', rung)
              // 일반 구간 서가 규칙(band-shelf): kids 는 기본 목록에서 뺀다 — 미판정(null)은 남긴다
              .or('age_band.is.null,age_band.neq.kids'),
          )
        }
      }
      const shelf = countState(n)
      const picked = sets ? setsForPurpose(id, sets) : []
      return {
        id,
        shelf,
        sets: picked.map((s) => ({ id: s.id, title: (s.title ?? '').trim(), wordCount: s.word_count })),
        ready: purposeReady(shelf, picked.length),
      }
    }),
  )

  return { signedIn: me !== null, rung, rungDiagnosed, purposes }
}
