// apps/web/src/lib/csat/diagnosis/learner.ts
//
// 학습자 화면의 조회. 로그인 확인은 쿠키 클라이언트로 하고, **점수 · 등급은 서버(service role)가 Reveal Gate 를 거쳐 읽는다** —
// Reveal Gate ②(20261005170100)가 학습자 JWT 의 csat_dx_session.raw_score · grade 직접 조회를 회수하므로
// 홈 카드가 쿠키 클라이언트로 점수를 읽으면 그 뒤로 조회 오류가 된다. 보류 시험(오답 원인 Pilot 수집 중)의 기록은
// 개수 · 최근 회 모두에서 뺀다(DB 정책 csat_dx_session_own_select 와 같은 판정 — embargo-gate).

import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import type { HomeDiagnosis } from '@/components/csat/diagnosis/DiagnosisHomeCard'
import { examEmbargoDecision } from '@/lib/csat/embargo-gate'
import { keysetSelect } from '@/lib/supabase/keyset-select'
import { dropReadingOnly, loadReadingOnlySessionIds } from './reading-only'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'

/**
 * 로그인 판정 — `signed_out` 은 세션이 없음이 **확인된** 경우(AuthSessionMissingError · 오류 없이 user null)뿐이다.
 * 그 밖의 인증 조회 오류 · 예외는 `unavailable`(누구인지 모름) — 로그인한 학습자를 로그인 화면으로 보내거나 손님으로 그리지 않는다
 * (T-0413 · T-0474 와 같은 규칙). 화면은 「읽지 못했어요 · 다시 불러오기」 로 둔다.
 */
export type LearnerIdentity = 'ok' | 'signed_out' | 'unavailable'

export async function learnerSession(): Promise<{ db: SupabaseClient; userId: string | null; email: string | null; identity: LearnerIdentity }> {
  const db = (await createClient()) as unknown as SupabaseClient
  try {
    const { data, error } = await db.auth.getUser()
    if (error && (error as { name?: unknown }).name !== 'AuthSessionMissingError') return { db, userId: null, email: null, identity: 'unavailable' }
    const userId = data?.user?.id ?? null
    return { db, userId, email: userId ? data?.user?.email ?? null : null, identity: userId ? 'ok' : 'signed_out' }
  } catch {
    return { db, userId: null, email: null, identity: 'unavailable' }
  }
}

interface SessionKey { id: string; exam_id: string; taken_at: string; created_at: string }

/** 홈 카드 — 실패해도 홈을 깨뜨리지 않는다. 못 읽음(error)과 기록 없음(none)은 다른 상태다 */
export async function loadHomeDiagnosis(): Promise<HomeDiagnosis> {
  try {
    const { userId, identity } = await learnerSession()
    // 누구인지 확인하지 못한 것은 비로그인이 아니다 — 「기록 없음 · 로그인하면」 으로 안내하지 않는다
    if (identity === 'unavailable') return { kind: 'error' }
    if (!userId) return { kind: 'anon' }
    // userId 는 위 로그인 확인에서만 온다 — 서버 클라이언트는 그 학습자의 행만 읽는다
    const db = createAdminClient() as unknown as SupabaseClient
    // 점수 없이 기록 키만 먼저 — 보류 판정 전에 점수를 읽지 않는다
    const keys = await keysetSelect<SessionKey, string>(
      (cursor, limit) => {
        const q = db.from('csat_dx_session').select('id, exam_id, taken_at, created_at').eq('user_id', userId).not('exam_id', 'is', null).order('id').limit(limit)
        return cursor === null ? q : q.gt('id', cursor)
      },
      (r) => r.id,
      '홈 카드 기록',
    )
    // 판정 실패를 「기록 없음」으로 보이지 않는다 — 기록이 있는데 none 이면 학습자가 다시 입력한다(Codex P2)
    const { held, failed } = await examEmbargoDecision(keys.map((k) => k.exam_id))
    if (failed) return { kind: 'error' }
    // 독해만 넣은 응답지(v5 입력 · scope = reading)는 v4 입력에서 뺀다 — 듣기를 다 틀린 시험으로 읽지 않게(S8 §1-4). 범위 표시가 없는 기존 기록은 그대로다
    const visible = dropReadingOnly(keys.filter((k) => !held.has(k.exam_id)), await loadReadingOnlySessionIds(db, userId))
      .sort((a, b) => b.taken_at.localeCompare(a.taken_at) || b.created_at.localeCompare(a.created_at))
    const last = visible[0]
    if (!last) return { kind: 'none' }
    const [{ data: score, error: se }, { data: exam, error: ee }] = await Promise.all([
      db.from('csat_dx_session').select('raw_score, grade').eq('id', last.id).eq('user_id', userId).maybeSingle(),
      db.from('csat_exams').select('label').eq('id', last.exam_id).maybeSingle(),
    ])
    if (se) throw se
    if (ee) throw ee
    return {
      kind: 'has',
      count: visible.length,
      latest: { label: (exam?.label as string | undefined) ?? last.exam_id, raw: (score?.raw_score as number | null) ?? 0, grade: (score?.grade as number | null) ?? null, takenAt: last.taken_at },
    }
  } catch (e) {
    console.error('[csat-diagnosis] 홈 카드 조회 실패', e)
    return { kind: 'error' }
  }
}
