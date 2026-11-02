// apps/web/src/lib/scores/__tests__/record-score-status.test.ts
// T-0385 — 점수 1회 적재의 닫힌 결과: INSERT 오류 · 예외 · 인증 오류는 accepted 가 아니다. 비로그인 · 다른 계정은 INSERT 0.
// 대역: @/lib/supabase/client(auth.getUser · from('scores').insert) · 아케이드 메타. 실제 Auth · DB 0.
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  user: { id: 'u-a' } as { id: string } | null,
  authError: null as unknown,
  authThrows: false,
  insert: { error: null } as { error: unknown } | 'throw',
  inserts: [] as unknown[],
}))
vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    auth: {
      getUser: async () => {
        if (h.authThrows) throw new Error('auth down')
        return { data: { user: h.user }, error: h.authError }
      },
    },
    from: (table: string) => ({
      insert: async (row: unknown) => {
        h.inserts.push({ table, row })
        if (h.insert === 'throw') throw new Error('network')
        return h.insert
      },
    }),
  }),
}))
vi.mock('@/lib/game/arcade-meta', () => ({ awardArcadeXp: () => {} }))

import { recordGameScore, recordGameScoreWithStatus } from '../record-score'

const INPUT = { module: 'scriptquiz' as const, score: 60, totalQuestions: 5, correctCount: 3, accuracy: 60, expectedUserId: 'u-a' }

beforeEach(() => {
  h.user = { id: 'u-a' }; h.authError = null; h.authThrows = false; h.insert = { error: null }; h.inserts = []
})

describe('recordGameScoreWithStatus — 받았다는 응답과 모름을 가른다', () => {
  it('INSERT 가 오류 없이 응답 → accepted · INSERT 1회', async () => {
    expect(await recordGameScoreWithStatus(INPUT)).toBe('accepted')
    expect(h.inserts).toHaveLength(1)
  })
  it('INSERT 가 { error } 로 응답 → unconfirmed(받았다고 말하지 않는다) · 재시도 없음', async () => {
    h.insert = { error: { message: 'permission denied for table scores', code: '42501' } }
    expect(await recordGameScoreWithStatus(INPUT)).toBe('unconfirmed')
    expect(h.inserts).toHaveLength(1)
  })
  it('INSERT 예외 → unconfirmed · 던지지 않는다', async () => {
    h.insert = 'throw'
    await expect(recordGameScoreWithStatus(INPUT)).resolves.toBe('unconfirmed')
    expect(h.inserts).toHaveLength(1)
  })
  it('인증 확인 예외 · 세션 없음 아닌 인증 오류 → unconfirmed · INSERT 0', async () => {
    h.authThrows = true
    expect(await recordGameScoreWithStatus(INPUT)).toBe('unconfirmed')
    h.authThrows = false
    h.user = null
    h.authError = { name: 'AuthRetryableFetchError', message: 'x' }
    expect(await recordGameScoreWithStatus(INPUT)).toBe('unconfirmed')
    expect(h.inserts).toHaveLength(0)
  })
  it('세션 없음 → signed_out · INSERT 0', async () => {
    h.user = null
    h.authError = { name: 'AuthSessionMissingError', message: 'x' }
    expect(await recordGameScoreWithStatus(INPUT)).toBe('signed_out')
    h.authError = null
    expect(await recordGameScoreWithStatus(INPUT)).toBe('signed_out')
    expect(h.inserts).toHaveLength(0)
  })
  it('판 시작자와 다른 계정 → owner_changed · INSERT 0', async () => {
    h.user = { id: 'u-b' }
    expect(await recordGameScoreWithStatus(INPUT)).toBe('owner_changed')
    expect(h.inserts).toHaveLength(0)
  })
})

describe('recordGameScore — 기존 void 계약 그대로', () => {
  it('INSERT 오류 · 예외에도 undefined 로 끝난다(던지지 않음) · 같은 1회 적재', async () => {
    h.insert = { error: { message: 'x' } }
    await expect(recordGameScore(INPUT)).resolves.toBeUndefined()
    h.insert = 'throw'
    await expect(recordGameScore(INPUT)).resolves.toBeUndefined()
    expect(h.inserts).toHaveLength(2)
  })
})
