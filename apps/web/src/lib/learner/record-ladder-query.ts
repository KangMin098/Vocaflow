// apps/web/src/lib/learner/record-ladder-query.ts
// 기록(4막 M) 조회 — 본인 프로필 칸 · level_events(본인 RLS) · 읽은 책(texts) · 연습한 글(article_practice_receipt).
// 각 조회는 따로 실패할 수 있다. 실패한 수는 null 로 두고 화면이 「불러오지 못함」으로 말한다(0 으로 삼키지 않는다).

import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { createClient } from '@/lib/supabase/server'
import { effectiveVLevel, V_LEVEL_PROFILE_COLUMNS } from '@/lib/learner/v-level-diagnosed'

import { buildRecordLadder, countArticlesRead, countBooksRead, type RecordLevelEvent, type RecordRung } from './record-ladder'

export interface RecordLadderData {
  level: number | null
  rungs: RecordRung[]
  books: number | null
  articles: number | null
}

export async function fetchRecordLadder(): Promise<RecordLadderData | null> {
  try {
    const sb = (await createClient()) as unknown as SupabaseClient
    const { data: auth } = await sb.auth.getUser()
    const user = auth?.user
    if (!user) return null
    const [profile, events, texts, receipts] = await Promise.all([
      sb.from('user_profiles').select(V_LEVEL_PROFILE_COLUMNS).eq('user_id', user.id).maybeSingle(),
      sb.from('level_events').select('from_level, to_level, created_at').eq('user_id', user.id).order('created_at').limit(500),
      sb.from('texts').select('library_book_id, progress_percent').eq('user_id', user.id).not('library_book_id', 'is', null).gt('progress_percent', 0).limit(5000),
      sb.from('article_practice_receipt').select('article_id').eq('user_id', user.id).limit(5000),
    ])
    if (profile.error) return null
    const level = effectiveVLevel(profile.data as { current_v_level?: number | null; v_level_diagnosed_at?: string | null } | null)
    const ev = events.error ? null : ((events.data ?? []) as RecordLevelEvent[])
    return {
      level,
      rungs: buildRecordLadder(level, ev),
      books: texts.error ? null : countBooksRead((texts.data ?? []) as { library_book_id: string | null; progress_percent: number | null }[]),
      articles: receipts.error ? null : countArticlesRead((receipts.data ?? []) as { article_id: string | null }[]),
    }
  } catch {
    return null
  }
}
