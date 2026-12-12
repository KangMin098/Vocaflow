// apps/web/src/lib/curriculum/my-position.ts
// 로그인한 학습자의 지도 위 위치 — 내 칸(진단된 경우만)과 지나온 칸. 로그인하지 않았거나 못 읽으면 null.
// 진단 판정은 `lib/learner/v-level-diagnosed.ts` 하나를 쓴다(V0 도 진단 결과다).

import 'server-only'

import { createClient } from '@/lib/supabase/server'
import { effectiveVLevel, V_LEVEL_PROFILE_COLUMNS } from '@/lib/learner/v-level-diagnosed'

import { passedLevels } from './bands'

export interface MyPosition {
  signedIn: boolean
  /** 진단된 칸 — 미진단이면 null */
  level: number | null
  passed: number[]
}

export async function loadMyPosition(): Promise<MyPosition | null> {
  try {
    const sb = await createClient()
    const { data: auth } = await sb.auth.getUser()
    const user = auth?.user
    if (!user) return null
    const { data: profile } = await sb.from('user_profiles').select(V_LEVEL_PROFILE_COLUMNS).eq('user_id', user.id).maybeSingle()
    const level = effectiveVLevel(profile as { current_v_level?: number | null; v_level_diagnosed_at?: string | null } | null)
    if (level === null) return { signedIn: true, level: null, passed: [] }
    // level_events 는 읽을 수 있을 때만 쓴다 — 못 읽으면 현재 칸 이하를 지나온 칸으로 본다.
    type LevelEvent = { from_level: number | null; to_level: number | null }
    let events: LevelEvent[] | null = null
    try {
      const res = await (sb as unknown as import('@supabase/supabase-js').SupabaseClient)
        .from('level_events')
        .select('from_level, to_level')
        .eq('user_id', user.id)
        .limit(200)
      if (!res.error && Array.isArray(res.data)) events = res.data as LevelEvent[]
    } catch {
      events = null
    }
    return { signedIn: true, level, passed: passedLevels(level, events) }
  } catch {
    return null
  }
}
