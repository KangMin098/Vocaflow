// apps/web/src/app/api/echo/session-close/route.ts
//
// @auth learner — 쿠키 세션으로만 사용자를 읽는다. 본문의 어떤 값도 사용자 식별에 쓰지 않는다.
//
// **EchoMatch 세션 마감 수신구 — 떠나는 길의 `navigator.sendBeacon` 이 도착하는 자리.**
//
// ── 왜 필요한가 (실측 2026-11-11 J06 실환경) ─────────────────────────────
// 떠날 때 세션 마감을 Supabase REST 로 직접 PATCH 했는데(keepalive fetch), 그 요청은 apikey · authorization 헤더 때문에
// CORS 사전요청(OPTIONS)이 먼저 가야 하고 문서가 해제되는 순간에는 그 두 단계가 보장되지 않는다 — 엣지 로그에 시도별
// 집계 PATCH 두 건만 남고 마감 요청은 한 건도 도착하지 않아 세션이 `ended_at null` 로 열려 있었다.
// `sendBeacon` 은 같은 출처로 쿠키를 실어 **문서가 사라져도 브라우저가 끝까지 보내는** 유일한 경로다. 그래서 서버가
// 쿠키 세션으로 사용자를 읽고 RLS 아래에서 그 사용자의 세션 행만 갱신한다(service_role 없음).
//
// ── 받는 것 ────────────────────────────────────────────────────────────
// { sessionId: uuid, patch: { completed_sentences, total_sentences, avg_*_score, best/worst_sentence_score, retried_sentence_ids, ended_at } }
// 값은 숫자·null·uuid 문자열 배열·ISO 시각만. 모양이 다르면 버린다(204 — beacon 은 응답을 읽지 못한다 · 이유는 서버 로그).
//
// ── 절대 하지 않는 것 ─────────────────────────────────────────────────
// · 클라이언트가 보낸 사용자 id 를 믿지 않는다 — 갱신 조건은 RLS(echo_match_sessions.user_id = auth.uid()) 가 건다.
// · 시도(echo_match_attempts)를 만들거나 지우지 않는다 — 마감은 세션 행의 집계 · 종료 시각뿐이다.

import { NextResponse } from 'next/server'

import { createClient } from '@/lib/supabase/server'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const MAX_BODY_BYTES = 8 * 1024
const MAX_RETRIED = 500

export interface EchoSessionClosePatch {
  completed_sentences: number
  total_sentences: number | null
  avg_pitch_score: number | null
  avg_energy_score: number | null
  avg_timing_score: number | null
  avg_overall_score: number | null
  best_sentence_score: number | null
  worst_sentence_score: number | null
  retried_sentence_ids: string[]
  ended_at: string
}

const numberOrNull = (v: unknown): v is number | null => v === null || (typeof v === 'number' && Number.isFinite(v))
const countLike = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 10_000

/** 본문 → 검증된 마감 payload. 하나라도 어긋나면 null(버린다). */
export function parseSessionClose(body: unknown): { sessionId: string; patch: EchoSessionClosePatch } | null {
  if (typeof body !== 'object' || body === null) return null
  const { sessionId, patch } = body as { sessionId?: unknown; patch?: unknown }
  if (typeof sessionId !== 'string' || !UUID.test(sessionId)) return null
  if (typeof patch !== 'object' || patch === null) return null
  const p = patch as Record<string, unknown>
  if (!countLike(p.completed_sentences)) return null
  if (!(p.total_sentences === null || countLike(p.total_sentences))) return null
  for (const k of ['avg_pitch_score', 'avg_energy_score', 'avg_timing_score', 'avg_overall_score', 'best_sentence_score', 'worst_sentence_score'] as const) {
    if (!numberOrNull(p[k])) return null
  }
  const retried = p.retried_sentence_ids
  if (!Array.isArray(retried) || retried.length > MAX_RETRIED || !retried.every((id) => typeof id === 'string' && id.length <= 64)) return null
  if (typeof p.ended_at !== 'string' || Number.isNaN(Date.parse(p.ended_at))) return null
  return {
    sessionId,
    patch: {
      completed_sentences: p.completed_sentences,
      total_sentences: p.total_sentences as number | null,
      avg_pitch_score: p.avg_pitch_score as number | null,
      avg_energy_score: p.avg_energy_score as number | null,
      avg_timing_score: p.avg_timing_score as number | null,
      avg_overall_score: p.avg_overall_score as number | null,
      best_sentence_score: p.best_sentence_score as number | null,
      worst_sentence_score: p.worst_sentence_score as number | null,
      retried_sentence_ids: retried as string[],
      ended_at: new Date(p.ended_at).toISOString(),
    },
  }
}

/** beacon 은 응답을 읽지 못한다 — 어떤 경우에도 204. 이유는 서버 로그에만. */
function done(): NextResponse {
  return new NextResponse(null, { status: 204, headers: { 'cache-control': 'no-store' } })
}

export async function POST(req: Request) {
  const length = Number(req.headers.get('content-length') ?? '0')
  if (Number.isFinite(length) && length > MAX_BODY_BYTES) return done()
  let body: unknown
  try {
    const text = await req.text()
    if (text.length > MAX_BODY_BYTES) return done()
    body = JSON.parse(text)
  } catch {
    return done()
  }
  const parsed = parseSessionClose(body)
  if (!parsed) return done()

  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) return done()
    // RLS: 본인 세션만 갱신된다. 이미 닫힌 세션(ended_at 있음)은 그대로 둔다 — 완주 마감이 떠남 마감보다 앞선다(멱등).
    const { error } = await supabase
      .from('echo_match_sessions')
      .update(parsed.patch)
      .eq('id', parsed.sessionId)
      .eq('user_id', user.id)
      .is('ended_at', null)
    if (error) console.error('[echo/session-close] update failed:', error.message)
  } catch (e) {
    console.error('[echo/session-close] failed:', e instanceof Error ? e.message : String(e))
  }
  return done()
}
