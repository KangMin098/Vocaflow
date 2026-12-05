// apps/web/src/lib/learner/shell-band-query.ts
//
// 셸(상단 막대 · 사다리 띠 · 하단 탭)이 쓰는 학습자 구간과 칸 — 요청당 한 번(cache()).
// 구간은 `user_profiles.audience_band`, 진단 여부는 `isVLevelDiagnosed` 정본을 쓴다.
// 내 칸 이름은 진단된 학습자에게만 `vocaflow_levels.capability_name_ko` 한 행을 더 읽는다.

import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'
import { cache } from 'react'

import { AUDIENCE_BANDS, type AudienceBand } from '@/lib/learner/audience'
import type { ShellBand } from '@/lib/learner/ladder-ribbon'
import { effectiveVLevel, isVLevelDiagnosed } from '@/lib/learner/v-level-diagnosed'
import { createClient } from '@/lib/supabase/server'

export type { ShellBand }

function asBand(v: unknown): AudienceBand | null {
  return typeof v === 'string' && (AUDIENCE_BANDS as readonly string[]).includes(v) ? (v as AudienceBand) : null
}

/** 비로그인이면 null. 조회 실패는 구간 없음·미진단으로 읽는다(셸을 깨지 않는다). */
export const fetchShellBand = cache(async (): Promise<ShellBand | null> => {
  const client = await createClient()
  const {
    data: { user },
  } = await client.auth.getUser()
  if (!user) return null

  const db = client as unknown as SupabaseClient
  const { data: profile } = await db
    .from('user_profiles')
    .select('audience_band, current_v_level, v_level_diagnosed_at')
    .eq('user_id', user.id)
    .maybeSingle()

  const p = (profile ?? null) as {
    audience_band?: string | null
    current_v_level?: number | null
    v_level_diagnosed_at?: string | null
  } | null
  const diagnosed = isVLevelDiagnosed(p)
  const vLevel = effectiveVLevel(p)

  let capabilityName: string | null = null
  if (diagnosed && vLevel != null) {
    const { data: level } = await db
      .from('vocaflow_levels')
      .select('capability_name_ko')
      .eq('level', vLevel)
      .maybeSingle()
    const name = (level as { capability_name_ko?: string | null } | null)?.capability_name_ko
    capabilityName = typeof name === 'string' && name.trim() ? name.trim() : null
  }

  return { band: asBand(p?.audience_band), diagnosed, vLevel, capabilityName }
})
