// apps/web/src/app/(main)/diagnostic/history/__tests__/page.test.tsx
// 진단 history 서버 페이지 읽기 상태 — 읽지 못한 기록을 「아직 V-Level 기록이 없어요」로 말하지 않는다.
// Supabase 서버 클라이언트는 이중(double)이다 — 실제 Auth · DB 요청 0, 쓰기 메서드 호출 0 을 센다.
import { renderToString } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

interface Call { method: string; args: unknown[] }
const st: {
  user: { id: string } | null
  authErr: { name: string; message: string } | null
  authThrows: boolean
  result: unknown
  queryThrows: boolean
  calls: Call[]
} = { user: null, authErr: null, authThrows: false, result: null, queryThrows: false, calls: [] }

function chain() {
  const q: Record<string, unknown> = {}
  for (const m of ['select', 'eq', 'upsert', 'insert', 'update', 'delete', 'rpc']) {
    q[m] = (...args: unknown[]) => { st.calls.push({ method: m, args }); return q }
  }
  q.order = (...args: unknown[]) => {
    st.calls.push({ method: 'order', args })
    if (st.queryThrows) return Promise.reject(new Error('fetch failed'))
    return Promise.resolve(st.result)
  }
  return q
}

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: {
      getUser: async () => {
        if (st.authThrows) throw new Error('auth down')
        return { data: { user: st.user }, error: st.authErr }
      },
    },
    from: (...args: unknown[]) => { st.calls.push({ method: 'from', args }); return chain() },
  }),
}))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => {}, push: () => {} }) }))

import DiagnosticHistoryPage from '../page'

const ROW = {
  id: 's1', v_level: 4, previous_v_level: 3, v_level_delta: 1, taken_reason: 'diagnostic', taken_at: '2026-10-30T00:00:00Z',
  snapshot_type: 'diagnostic', triggered_by: 'diagnostic', v_level_meta: {}, snapshot_meta: {},
}
const EMPTY_TEXT = '아직 V-Level 기록이 없어요'
const UNAVAILABLE_TEXT = '진단 기록을 불러오지 못했어요'
const render = async () => renderToString(await DiagnosticHistoryPage())

beforeEach(() => {
  st.user = { id: 'user-a' }
  st.authErr = null
  st.authThrows = false
  st.result = { data: [], error: null }
  st.queryThrows = false
  st.calls = []
})

describe('진단 history 읽기 상태', () => {
  it('성공 [] 는 기존 빈 상태 그대로', async () => {
    const html = await render()
    expect(html).toContain(EMPTY_TEXT)
    expect(html).not.toContain(UNAVAILABLE_TEXT)
  })

  it('성공 행은 그대로 타임라인 — 자기 user_id · taken_at 내림차순 · 같은 필드', async () => {
    st.result = { data: [ROW], error: null }
    const html = await render()
    expect(html).not.toContain(EMPTY_TEXT)
    expect(html).not.toContain(UNAVAILABLE_TEXT)
    expect(st.calls).toEqual([
      { method: 'from', args: ['user_level_snapshots'] },
      { method: 'select', args: ['id, v_level, previous_v_level, v_level_delta, taken_reason, taken_at, snapshot_type, triggered_by, v_level_meta, snapshot_meta'] },
      { method: 'eq', args: ['user_id', 'user-a'] },
      { method: 'order', args: ['taken_at', { ascending: false }] },
    ])
  })

  for (const [name, setup] of [
    ['조회 오류', () => { st.result = { data: null, error: { message: 'permission denied for table user_level_snapshots' } } }],
    ['조회 throw', () => { st.queryThrows = true }],
    ['data 없음', () => { st.result = { data: null, error: null } }],
    ['배열 아님', () => { st.result = { data: { id: 's1' }, error: null } }],
  ] as const) {
    it(`${name} → 일반 읽기 실패: 빈 기록 · 다시 진단 안내 · DB 원문 없음`, async () => {
      setup()
      const html = await render()
      expect(html).toContain(UNAVAILABLE_TEXT)
      expect(html).toContain('다시 불러오기')
      expect(html).not.toContain(EMPTY_TEXT)
      expect(html).not.toContain('진단을 완료하면')
      expect(html).not.toContain('permission denied')
      expect(html).toContain('진단으로 돌아가기')
    })
  }

  it('인증 조회 오류 · throw 는 빈 기록을 만들지 않고 조회도 하지 않는다', async () => {
    for (const setup of [
      () => { st.user = null; st.authErr = { name: 'AuthRetryableFetchError', message: 'fetch failed' } },
      () => { st.authThrows = true },
    ]) {
      st.calls = []
      st.authErr = null
      st.authThrows = false
      st.user = { id: 'user-a' }
      setup()
      const html = await render()
      expect(html).toContain(UNAVAILABLE_TEXT)
      expect(html).not.toContain(EMPTY_TEXT)
      expect(html).not.toContain('로그인이 필요해요')
      expect(st.calls).toEqual([])
    }
  })

  it('세션 없음은 기존 비로그인 흐름 그대로', async () => {
    st.user = null
    st.authErr = { name: 'AuthSessionMissingError', message: 'Auth session missing!' }
    const html = await render()
    expect(html).toContain('로그인이 필요해요')
    expect(html).not.toContain(UNAVAILABLE_TEXT)
    expect(st.calls).toEqual([])
  })

  it('읽기는 쓰기 메서드를 부르지 않는다', async () => {
    st.result = { data: [ROW], error: null }
    await render()
    expect(st.calls.some((c) => ['upsert', 'insert', 'update', 'delete', 'rpc'].includes(c.method))).toBe(false)
  })
})
