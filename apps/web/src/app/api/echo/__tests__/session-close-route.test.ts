// apps/web/src/app/api/echo/__tests__/session-close-route.test.ts
// @vitest-environment node
//
// EchoMatch 세션 마감 beacon 수신구 — 본문 검증과 쓰기 경계.
//   (a) 모양이 맞는 본문만 통과(uuid · 정수 · 숫자/null · 문자열 배열 · ISO 시각)
//   (b) 로그인 없음 → 쓰기 0 · 204 / 로그인 → 본인 · 열린 세션 조건(user_id · ended_at null)으로 update 1회 · 204
//   (c) 깨진 JSON · 너무 큰 본문 → 쓰기 0 · 204 (beacon 은 응답을 읽지 못한다)
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  uid: 'user-a' as string | null,
  updates: [] as Array<{ patch: Record<string, unknown>; filters: Array<[string, unknown]> }>,
}))

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: h.uid ? { id: h.uid } : null } }) },
    from: () => ({
      update: (patch: Record<string, unknown>) => {
        const entry = { patch, filters: [] as Array<[string, unknown]> }
        h.updates.push(entry)
        const q = {
          eq: (col: string, v: unknown) => {
            entry.filters.push([`eq:${col}`, v])
            return q
          },
          is: (col: string, v: unknown) => {
            entry.filters.push([`is:${col}`, v])
            return Promise.resolve({ error: null })
          },
        }
        return q
      },
    }),
  }),
}))

import { parseSessionClose } from '@/lib/echo/session-close'
import { POST } from '../session-close/route'

const SESSION = '11111111-1111-4111-8111-111111111111'
const patch = {
  completed_sentences: 2,
  total_sentences: 167,
  avg_pitch_score: 50.5,
  avg_energy_score: 40,
  avg_timing_score: 60,
  avg_overall_score: 51,
  best_sentence_score: 53,
  worst_sentence_score: 49,
  retried_sentence_ids: ['s1'],
  ended_at: '2026-11-11T00:22:47.000Z',
}

const post = (body: unknown, headers: Record<string, string> = {}) =>
  POST(
    new Request('http://localhost/api/echo/session-close', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
  )

beforeEach(() => {
  h.uid = 'user-a'
  h.updates.length = 0
})

describe('(a) parseSessionClose — 모양 검증', () => {
  it('정상 본문은 그대로(ended_at 은 ISO 정규화)', () => {
    expect(parseSessionClose({ sessionId: SESSION, patch })).toEqual({ sessionId: SESSION, patch })
  })
  it.each([
    ['sessionId 가 uuid 가 아님', { sessionId: 'x', patch }],
    ['completed_sentences 음수', { sessionId: SESSION, patch: { ...patch, completed_sentences: -1 } }],
    ['점수가 문자열', { sessionId: SESSION, patch: { ...patch, avg_overall_score: '51' } }],
    ['retried 가 배열 아님', { sessionId: SESSION, patch: { ...patch, retried_sentence_ids: 's1' } }],
    ['ended_at 이 시각 아님', { sessionId: SESSION, patch: { ...patch, ended_at: 'later' } }],
    ['patch 없음', { sessionId: SESSION }],
    ['본문이 객체 아님', 'nope'],
  ])('%s → null', (_name, body) => {
    expect(parseSessionClose(body)).toBeNull()
  })
})

describe('(b) POST — 본인 · 열린 세션만 갱신', () => {
  it('로그인 사용자 → update 1회 · eq id · eq user_id(세션 사용자) · is ended_at null · 204', async () => {
    const res = await post({ sessionId: SESSION, patch })
    expect(res.status).toBe(204)
    expect(h.updates).toHaveLength(1)
    expect(h.updates[0].patch).toEqual(patch)
    expect(h.updates[0].filters).toEqual([
      ['eq:id', SESSION],
      ['eq:user_id', 'user-a'],
      ['is:ended_at', null],
    ])
  })
  it('로그인 없음 → 쓰기 0 · 204', async () => {
    h.uid = null
    const res = await post({ sessionId: SESSION, patch })
    expect(res.status).toBe(204)
    expect(h.updates).toHaveLength(0)
  })
})

describe('(c) 깨진 본문은 버린다 — 204 · 쓰기 0', () => {
  it('JSON 아님', async () => {
    expect((await post('{not json')).status).toBe(204)
    expect(h.updates).toHaveLength(0)
  })
  it('모양 불일치', async () => {
    expect((await post({ sessionId: SESSION, patch: { ...patch, completed_sentences: 'two' } })).status).toBe(204)
    expect(h.updates).toHaveLength(0)
  })
  it('본문 상한 초과(content-length)', async () => {
    expect((await post({ sessionId: SESSION, patch }, { 'content-length': String(1024 * 1024) })).status).toBe(204)
    expect(h.updates).toHaveLength(0)
  })
})
