// apps/web/src/lib/echo/__tests__/save-attempt-account-switch.test.ts
//
// 같은 탭에서 계정이 바뀌면 B 의 시도는 A 가 만든 세션에 붙지 않고 B 자신의 세션을 새로 연다.
import { beforeEach, describe, expect, it, vi } from 'vitest'

let currentUser = 'user-a'
const sessionInserts: Array<Record<string, unknown>> = []
const attemptInserts: Array<Record<string, unknown>> = []

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    auth: { getUser: async () => ({ data: { user: { id: currentUser } } }) },
    from: (table: string) => ({
      insert: (row: Record<string, unknown>) => {
        if (table === 'echo_match_sessions') {
          sessionInserts.push(row)
          const id = `session-${sessionInserts.length}`
          return { select: () => ({ single: async () => ({ data: { id }, error: null }) }) }
        }
        attemptInserts.push(row)
        return Promise.resolve({ error: null })
      },
    }),
  }),
}))

import { saveEchoAttempt } from '../save-attempt'

const score = { pitch: 1, energy: 1, timing: 1, overall: 1 } as never

describe('saveEchoAttempt — 계정 전환', () => {
  beforeEach(() => {
    sessionInserts.length = 0
    attemptInserts.length = 0
  })

  it('같은 사용자는 세션을 재사용하고, 다른 사용자는 자기 세션을 연다', async () => {
    currentUser = 'user-a'
    await saveEchoAttempt({ textId: 't1', sentenceId: 's1', attemptNumber: 1, score })
    await saveEchoAttempt({ textId: 't1', sentenceId: 's2', attemptNumber: 1, score })
    expect(sessionInserts).toHaveLength(1)

    currentUser = 'user-b'
    await saveEchoAttempt({ textId: 't1', sentenceId: 's1', attemptNumber: 1, score })
    expect(sessionInserts).toHaveLength(2)
    expect(sessionInserts[1].user_id).toBe('user-b')
    expect(attemptInserts[2]).toMatchObject({ user_id: 'user-b', session_id: 'session-2' })
  })
})
