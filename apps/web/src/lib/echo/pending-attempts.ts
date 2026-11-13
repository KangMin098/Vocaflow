// apps/web/src/lib/echo/pending-attempts.ts
//
// EchoMatch 시도 저장 대기열 — 서버 ACK 전에 화면을 떠나도 시도가 사라지지 않게 한다.
//   saveEchoAttempt 가 INSERT 직전에 시도를 여기 적고, ACK(성공 또는 PK 중복 23505 = 이미 저장됨)를 받으면 지운다.
//   다음에 따라 말하기 화면을 열면 flushPendingEchoAttempts 가 남은 것을 다시 보낸다.
// 멱등: 세션 · 시도 모두 **클라이언트가 만든 id(PK)** 로 INSERT 한다. 같은 id 를 다시 보내면 PK 중복(23505)이라
//   두 번 들어가지 않는다 — 스키마 변경 없이 기존 primary key 만으로 성립한다.
// 저장소 접근 실패(사생활 모드 · 차단)는 조용히 넘긴다 — 그때는 대기열 없이 예전처럼 동작한다.

'use client'

import { createClient } from '@/lib/supabase/client'

export const ECHO_PENDING_KEY = 'vf.echo.pending.v1'
/** 사용자별 상한 — 넉넉하게 둔다(한 세션 시도 수십 건 × 여러 세션). 이 수를 넘을 때만 그 사용자의 가장 오래된 것을 버리고 알린다. */
const MAX_ENTRIES_PER_USER = 500
const MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000

export interface PendingEchoSession {
  id: string
  user_id: string
  text_id: string
  library_book_id: string | null
  total_sentences: number | null
}

export interface PendingEchoAttemptRow {
  id: string
  session_id: string
  user_id: string
  sentence_id: string
  attempt_number: number
  pitch_score: number | null
  energy_score: number | null
  timing_score: number | null
  overall_score: number | null
  duration_ms: number | null
  created_at: string
}

export interface PendingEchoAttempt {
  session: PendingEchoSession
  attempt: PendingEchoAttemptRow
}

/** PK 중복 — 같은 id 가 이미 저장돼 있다(앞선 전송이 커밋됨). ACK 로 본다. */
export function isDuplicateKey(err: { code?: string } | null | undefined): boolean {
  return !!err && err.code === '23505'
}

function storage(): Storage | null {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null
  } catch {
    return null
  }
}

export function readPendingEcho(): PendingEchoAttempt[] {
  const s = storage()
  if (!s) return []
  try {
    const raw = s.getItem(ECHO_PENDING_KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (e): e is PendingEchoAttempt =>
        !!e && typeof e === 'object' && typeof (e as PendingEchoAttempt).attempt?.id === 'string' && typeof (e as PendingEchoAttempt).session?.id === 'string',
    )
  } catch {
    return []
  }
}

/**
 * 사용자별로 상한을 건다(2026-11-13 독립 리뷰 P2-2). 예전에는 전체 마지막 50건만 남겨, 다른 계정 항목이 많으면
 *   지금 사용자의 ACK 안 된 시도가 조용히 밀려났다. 이제 한 사용자의 항목은 그 사용자의 상한을 넘을 때만 가장 오래된 것부터 버리고 경고한다.
 */
export function capPerUser(list: PendingEchoAttempt[], cap: number = MAX_ENTRIES_PER_USER): PendingEchoAttempt[] {
  const count = new Map<string, number>()
  for (const e of list) count.set(e.attempt.user_id, (count.get(e.attempt.user_id) ?? 0) + 1)
  const over = new Map<string, number>()
  for (const [u, n] of count) if (n > cap) over.set(u, n - cap)
  if (over.size === 0) return list
  const out: PendingEchoAttempt[] = []
  for (const e of list) {
    const left = over.get(e.attempt.user_id) ?? 0
    if (left > 0) { over.set(e.attempt.user_id, left - 1); continue }
    out.push(e)
  }
  console.warn(`[echo] 저장 대기열이 사용자별 상한(${cap})을 넘어 가장 오래된 시도 ${list.length - out.length}건을 버렸습니다`)
  return out
}

/** 다시 보낼 때 클라이언트가 적은 created_at 을 [now-14일, now] 로 묶는다(P2-5) — 시계가 틀린 기기가 미래 · 먼 과거 시각을 남기지 않게. */
export function clampCreatedAt(createdAt: string, now: number): string {
  const t = Date.parse(createdAt)
  const lo = now - MAX_AGE_MS
  const v = !Number.isFinite(t) ? now : Math.min(now, Math.max(lo, t))
  return new Date(v).toISOString()
}

function writePendingEcho(list: PendingEchoAttempt[]): void {
  const s = storage()
  if (!s) return
  try {
    if (list.length === 0) s.removeItem(ECHO_PENDING_KEY)
    else s.setItem(ECHO_PENDING_KEY, JSON.stringify(capPerUser(list)))
  } catch {
    /* 용량 · 차단 — 대기열 없이 계속한다 */
  }
}

/** 시도를 대기열에 적는다(같은 시도 id 는 하나만). */
export function putPendingEcho(entry: PendingEchoAttempt): void {
  const list = readPendingEcho().filter((e) => e.attempt.id !== entry.attempt.id)
  list.push(entry)
  writePendingEcho(list)
}

export function dropPendingEcho(attemptId: string): void {
  const list = readPendingEcho()
  const next = list.filter((e) => e.attempt.id !== attemptId)
  if (next.length !== list.length) writePendingEcho(next)
}

let flushing: Promise<number> | null = null

/**
 * 남은 시도를 다시 보낸다 — 지금 로그인한 사용자의 것만(다른 계정 것은 그대로 둔다).
 * 세션 행 → 시도 행 순서로 id 를 그대로 INSERT 하고, 성공 또는 23505 면 대기열에서 지운다.
 * 오래된 것(14일)은 버린다. 동시에 두 번 불려도 한 번만 돈다. 보낸(ACK 된) 수를 돌려준다.
 */
export function flushPendingEchoAttempts(opts: { now?: () => number } = {}): Promise<number> {
  if (flushing) return flushing
  flushing = (async () => {
    const now = (opts.now ?? Date.now)()
    const all = readPendingEcho()
    const fresh = all.filter((e) => {
      const t = Date.parse(e.attempt.created_at)
      return Number.isFinite(t) && now - t <= MAX_AGE_MS
    })
    if (fresh.length !== all.length) writePendingEcho(fresh)
    if (fresh.length === 0) return 0
    const supabase = createClient()
    const { data } = await supabase.auth.getUser()
    const userId = data.user?.id
    if (!userId) return 0
    let acked = 0
    const sessionsDone = new Set<string>()
    for (const e of fresh) {
      if (e.attempt.user_id !== userId || e.session.user_id !== userId) continue
      try {
        if (!sessionsDone.has(e.session.id)) {
          const { error } = await supabase.from('echo_match_sessions').insert({ ...e.session, completed_sentences: 0 })
          if (error && !isDuplicateKey(error)) continue
          sessionsDone.add(e.session.id)
        }
        const { error } = await supabase
          .from('echo_match_attempts')
          .insert({ ...e.attempt, created_at: clampCreatedAt(e.attempt.created_at, now) })
        if (error && !isDuplicateKey(error)) continue
        dropPendingEcho(e.attempt.id)
        acked += 1
      } catch {
        /* 네트워크 — 다음 진입에 다시 */
      }
    }
    return acked
  })().finally(() => {
    flushing = null
  })
  return flushing
}
