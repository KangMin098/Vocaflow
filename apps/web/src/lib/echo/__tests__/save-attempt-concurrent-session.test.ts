// apps/web/src/lib/echo/__tests__/save-attempt-concurrent-session.test.ts
//
// 첫 저장 응답을 기다리는 사이 다시 녹음해 두 번째 시도가 오면 — 세션은 하나만 만들고 두 시도가 같은 세션에 붙는다.
// (예전: 두 호출이 모두 캐시를 놓쳐 세션 2개 · 시도가 갈라져 finalize 가 한쪽만 집계했다.)
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  sessionInserts: [] as Array<Record<string, unknown>>,
  attemptInserts: [] as Array<Record<string, unknown>>,
  failNextSession: false,
}))

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    auth: { getUser: async () => ({ data: { user: { id: 'user-a' } } }) },
    from: (table: string) => ({
      insert: (row: Record<string, unknown>) => {
        if (table === 'echo_match_sessions') {
          h.sessionInserts.push(row)
          const n = h.sessionInserts.length
          const fail = h.failNextSession
          h.failNextSession = false
          return {
            select: () => ({
              single: async () => {
                await new Promise((r) => setTimeout(r, 5))
                return fail ? { data: null, error: { message: 'net' } } : { data: { id: `session-${n}` }, error: null }
              },
            }),
          }
        }
        h.attemptInserts.push(row)
        return Promise.resolve({ error: null })
      },
    }),
  }),
}))

import { saveEchoAttempt } from '../save-attempt'

const score = { pitch: 1, energy: 1, timing: 1, overall: 1 } as never

describe('saveEchoAttempt — 겹친 첫 저장', () => {
  beforeEach(() => {
    h.sessionInserts.length = 0
    h.attemptInserts.length = 0
    h.failNextSession = false
  })

  it('세션 생성 응답 전에 두 시도가 겹쳐도 세션 INSERT 1회 · 두 시도 모두 같은 세션', async () => {
    const [a, b] = await Promise.all([
      saveEchoAttempt({ textId: 'tc1', sentenceId: 's1', attemptNumber: 1, score }),
      saveEchoAttempt({ textId: 'tc1', sentenceId: 's1', attemptNumber: 2, score }),
    ])
    expect([a.ok, b.ok]).toEqual([true, true])
    expect(h.sessionInserts).toHaveLength(1)
    expect(h.attemptInserts.map((r) => r.session_id)).toEqual(['session-1', 'session-1'])
  })

  it('세션 생성이 실패하면 겹친 두 시도 모두 실패(시도 INSERT 0) · 다음 호출은 새로 만든다', async () => {
    h.failNextSession = true
    const res = await Promise.all([
      saveEchoAttempt({ textId: 'tc2', sentenceId: 's1', attemptNumber: 1, score }),
      saveEchoAttempt({ textId: 'tc2', sentenceId: 's1', attemptNumber: 2, score }),
    ])
    expect(res.map((r) => r.ok)).toEqual([false, false])
    expect(h.attemptInserts).toHaveLength(0)
    const again = await saveEchoAttempt({ textId: 'tc2', sentenceId: 's1', attemptNumber: 3, score })
    expect(again.ok).toBe(true)
    expect(h.sessionInserts).toHaveLength(2)
    expect(h.attemptInserts).toHaveLength(1)
  })
})
