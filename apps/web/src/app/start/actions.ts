// apps/web/src/app/start/actions.ts
// `/start` 배치 결과 저장(지시함 ⑫ 5단계) — 기존 열·함수만 쓴다(스키마 변경 없음).
//
// 쓰는 곳:
//   · `user_diagnostic_results` — 낱말 확인 응답(기존 /diagnostic 과 같은 모양 {question_id, knew}) + estimated_v_level
//   · `update_user_v_level(...)` — current_v_level · v_level_diagnosed_at · user_level_snapshots(기존 진단과 같은 경로)
//   · `user_profiles.audience_band`
//   · `level_events`(kind='placement') — 클라이언트 쓰기가 막힌 표라 서비스 롤로만 쓴다(마이그레이션 주석의 계약)
// 신원은 쿠키 세션의 getUser 만 믿는다 — 요청 본문의 사용자 id 는 받지 않는다.
// 응답 문항 id 는 실제 base_v_level 은행에 있는 것만 받고, 칸은 은행 값으로 다시 붙인다(클라이언트 칸을 믿지 않는다).
'use server'

import type { SupabaseClient } from '@supabase/supabase-js'

import { parsePlacementDraft } from '@/lib/learner/placement'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'

export type SavePlacementResult = { ok: true; level: number } | { ok: false; reason: 'login' | 'invalid' | 'failed' }

export async function savePlacement(raw: unknown): Promise<SavePlacementResult> {
  const draft = parsePlacementDraft(raw)
  if (!draft) return { ok: false, reason: 'invalid' }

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
    let resultId: string | null = null
    if (!draft.guardian && draft.answers.length > 0) {
      const { data: test, error: tErr } = await db
        .from('vrl_diagnostic_tests')
        .select('id')
        .eq('is_active', true)
        .eq('test_type', 'base_v_level')
        .limit(1)
        .maybeSingle()
      if (tErr || !test) return { ok: false, reason: 'failed' }
      const testId = (test as { id: string }).id
      const { data: qs, error: qErr } = await db
        .from('vrl_diagnostic_questions')
        .select('id, target_v_level')
        .eq('test_id', testId)
        .in(
          'id',
          draft.answers.map((a) => a.id),
        )
      if (qErr || !qs) return { ok: false, reason: 'failed' }
      const bank = new Map((qs as { id: string; target_v_level: number | null }[]).map((q) => [q.id, q.target_v_level]))
      if (draft.answers.some((a) => !bank.has(a.id) || bank.get(a.id) !== a.level)) return { ok: false, reason: 'invalid' }

      const { data: ins, error: insErr } = await db
        .from('user_diagnostic_results')
        .insert({
          user_id: user.id,
          test_id: testId,
          responses: draft.answers.map((a) => ({ question_id: a.id, knew: a.knew })),
          estimated_v_level: draft.measured,
        })
        .select('id')
        .single()
      if (insErr || !ins) return { ok: false, reason: 'failed' }
      resultId = (ins as { id: string }).id
    }

    const { data: before } = await db.from('user_profiles').select('current_v_level').eq('user_id', user.id).maybeSingle()
    const fromLevel = (before as { current_v_level: number | null } | null)?.current_v_level ?? null

    const known = draft.answers.filter((a) => a.knew).length
    const { data: snapId, error: lvErr } = await db.rpc('update_user_v_level', {
      p_user_id: user.id,
      p_new_level: draft.final,
      p_source: draft.guardian ? 'self_declared' : 'diagnostic',
      p_confidence: draft.answers.length ? Math.round((known / draft.answers.length) * 1000) / 1000 : null,
      p_reason: draft.guardian ? 'self_declared' : 'diagnostic',
      p_diagnostic_id: resultId,
      p_triggered_by: 'api',
      p_trigger_details: { flow: 'placement' },
    })
    if (lvErr) return { ok: false, reason: 'failed' }

    const { error: bandErr } = await db.from('user_profiles').update({ audience_band: draft.band }).eq('user_id', user.id)
    if (bandErr) console.error('[start] audience_band 저장 실패', bandErr.code ?? '')

    const { error: evErr } = await db.from('level_events').insert({
      user_id: user.id,
      kind: 'placement',
      from_level: fromLevel,
      to_level: draft.final,
      snapshot_id: typeof snapId === 'string' ? snapId : null,
      evidence: {
        source: 'placement',
        band: draft.band,
        path: draft.path,
        hypothesis: draft.hypothesis,
        measured: draft.measured,
        excerpt: draft.excerpt,
        guardian: draft.guardian,
        asked: draft.answers.length,
        known,
        diagnostic_result_id: resultId,
      },
    })
    if (evErr) console.error('[start] level_events 기록 실패', evErr.code ?? '')

    return { ok: true, level: draft.final }
  } catch (err) {
    console.error('[start] 배치 저장 실패', err instanceof Error ? err.message : '')
    return { ok: false, reason: 'failed' }
  }
}
