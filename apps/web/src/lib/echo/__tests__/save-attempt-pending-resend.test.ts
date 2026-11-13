// apps/web/src/lib/echo/__tests__/save-attempt-pending-resend.test.ts
//
// ACK 전에 떠난 시도의 대기열 · 같은 시도 id 재전송의 멱등(PK 23505 = 이미 저장됨).
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  user: 'user-a' as string | null,
  sessions: new Map<string, Record<string, unknown>>(),
  attempts: new Map<string, Record<string, unknown>>(),
  attemptCalls: 0,
  /** 다음 시도 INSERT: 'drop' = 커밋 뒤 응답 유실 · 'fail' = 커밋 안 됨 */
  nextAttempt: null as null | 'drop' | 'fail',
}))

function table(name: string) {
  const store = name === 'echo_match_sessions' ? h.sessions : h.attempts
  return {
    insert: (row: Record<string, unknown>) => {
      const run = () => {
        if (name === 'echo_match_attempts') {
          h.attemptCalls += 1
          const mode = h.nextAttempt
          h.nextAttempt = null
          if (mode === 'fail') return { data: null, error: { message: 'net', code: undefined } }
          if (store.has(row.id as string)) return { data: null, error: { message: 'dup', code: '23505' } }
          store.set(row.id as string, row)
          if (mode === 'drop') return { data: null, error: { message: 'lost', code: undefined } }
          return { data: null, error: null }
        }
        if (store.has(row.id as string)) return { data: null, error: { message: 'dup', code: '23505' } }
        store.set(row.id as string, row)
        return { data: { id: row.id }, error: null }
      }
      const p = Promise.resolve().then(run)
      return Object.assign(p, { select: () => ({ single: () => p }) })
    },
    update: () => ({ eq: async () => ({ error: null }) }),
  }
}

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    auth: { getUser: async () => ({ data: { user: h.user ? { id: h.user } : null } }) },
    from: table,
  }),
}))
vi.mock('@/lib/supabase/keepalive-client', () => ({ createKeepaliveClient: () => ({}) }))

const mem = new Map<string, string>()
vi.stubGlobal('window', {
  localStorage: {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
    removeItem: (k: string) => void mem.delete(k),
  },
})

import { capPerUser, clampCreatedAt, flushPendingEchoAttempts, readPendingEcho } from '../pending-attempts'
import type { PendingEchoAttempt } from '../pending-attempts'
import { saveEchoAttempt } from '../save-attempt'

const score = { pitch: 0.5, energy: 0.5, timing: 0.5, overall: 0.5 } as never
const NOW = Date.parse('2026-11-13T03:00:00.000Z')
const base = { sentenceId: 's1', attemptNumber: 1, score, createdAt: '2026-11-13T02:00:00.000Z' }

describe('EchoMatch 시도 — 대기열 · 멱등 재전송', () => {
  beforeEach(() => {
    h.user = 'user-a'
    h.sessions.clear()
    h.attempts.clear()
    h.attemptCalls = 0
    h.nextAttempt = null
    mem.clear()
  })

  it('정상 ACK → 행 1 · 대기열 비움 · created_at 은 시도 시각', async () => {
    const r = await saveEchoAttempt({ ...base, textId: 't1', attemptId: 'a-1' })
    expect(r.ok).toBe(true)
    expect([...h.attempts.keys()]).toEqual(['a-1'])
    expect(h.attempts.get('a-1')?.created_at).toBe(base.createdAt)
    expect(readPendingEcho()).toEqual([])
  })

  it('커밋 뒤 응답 유실 → 실패로 알림 · 같은 id 로 다시 저장하면 23505 = ACK · 행은 1개', async () => {
    h.nextAttempt = 'drop'
    const first = await saveEchoAttempt({ ...base, textId: 't2', attemptId: 'a-2' })
    expect(first.ok).toBe(false)
    expect(readPendingEcho().map((e) => e.attempt.id)).toEqual(['a-2'])
    const again = await saveEchoAttempt({ ...base, textId: 't2', attemptId: 'a-2' })
    expect(again.ok).toBe(true)
    expect(h.attempts.size).toBe(1)
    expect(readPendingEcho()).toEqual([])
  })

  it('겹친 같은 시도 두 번(연타 · StrictMode) → 둘 다 ACK · 행 1개', async () => {
    const [a, b] = await Promise.all([
      saveEchoAttempt({ ...base, textId: 't3', attemptId: 'a-3' }),
      saveEchoAttempt({ ...base, textId: 't3', attemptId: 'a-3' }),
    ])
    expect([a.ok, b.ok]).toEqual([true, true])
    expect(h.attempts.size).toBe(1)
    expect(h.sessions.size).toBe(1)
  })

  it('ACK 전에 떠남(전송 실패) → 다음 진입 flush 가 세션 · 시도를 같은 id 로 보낸다 · 두 번 flush 해도 1개', async () => {
    h.nextAttempt = 'fail'
    await saveEchoAttempt({ ...base, textId: 't4', attemptId: 'a-4' })
    expect(h.attempts.size).toBe(0)
    h.sessions.clear() // 세션 행도 없다고 가정(다음 진입 · 새 문서)
    expect(await flushPendingEchoAttempts({ now: () => NOW })).toBe(1)
    expect([...h.attempts.keys()]).toEqual(['a-4'])
    expect(h.sessions.size).toBe(1)
    expect(await flushPendingEchoAttempts({ now: () => NOW })).toBe(0)
    expect(h.attempts.size).toBe(1)
  })

  it('다른 계정으로 들어오면 남의 대기열은 보내지 않고 남겨 둔다 · 14일 지난 것은 버린다', async () => {
    h.nextAttempt = 'fail'
    await saveEchoAttempt({ ...base, textId: 't5', attemptId: 'a-5' })
    h.user = 'user-b'
    expect(await flushPendingEchoAttempts({ now: () => NOW })).toBe(0)
    expect(readPendingEcho()).toHaveLength(1)
    expect(await flushPendingEchoAttempts({ now: () => NOW + 15 * 86_400_000 })).toBe(0)
    expect(readPendingEcho()).toEqual([])
  })
})

describe('대기열 상한은 사용자별이고 created_at 은 [now-14일, now] 로 묶인다 (독립 리뷰 P2-2 · P2-5)', () => {
  const entry = (id: string, user: string): PendingEchoAttempt => ({
    session: { id: `s-${user}`, user_id: user, text_id: 't', library_book_id: null, total_sentences: null },
    attempt: {
      id, session_id: `s-${user}`, user_id: user, sentence_id: 'x', attempt_number: 1, pitch_score: null,
      energy_score: null, timing_score: null, overall_score: null, duration_ms: null, created_at: '2026-11-13T00:00:00.000Z',
    },
  })

  it('다른 계정 항목이 많아도 지금 사용자의 항목은 밀려나지 않는다', () => {
    const list = [entry('mine-1', 'me'), ...Array.from({ length: 80 }, (_, i) => entry(`o-${i}`, 'other')), entry('mine-2', 'me')]
    const out = capPerUser(list, 60)
    expect(out.filter((e) => e.attempt.user_id === 'me').map((e) => e.attempt.id)).toEqual(['mine-1', 'mine-2'])
    expect(out.filter((e) => e.attempt.user_id === 'other')).toHaveLength(60)
    expect(out.find((e) => e.attempt.id === 'o-0')).toBeUndefined() // 그 사용자의 가장 오래된 것부터
  })

  it('상한 안이면 아무것도 버리지 않는다', () => {
    const list = [entry('a', 'me'), entry('b', 'other')]
    expect(capPerUser(list, 1)).toBe(list)
  })

  it('미래 · 너무 오래된 · 잘못된 시각을 묶는다', () => {
    const now = Date.parse('2026-11-13T00:00:00.000Z')
    expect(clampCreatedAt('2027-01-01T00:00:00.000Z', now)).toBe('2026-11-13T00:00:00.000Z')
    expect(clampCreatedAt('2026-01-01T00:00:00.000Z', now)).toBe('2026-10-30T00:00:00.000Z')
    expect(clampCreatedAt('nope', now)).toBe('2026-11-13T00:00:00.000Z')
    expect(clampCreatedAt('2026-11-12T10:00:00.000Z', now)).toBe('2026-11-12T10:00:00.000Z')
  })
})
