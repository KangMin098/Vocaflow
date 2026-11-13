// apps/web/src/lib/echo/save-attempt.ts
//
// EchoMatch 점수 적재 — 세션 ensure + attempt INSERT + 세션 집계 **점진** 갱신 + 마감.
// 비로그인 사용자는 silent skip.
//
// 마감이 이동과 무관하게 남도록(2026-11-10 실환경 J06 실측 결함):
//   예전엔 언마운트 cleanup 에서 getUser → attempts select → sessions update 세 단계를 돌렸다. 전체 페이지 이동이면
//   브라우저가 문서를 해제하며 끊겨 세션이 ended_at null · completed_sentences 0 으로 영영 열려 있었다.
//   지금은 ① 시도 INSERT 가 성공할 때마다 그 자리에서 집계(완료 문장 수 · 평균/최고/최저 · 재시도 문장)를 update 하고
//   ② ended_at 은 마지막 문장까지 점수가 나오면(완주) 즉시, 그 전에 떠나면 keepalive 클라이언트로 **사전 조회 없이** PATCH 1회만 보낸다.
//   집계는 클라이언트가 가진 시도 목록으로 계산한다(select 없음) — 같은 값을 두 번 보내도 결과가 같다(멱등).

'use client'

import { createClient } from '@/lib/supabase/client'
import { createKeepaliveClient } from '@/lib/supabase/keepalive-client'

import type { ComparisonScore } from './dtw-comparator'
import { dropPendingEcho, isDuplicateKey, putPendingEcho } from './pending-attempts'

interface SaveContext {
  textId: string
  libraryBookId?: string | null
  sentenceId: string
  attemptNumber: number
  score: ComparisonScore
  durationMs?: number
  /**
   * 이 시도를 한 사람(화면이 잡은 글의 주인). 주면 지금 로그인 사용자와 같을 때만 쓴다 —
   * 녹음이 끝나는 사이 계정이 바뀌어도 A 의 시도가 B 의 행으로 들어가지 않는다.
   */
  expectedUserId?: string | null
  /** 이 텍스트의 문장 수. 주면 고유 문장 수가 여기 닿는 순간(완주) ended_at 을 즉시 적는다. */
  totalSentences?: number | null
  /** 시각 주입(기본 실제 시계) — ended_at 에 쓴다. */
  now?: () => Date
  /**
   * 이 시도의 행 id(클라이언트 생성 · PK). 같은 시도를 다시 보낼 때 같은 값을 주면 PK 중복(23505)으로
   * 두 번 들어가지 않는다(멱등 재전송). 없으면 새로 만든다.
   */
  attemptId?: string
  /** 시도가 끝난 시각(ISO) — 재전송이 늦게 가도 원래 날짜로 남게 created_at 에 싣는다. */
  createdAt?: string
}

/** 세션 하나의 시도 기록(집계 입력) — INSERT 가 성공한 시도만 넣는다. */
interface AttemptRecord {
  id?: string
  sentenceId: string
  attemptNumber: number
  pitch: number
  energy: number
  timing: number
  overall: number
}

interface SessionState {
  id: string
  attempts: AttemptRecord[]
  totalSentences: number | null
  /** 완주(또는 마감 요청)로 정해진 종료 시각. 한 번 정해지면 바꾸지 않는다. */
  endedAt: string | null
}

/** 세션 집계 — echo_match_sessions 의 통계 컬럼(ended_at 제외). 시도가 없으면 통계는 null 로 둔다. */
export interface EchoSessionSummary {
  completed_sentences: number
  avg_pitch_score: number | null
  avg_energy_score: number | null
  avg_timing_score: number | null
  avg_overall_score: number | null
  best_sentence_score: number | null
  worst_sentence_score: number | null
  retried_sentence_ids: string[]
}

/**
 * 진행 중 세션 — (사용자, 텍스트) 한 쌍에 한 세션. 없으면 다음 호출에서 생성.
 * 사용자까지 키에 넣는다: attempts RLS 는 user_id 만 보고 session 소유는 보지 않아,
 * 텍스트만으로 키를 잡으면 같은 탭에서 계정이 바뀐 뒤 B 의 시도가 A 의 세션에 붙는다.
 */
const sessions = new Map<string, SessionState>()
const sessionCreating = new Map<string, Promise<{ ok: true; id: string } | { ok: false; reason: string }>>()
/** 세션 생성 응답을 기다리는 사이 마감이 요청됐다 — 생성이 끝나면 그 시도의 집계에 ended_at 을 함께 싣는다. */
const closeWhileCreating = new Map<string, string>()
const cacheKey = (userId: string, textId: string) => `${userId}:${textId}`
/** 세션 행 id(클라이언트 생성) — 생성이 실패해 다시 보내도 같은 id 라 세션이 둘 생기지 않는다. */
const plannedSessionIds = new Map<string, string>()
const newId = () => crypto.randomUUID()

/** 시도 목록 → 세션 집계. 순수 함수 — 같은 입력이면 같은 값(두 번 보내도 멱등). */
export function summarizeEchoAttempts(attempts: readonly AttemptRecord[]): EchoSessionSummary {
  if (attempts.length === 0) {
    return {
      completed_sentences: 0,
      avg_pitch_score: null,
      avg_energy_score: null,
      avg_timing_score: null,
      avg_overall_score: null,
      best_sentence_score: null,
      worst_sentence_score: null,
      retried_sentence_ids: [],
    }
  }
  const avg = (pick: (a: AttemptRecord) => number) => attempts.reduce((s, a) => s + pick(a), 0) / attempts.length
  const overalls = attempts.map((a) => a.overall)
  const retried: string[] = []
  for (const a of attempts) {
    if (a.attemptNumber > 1 && !retried.includes(a.sentenceId)) retried.push(a.sentenceId)
  }
  return {
    completed_sentences: new Set(attempts.map((a) => a.sentenceId)).size,
    avg_pitch_score: avg((a) => a.pitch),
    avg_energy_score: avg((a) => a.energy),
    avg_timing_score: avg((a) => a.timing),
    avg_overall_score: avg((a) => a.overall),
    best_sentence_score: Math.max(...overalls),
    worst_sentence_score: Math.min(...overalls),
    retried_sentence_ids: retried,
  }
}

const num = (v: number | null | undefined) => (typeof v === 'number' && !Number.isNaN(v) ? v : 0)

export async function saveEchoAttempt(ctx: SaveContext): Promise<{ ok: boolean; reason?: string }> {
  const supabase = createClient()
  const { data: userData } = await supabase.auth.getUser()
  const userId = userData.user?.id
  if (!userId) return { ok: false, reason: 'unauthenticated' }
  if (ctx.expectedUserId !== undefined && ctx.expectedUserId !== userId) return { ok: false, reason: 'owner-mismatch' }

  // 세션 ensure — 첫 저장 응답 전에 다음 시도가 오면(다시 녹음) 둘 다 캐시를 놓쳐 세션이 두 개 생기고,
  // 시도가 갈라져 집계가 한쪽만 셌다. 진행 중인 생성 약속을 같은 키로 공유한다(실패면 비워 다음 호출이 다시 만든다).
  const key = cacheKey(userId, ctx.textId)
  let state = sessions.get(key)
  if (!state) {
    let creating = sessionCreating.get(key)
    if (!creating) {
      let planned = plannedSessionIds.get(key)
      if (!planned) {
        planned = newId()
        plannedSessionIds.set(key, planned)
      }
      const plannedId = planned
      creating = (async () => {
        const { data: session, error: sErr } = await supabase
          .from('echo_match_sessions')
          .insert({
            id: plannedId,
            user_id: userId,
            text_id: ctx.textId,
            library_book_id: ctx.libraryBookId ?? null,
            total_sentences: ctx.totalSentences ?? null,
            completed_sentences: 0,
          })
          .select('id')
          .single()
        // 23505 = 앞선 전송(응답 유실)이 이미 이 id 로 만들었다 → 그 세션을 쓴다.
        if (isDuplicateKey(sErr)) {
          if (!sessions.has(key)) sessions.set(key, { id: plannedId, attempts: [], totalSentences: ctx.totalSentences ?? null, endedAt: null })
          plannedSessionIds.delete(key)
          return { ok: true as const, id: plannedId }
        }
        if (sErr || !session) return { ok: false as const, reason: sErr?.message ?? 'session insert failed' }
        const id = (session as { id: string }).id
        plannedSessionIds.delete(key)
        if (!sessions.has(key)) sessions.set(key, { id, attempts: [], totalSentences: ctx.totalSentences ?? null, endedAt: null })
        return { ok: true as const, id }
      })().finally(() => sessionCreating.delete(key))
      sessionCreating.set(key, creating)
    }
    const made = await creating
    if (!made.ok) return { ok: false, reason: made.reason }
    state = sessions.get(key)
    if (!state) return { ok: false, reason: 'session state missing' }
  }
  const sessionId = state.id

  // attempt INSERT — 클라이언트 id 로 넣는다. 보내기 전에 대기열(localStorage)에 적어 두고 ACK 를 받으면 지운다:
  //   응답 전에 떠나도 다음 진입에서 같은 id 로 다시 보낸다(pending-attempts.ts). 23505 = 이미 저장됨(ACK).
  const attemptId = ctx.attemptId ?? newId()
  const createdAt = ctx.createdAt ?? (ctx.now ?? (() => new Date()))().toISOString()
  const row = {
    id: attemptId,
    session_id: sessionId,
    user_id: userId,
    sentence_id: ctx.sentenceId,
    attempt_number: ctx.attemptNumber,
    pitch_score: ctx.score.pitch,
    energy_score: ctx.score.energy,
    timing_score: ctx.score.timing,
    overall_score: ctx.score.overall,
    duration_ms: ctx.durationMs ?? null,
    created_at: createdAt,
  }
  putPendingEcho({
    session: {
      id: sessionId,
      user_id: userId,
      text_id: ctx.textId,
      library_book_id: ctx.libraryBookId ?? null,
      total_sentences: state.totalSentences ?? ctx.totalSentences ?? null,
    },
    attempt: { ...row, pitch_score: row.pitch_score ?? null, energy_score: row.energy_score ?? null, timing_score: row.timing_score ?? null, overall_score: row.overall_score ?? null },
  })
  const { error: aErr } = await supabase.from('echo_match_attempts').insert(row)
  if (aErr && !isDuplicateKey(aErr)) return { ok: false, reason: aErr.message }
  dropPendingEcho(attemptId)

  // 점진 집계 — 이 시도까지의 목록으로 세션 통계를 그 자리에서 적는다. 이동 중 끊겨도 마지막 저장 시점의 집계는 남는다.
  //   실패는 시도 저장(이미 커밋)을 되돌리지 않고 다시 보내지도 않는다 — 다음 시도의 집계가 같은 값을 다시 싣는다.
  // 같은 시도를 다시 보내 ACK 받았으면(재시도 · 겹친 전송) 집계에 두 번 넣지 않는다.
  if (!state.attempts.some((a) => a.id === attemptId)) state.attempts.push({
    id: attemptId,
    sentenceId: ctx.sentenceId,
    attemptNumber: ctx.attemptNumber,
    pitch: num(ctx.score.pitch),
    energy: num(ctx.score.energy),
    timing: num(ctx.score.timing),
    overall: num(ctx.score.overall),
  })
  if (typeof ctx.totalSentences === 'number' && ctx.totalSentences > 0) state.totalSentences = ctx.totalSentences
  const summary = summarizeEchoAttempts(state.attempts)
  const now = ctx.now ?? (() => new Date())
  const requestedClose = closeWhileCreating.get(key)
  if (requestedClose !== undefined) {
    closeWhileCreating.delete(key)
    if (!state.endedAt) state.endedAt = requestedClose
  } else if (!state.endedAt && state.totalSentences !== null && summary.completed_sentences >= state.totalSentences) {
    // 완주 — 마지막 문장까지 점수가 나왔다. 떠나기를 기다리지 않고 지금 닫는다.
    state.endedAt = now().toISOString()
  }
  // ended_at 은 정해졌을 때만 싣는다 — 늦게 도착한 집계 PATCH 가 먼저 간 마감의 ended_at 을 null 로 되돌리지 않게.
  const patch = {
    ...summary,
    total_sentences: state.totalSentences,
    ...(state.endedAt ? { ended_at: state.endedAt } : {}),
  }
  try {
    await supabase.from('echo_match_sessions').update(patch).eq('id', sessionId)
  } catch {
    /* 집계 실패 — 시도는 이미 저장됐다. 다음 시도 또는 마감이 같은 값을 다시 싣는다. */
  }
  if (requestedClose !== undefined) sessions.delete(key)

  return { ok: true }
}

/**
 * 세션 마감 — 떠나는 길에 부른다(언마운트 cleanup · pagehide). 동기적으로 마감 1회를 보내고 돌아온다:
 *   ① `navigator.sendBeacon('/api/echo/session-close')` — 같은 출처 · 쿠키 세션 · 문서가 사라져도 브라우저가 끝까지 보낸다
 *      (2026-11-11 실측: Supabase REST 로 직접 보내는 keepalive PATCH 는 CORS 사전요청이 필요해 떠나는 순간 한 건도 도착하지 않았다)
 *   ② sendBeacon 이 없거나 큐에 넣지 못하면(false) keepalive 클라이언트 PATCH 로 대신 보낸다.
 * 사전 조회(getUser · select)가 없다 — 문서가 해제되는 순간이라 비동기 단계는 하나도 보장되지 않는다.
 *
 * - 캐시된 세션(사용자 · 텍스트 키)이 없으면 아무것도 보내지 않는다(다른 계정의 세션은 건드리지 않는다).
 * - 보낸 뒤 캐시를 비운다 → 같은 떠남에서 두 번째 호출(pagehide 뒤 cleanup)은 보내지 않는다. 그래도 두 번 가면 같은 값이다.
 * - 세션 생성 응답을 기다리는 중이면 마감을 예약한다 — 그 시도의 집계가 ended_at 을 함께 싣는다.
 * - 실패 · 예외는 전파하지 않고 다시 보내지 않는다(응답을 받을 수 없는 요청이다).
 *
 * @returns 보냈으면(또는 예약했으면) true.
 */
export function finalizeEchoSession(input: { textId: string; userId: string | null | undefined; now?: () => Date }): boolean {
  if (!input.userId) return false
  const key = cacheKey(input.userId, input.textId)
  const now = input.now ?? (() => new Date())
  const state = sessions.get(key)
  if (!state) {
    if (sessionCreating.has(key) && !closeWhileCreating.has(key)) {
      closeWhileCreating.set(key, now().toISOString())
      return true
    }
    return false
  }
  sessions.delete(key)
  const patch = {
    ...summarizeEchoAttempts(state.attempts),
    total_sentences: state.totalSentences,
    ended_at: state.endedAt ?? now().toISOString(),
  }
  if (sendCloseBeacon(state.id, patch)) return true
  try {
    const client = createKeepaliveClient()
    void client
      .from('echo_match_sessions')
      .update(patch)
      .eq('id', state.id)
      .then(
        () => undefined,
        () => undefined,
      )
  } catch {
    /* 클라이언트 생성 · 전송 예외 — 떠나는 길이라 알릴 곳이 없다. 전파하지 않는다. */
  }
  return true
}

/** 마감 beacon 주소 — 같은 출처의 서버 라우트(app/api/echo/session-close). */
export const ECHO_SESSION_CLOSE_PATH = '/api/echo/session-close'

/**
 * 떠나는 길의 마감을 `navigator.sendBeacon` 으로 큐에 넣는다 — 같은 출처라 쿠키 세션이 실리고 사전요청이 없다.
 * 큐에 들어갔으면 true. sendBeacon 이 없거나(비브라우저 · 구형) 큐가 거부하면 false → 호출자가 keepalive 로 대신 보낸다.
 */
function sendCloseBeacon(sessionId: string, patch: EchoSessionSummary & { total_sentences: number | null; ended_at: string }): boolean {
  try {
    const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { sendBeacon?: (url: string, data: BodyInit) => boolean }) : null
    if (!nav || typeof nav.sendBeacon !== 'function') return false
    const body = new Blob([JSON.stringify({ sessionId, patch })], { type: 'application/json' })
    return nav.sendBeacon(ECHO_SESSION_CLOSE_PATH, body) === true
  } catch {
    return false
  }
}
