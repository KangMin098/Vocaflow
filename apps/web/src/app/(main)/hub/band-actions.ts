// apps/web/src/app/(main)/hub/band-actions.ts
// 구간 전환 수락(segment-design 3막 L) — 기존 열·표만 쓴다(스키마 변경 없음).
//
// 쓰는 곳:
//   · `user_profiles.audience_band` — 제안된 다음 구간
//   · `level_events` — 칸이 바뀌지 않는 사건이라 kind='check'(제약 level_events_kind_check 의 허용값),
//     evidence.source='band_change' 로 구간 전환임을 밝힌다. 클라이언트 쓰기가 막힌 표라 서비스 롤로만 쓴다.
// 신원은 쿠키 세션의 getUser 만 믿는다. 요청은 `{ to }` 만 받고, 서버가 프로필을 다시 읽어
// 같은 제안(`bandTransition`)이 나오는 경우에만 저장한다 — 임의 구간으로 바꾸는 통로가 아니다.
'use server'

import type { SupabaseClient } from '@supabase/supabase-js'

import { asAudienceBand, bandTransition, parseBandChange } from '@/lib/learner/hub-composition'
import { isVLevelDiagnosed, effectiveVLevel } from '@/lib/learner/v-level-diagnosed'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'

export type BandChangeResult = { ok: true } | { ok: false; reason: 'login' | 'invalid' | 'failed' }

export async function acceptBandChange(raw: unknown): Promise<BandChangeResult> {
  const req = parseBandChange(raw)
  if (!req) return { ok: false, reason: 'invalid' }

  const {
    data: { user },
  } = await (await createClient()).auth.getUser()
  if (!user) return { ok: false, reason: 'login' }

  let db: SupabaseClient
  try {
    db = createAdminClient() as unknown as SupabaseClient
  } catch {
    return { ok: false, reason: 'failed' }
  }

  try {
    const { data: profile, error: pErr } = await db
      .from('user_profiles')
      .select('audience_band, current_v_level, v_level_diagnosed_at')
      .eq('user_id', user.id)
      .maybeSingle()
    if (pErr || !profile) return { ok: false, reason: 'failed' }
    const p = profile as { audience_band?: string | null; current_v_level?: number | null; v_level_diagnosed_at?: string | null }

    const proposal = bandTransition(asAudienceBand(p.audience_band), effectiveVLevel(p), isVLevelDiagnosed(p))
    if (!proposal || proposal.to !== req.to) return { ok: false, reason: 'invalid' }

    const { error: bandErr } = await db.from('user_profiles').update({ audience_band: proposal.to }).eq('user_id', user.id)
    if (bandErr) return { ok: false, reason: 'failed' }

    const { error: evErr } = await db.from('level_events').insert({
      user_id: user.id,
      kind: 'check',
      from_level: proposal.level,
      to_level: proposal.level,
      evidence: { source: 'band_change', from_band: proposal.from, to_band: proposal.to, level: proposal.level },
    })
    if (evErr) console.error('[hub] level_events 구간 전환 기록 실패', evErr.code ?? '')

    return { ok: true }
  } catch (err) {
    console.error('[hub] 구간 전환 저장 실패', err instanceof Error ? err.message : '')
    return { ok: false, reason: 'failed' }
  }
}
