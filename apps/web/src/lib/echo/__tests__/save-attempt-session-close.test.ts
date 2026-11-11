// apps/web/src/lib/echo/__tests__/save-attempt-session-close.test.ts
// @vitest-environment node
//
// 세션 마감이 화면 이동과 무관하게 남는다(2026-11-10 실환경 J06 실측 결함 — 떠난 뒤 세션이 ended_at null · 완료 0 으로 열려 있었다).
//   ① 시도 INSERT 가 성공할 때마다 세션 집계를 그 자리에서 update 한다(값은 클라이언트의 시도 목록으로 계산 · select 없음)
//   ② 마지막 문장까지 점수가 나오면 ended_at 을 즉시 적는다(시각 주입)
//   ③ 떠나는 길의 마감은 사전 조회(getUser · select) 없이 keepalive 클라이언트로 PATCH 1회뿐 · 두 번째 호출은 보내지 않는다
//   ④ 집계 · 마감 실패는 다시 보내지 않고 예외를 전파하지 않는다
//   ⑤ 브라우저에 sendBeacon 이 있으면 떠나는 길의 마감은 같은 출처 /api/echo/session-close 로 1회 beacon(쿠키 세션 · 사전요청 없음) — keepalive 는 폴백
//      (2026-11-11 실측: Supabase REST 직접 keepalive PATCH 는 CORS 사전요청 때문에 떠나는 순간 도착하지 않았다)
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

type Update = { table: string; patch: Record<string, unknown>; id: string }

const h = vi.hoisted(() => ({
  uid: 'user-a' as string | null,
  getUserCalls: 0,
  selectCalls: 0,
  sessionInserts: [] as Array<Record<string, unknown>>,
  attemptInserts: [] as Array<Record<string, unknown>>,
  updates: [] as Update[],
  updateFails: false,
  sessionInsertDelayMs: 0,
  keepalive: {
    created: 0,
    createThrows: false,
    updateRejects: false,
    getUserCalls: 0,
    selectCalls: 0,
    updates: [] as Update[],
  },
}))

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    auth: {
      getUser: async () => {
        h.getUserCalls += 1
        return { data: { user: h.uid ? { id: h.uid } : null } }
      },
    },
    from: (table: string) => ({
      select: () => {
        h.selectCalls += 1
        return { eq: async () => ({ data: [], error: null }) }
      },
      insert: (row: Record<string, unknown>) => {
        if (table === 'echo_match_sessions') {
          h.sessionInserts.push(row)
          const id = `session-${h.sessionInserts.length}`
          const delay = h.sessionInsertDelayMs
          return {
            select: () => ({
              single: async () => {
                if (delay > 0) await new Promise((r) => setTimeout(r, delay))
                return { data: { id }, error: null }
              },
            }),
          }
        }
        h.attemptInserts.push(row)
        return Promise.resolve({ error: null })
      },
      update: (patch: Record<string, unknown>) => ({
        eq: async (_col: string, id: string) => {
          if (h.updateFails) throw new Error('aggregate update failed')
          h.updates.push({ table, patch, id })
          return { error: null }
        },
      }),
    }),
  }),
}))

vi.mock('@/lib/supabase/keepalive-client', () => ({
  createKeepaliveClient: () => {
    if (h.keepalive.createThrows) throw new Error('no window')
    h.keepalive.created += 1
    return {
      auth: {
        getUser: async () => {
          h.keepalive.getUserCalls += 1
          return { data: { user: null } }
        },
      },
      from: (table: string) => ({
        select: () => {
          h.keepalive.selectCalls += 1
          return { eq: async () => ({ data: [], error: null }) }
        },
        update: (patch: Record<string, unknown>) => ({
          eq: (_col: string, id: string) => {
            h.keepalive.updates.push({ table, patch, id })
            return h.keepalive.updateRejects ? Promise.reject(new Error('lost')) : Promise.resolve({ error: null })
          },
        }),
      }),
    }
  },
}))

import { ECHO_SESSION_CLOSE_PATH, finalizeEchoSession, saveEchoAttempt, summarizeEchoAttempts } from '../save-attempt'

const T0 = new Date('2026-11-10T09:00:00.000Z')
const now = () => T0
const score = (overall: number, pitch = overall, energy = overall, timing = overall) => ({ pitch, energy, timing, overall })

let n = 0
const text = () => `text-${n}`

beforeEach(() => {
  n += 1
  h.uid = 'user-a'
  h.getUserCalls = 0
  h.selectCalls = 0
  h.sessionInserts.length = 0
  h.attemptInserts.length = 0
  h.updates.length = 0
  h.updateFails = false
  h.sessionInsertDelayMs = 0
  h.keepalive.created = 0
  h.keepalive.createThrows = false
  h.keepalive.updateRejects = false
  h.keepalive.getUserCalls = 0
  h.keepalive.selectCalls = 0
  h.keepalive.updates.length = 0
})

describe('summarizeEchoAttempts — 집계는 순수 · 멱등', () => {
  it('고유 문장 수 · 평균 · 최고/최저 · 재시도 문장(중복 없음)', () => {
    const rows = [
      { sentenceId: 's1', attemptNumber: 1, pitch: 60, energy: 70, timing: 80, overall: 70 },
      { sentenceId: 's1', attemptNumber: 2, pitch: 80, energy: 90, timing: 100, overall: 90 },
      { sentenceId: 's1', attemptNumber: 3, pitch: 80, energy: 90, timing: 100, overall: 90 },
      { sentenceId: 's2', attemptNumber: 1, pitch: 40, energy: 50, timing: 60, overall: 50 },
    ]
    const a = summarizeEchoAttempts(rows)
    expect(a).toEqual({
      completed_sentences: 2,
      avg_pitch_score: 65,
      avg_energy_score: 75,
      avg_timing_score: 85,
      avg_overall_score: 75,
      best_sentence_score: 90,
      worst_sentence_score: 50,
      retried_sentence_ids: ['s1'],
    })
    expect(summarizeEchoAttempts(rows)).toEqual(a)
  })
  it('시도가 없으면 완료 0 · 통계 null', () => {
    expect(summarizeEchoAttempts([])).toMatchObject({ completed_sentences: 0, avg_overall_score: null, best_sentence_score: null, retried_sentence_ids: [] })
  })
})

describe('① 시도 저장마다 세션 집계를 그 자리에서 적는다', () => {
  it('시도 INSERT 뒤 sessions update 1회 · 값은 지금까지의 시도 목록 · select 없음', async () => {
    const textId = text()
    const r1 = await saveEchoAttempt({ textId, sentenceId: 's1', attemptNumber: 1, score: score(70), totalSentences: 3, now })
    expect(r1.ok).toBe(true)
    expect(h.updates).toHaveLength(1)
    expect(h.updates[0]).toEqual({
      table: 'echo_match_sessions',
      id: 'session-1',
      patch: {
        completed_sentences: 1,
        avg_pitch_score: 70,
        avg_energy_score: 70,
        avg_timing_score: 70,
        avg_overall_score: 70,
        best_sentence_score: 70,
        worst_sentence_score: 70,
        retried_sentence_ids: [],
        total_sentences: 3,
      },
    })
    expect(h.updates[0].patch).not.toHaveProperty('ended_at')

    await saveEchoAttempt({ textId, sentenceId: 's1', attemptNumber: 2, score: score(90), totalSentences: 3, now })
    await saveEchoAttempt({ textId, sentenceId: 's2', attemptNumber: 1, score: score(50), totalSentences: 3, now })
    expect(h.sessionInserts).toHaveLength(1)
    expect(h.attemptInserts).toHaveLength(3)
    expect(h.updates).toHaveLength(3)
    expect(h.updates[2].patch).toMatchObject({
      completed_sentences: 2,
      avg_overall_score: 70,
      best_sentence_score: 90,
      worst_sentence_score: 50,
      retried_sentence_ids: ['s1'],
      total_sentences: 3,
    })
    expect(h.updates[2].patch).not.toHaveProperty('ended_at')
    expect(h.selectCalls).toBe(0)
  })

  it('시도 INSERT 가 실패하면 집계를 적지 않는다', async () => {
    const textId = text()
    h.uid = null
    const r = await saveEchoAttempt({ textId, sentenceId: 's1', attemptNumber: 1, score: score(70), totalSentences: 1, now })
    expect(r).toEqual({ ok: false, reason: 'unauthenticated' })
    expect(h.updates).toHaveLength(0)
  })
})

describe('② 마지막 문장까지 점수가 나오면 ended_at 을 즉시 적는다', () => {
  it('고유 문장 수가 문장 수에 닿는 시도의 집계에 ended_at(주입 시각) · 그 뒤 재시도는 같은 ended_at 유지', async () => {
    const textId = text()
    await saveEchoAttempt({ textId, sentenceId: 's1', attemptNumber: 1, score: score(70), totalSentences: 2, now })
    expect(h.updates[0].patch).not.toHaveProperty('ended_at')
    await saveEchoAttempt({ textId, sentenceId: 's2', attemptNumber: 1, score: score(80), totalSentences: 2, now })
    expect(h.updates[1].patch).toMatchObject({ completed_sentences: 2, ended_at: T0.toISOString() })

    const later = () => new Date('2026-11-10T09:30:00.000Z')
    await saveEchoAttempt({ textId, sentenceId: 's1', attemptNumber: 2, score: score(95), totalSentences: 2, now: later })
    expect(h.updates[2].patch).toMatchObject({ completed_sentences: 2, retried_sentence_ids: ['s1'], ended_at: T0.toISOString() })
  })

  it('문장 수를 모르면(미지정) 완주 판정을 하지 않는다', async () => {
    const textId = text()
    await saveEchoAttempt({ textId, sentenceId: 's1', attemptNumber: 1, score: score(70), now })
    expect(h.updates[0].patch).not.toHaveProperty('ended_at')
    expect(h.updates[0].patch.total_sentences).toBeNull()
  })
})

describe('③ 떠나는 길의 마감 — 사전 조회 없이 keepalive PATCH 1회', () => {
  it('캐시된 세션 · 마지막 집계로 PATCH 1회 · getUser/select 0 · 두 번째 호출은 보내지 않는다', async () => {
    const textId = text()
    await saveEchoAttempt({ textId, sentenceId: 's1', attemptNumber: 1, score: score(70), totalSentences: 3, now })
    await saveEchoAttempt({ textId, sentenceId: 's2', attemptNumber: 1, score: score(90), totalSentences: 3, now })
    const getUserBefore = h.getUserCalls

    const leave = () => new Date('2026-11-10T09:05:00.000Z')
    expect(finalizeEchoSession({ textId, userId: 'user-a', now: leave })).toBe(true)
    expect(h.keepalive.created).toBe(1)
    expect(h.keepalive.updates).toHaveLength(1)
    expect(h.keepalive.updates[0]).toEqual({
      table: 'echo_match_sessions',
      id: 'session-1',
      patch: {
        completed_sentences: 2,
        avg_pitch_score: 80,
        avg_energy_score: 80,
        avg_timing_score: 80,
        avg_overall_score: 80,
        best_sentence_score: 90,
        worst_sentence_score: 70,
        retried_sentence_ids: [],
        total_sentences: 3,
        ended_at: leave().toISOString(),
      },
    })
    expect(h.keepalive.getUserCalls).toBe(0)
    expect(h.keepalive.selectCalls).toBe(0)
    expect(h.getUserCalls).toBe(getUserBefore)
    expect(h.selectCalls).toBe(0)

    // pagehide 뒤 언마운트 정리 — 같은 떠남의 두 번째 호출
    expect(finalizeEchoSession({ textId, userId: 'user-a', now: leave })).toBe(false)
    expect(h.keepalive.updates).toHaveLength(1)
    // 떠난 뒤 다시 들어와 저장하면 새 세션
    await saveEchoAttempt({ textId, sentenceId: 's1', attemptNumber: 1, score: score(70), totalSentences: 3, now })
    expect(h.sessionInserts).toHaveLength(2)
    expect(h.updates.at(-1)?.id).toBe('session-2')
  })

  it('완주한 세션의 마감은 완주 시각을 그대로 싣는다(멱등)', async () => {
    const textId = text()
    await saveEchoAttempt({ textId, sentenceId: 's1', attemptNumber: 1, score: score(70), totalSentences: 1, now })
    expect(h.updates[0].patch).toMatchObject({ ended_at: T0.toISOString() })
    const leave = () => new Date('2026-11-10T09:05:00.000Z')
    expect(finalizeEchoSession({ textId, userId: 'user-a', now: leave })).toBe(true)
    expect(h.keepalive.updates[0].patch).toMatchObject({ completed_sentences: 1, ended_at: T0.toISOString() })
    expect(h.keepalive.updates[0].patch).toEqual(h.updates[0].patch)
  })

  it('다른 계정 · 세션 없는 텍스트 · 사용자 미상은 아무것도 보내지 않는다', async () => {
    const textId = text()
    await saveEchoAttempt({ textId, sentenceId: 's1', attemptNumber: 1, score: score(70), totalSentences: 3, now })
    expect(finalizeEchoSession({ textId, userId: 'user-b', now })).toBe(false)
    expect(finalizeEchoSession({ textId: 'never-saved', userId: 'user-a', now })).toBe(false)
    expect(finalizeEchoSession({ textId, userId: null, now })).toBe(false)
    expect(h.keepalive.created).toBe(0)
    expect(h.keepalive.updates).toHaveLength(0)
    // user-a 의 세션은 그대로 — 자기 마감은 간다
    expect(finalizeEchoSession({ textId, userId: 'user-a', now })).toBe(true)
    expect(h.keepalive.updates).toHaveLength(1)
  })

  it('세션 생성 응답을 기다리는 중에 떠나면 마감을 예약 — 그 시도의 집계가 ended_at 을 싣고 캐시를 비운다', async () => {
    const textId = text()
    h.sessionInsertDelayMs = 10
    const leave = () => new Date('2026-11-10T09:05:00.000Z')
    const pending = saveEchoAttempt({ textId, sentenceId: 's1', attemptNumber: 1, score: score(70), totalSentences: 3, now })
    await Promise.resolve()
    expect(finalizeEchoSession({ textId, userId: 'user-a', now: leave })).toBe(true)
    expect(h.keepalive.updates).toHaveLength(0)
    expect((await pending).ok).toBe(true)
    expect(h.updates).toHaveLength(1)
    expect(h.updates[0].patch).toMatchObject({ completed_sentences: 1, ended_at: leave().toISOString() })
    expect(finalizeEchoSession({ textId, userId: 'user-a', now: leave })).toBe(false)
  })
})

describe('④ 실패 — 다시 보내지 않고 예외를 전파하지 않는다', () => {
  it('집계 update 가 던져도 시도 저장은 ok · 재시도 없음 · 다음 시도가 같은 값을 다시 싣는다', async () => {
    const textId = text()
    h.updateFails = true
    const r = await saveEchoAttempt({ textId, sentenceId: 's1', attemptNumber: 1, score: score(70), totalSentences: 3, now })
    expect(r).toEqual({ ok: true })
    expect(h.attemptInserts).toHaveLength(1)
    expect(h.updates).toHaveLength(0)
    h.updateFails = false
    await saveEchoAttempt({ textId, sentenceId: 's2', attemptNumber: 1, score: score(90), totalSentences: 3, now })
    expect(h.updates).toHaveLength(1)
    expect(h.updates[0].patch).toMatchObject({ completed_sentences: 2, worst_sentence_score: 70, best_sentence_score: 90 })
  })

  it('마감 PATCH 가 거부돼도 던지지 않고 1회뿐', async () => {
    const textId = text()
    await saveEchoAttempt({ textId, sentenceId: 's1', attemptNumber: 1, score: score(70), totalSentences: 3, now })
    h.keepalive.updateRejects = true
    const unhandled: unknown[] = []
    const onUnhandled = (e: unknown) => unhandled.push(e)
    process.on('unhandledRejection', onUnhandled)
    try {
      expect(() => finalizeEchoSession({ textId, userId: 'user-a', now })).not.toThrow()
      await new Promise((r) => setTimeout(r, 5))
    } finally {
      process.off('unhandledRejection', onUnhandled)
    }
    expect(h.keepalive.updates).toHaveLength(1)
    expect(unhandled).toHaveLength(0)
    expect(finalizeEchoSession({ textId, userId: 'user-a', now })).toBe(false)
  })

  it('keepalive 클라이언트 생성이 던져도 전파하지 않는다', async () => {
    const textId = text()
    await saveEchoAttempt({ textId, sentenceId: 's1', attemptNumber: 1, score: score(70), totalSentences: 3, now })
    h.keepalive.createThrows = true
    expect(() => finalizeEchoSession({ textId, userId: 'user-a', now })).not.toThrow()
    expect(h.keepalive.updates).toHaveLength(0)
  })
})

describe('⑤ sendBeacon 이 있으면 같은 출처 마감 beacon 1회 — keepalive 는 폴백', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('beacon 큐 성공 → /api/echo/session-close 에 { sessionId, patch } JSON 1회 · keepalive 클라이언트 생성 0 · 두 번째 호출 없음', async () => {
    const textId = text()
    await saveEchoAttempt({ textId, sentenceId: 's1', attemptNumber: 1, score: score(70), totalSentences: 3, now })
    await saveEchoAttempt({ textId, sentenceId: 's2', attemptNumber: 1, score: score(90), totalSentences: 3, now })
    const sent: Array<{ url: string; body: string }> = []
    vi.stubGlobal('navigator', {
      sendBeacon: (url: string, data: Blob) => {
        sent.push({ url, body: '' })
        void data.text().then((t) => { sent[sent.length - 1].body = t })
        return true
      },
    })
    const leave = () => new Date('2026-11-11T00:22:47.000Z')
    expect(finalizeEchoSession({ textId, userId: 'user-a', now: leave })).toBe(true)
    await new Promise((r) => setTimeout(r, 5))
    expect(sent).toHaveLength(1)
    expect(sent[0].url).toBe(ECHO_SESSION_CLOSE_PATH)
    expect(JSON.parse(sent[0].body)).toEqual({
      sessionId: 'session-1',
      patch: {
        completed_sentences: 2,
        avg_pitch_score: 80,
        avg_energy_score: 80,
        avg_timing_score: 80,
        avg_overall_score: 80,
        best_sentence_score: 90,
        worst_sentence_score: 70,
        retried_sentence_ids: [],
        total_sentences: 3,
        ended_at: leave().toISOString(),
      },
    })
    expect(h.keepalive.created).toBe(0)
    expect(h.keepalive.updates).toHaveLength(0)
    expect(finalizeEchoSession({ textId, userId: 'user-a', now: leave })).toBe(false)
    expect(sent).toHaveLength(1)
  })

  it('beacon 큐 거부(false) · 던짐 → keepalive PATCH 로 대신 1회', async () => {
    const textId = text()
    await saveEchoAttempt({ textId, sentenceId: 's1', attemptNumber: 1, score: score(70), totalSentences: 3, now })
    vi.stubGlobal('navigator', { sendBeacon: () => false })
    expect(finalizeEchoSession({ textId, userId: 'user-a', now })).toBe(true)
    expect(h.keepalive.updates).toHaveLength(1)
    expect(h.keepalive.updates[0].patch).toMatchObject({ completed_sentences: 1, ended_at: T0.toISOString() })

    const textId2 = text()
    await saveEchoAttempt({ textId: textId2, sentenceId: 's1', attemptNumber: 1, score: score(70), totalSentences: 3, now })
    vi.stubGlobal('navigator', { sendBeacon: () => { throw new Error('beacon unavailable') } })
    expect(() => finalizeEchoSession({ textId: textId2, userId: 'user-a', now })).not.toThrow()
    expect(h.keepalive.updates).toHaveLength(2)
  })
})
