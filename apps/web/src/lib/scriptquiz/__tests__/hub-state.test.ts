// apps/web/src/lib/scriptquiz/__tests__/hub-state.test.ts
// loadScriptQuizHub — 실패 하나라도 있으면 unavailable, 성공한 한쪽만 내보내지 않는다. 로더는 이중이다.
import { beforeEach, describe, expect, it, vi } from 'vitest'

const st: { queue: unknown; catalog: unknown; calls: (string | null)[] } = { queue: null, catalog: null, calls: [] }
vi.mock('@/lib/scriptquiz/queue', () => ({
  fetchScriptQuizQueue: async (_c: unknown, id: string | null) => {
    st.calls.push(id)
    if (st.queue instanceof Error) throw st.queue
    return st.queue
  },
}))
vi.mock('@/lib/scriptquiz/questions', () => ({
  fetchChapterQuizCatalog: async () => {
    if (st.catalog instanceof Error) throw st.catalog
    return st.catalog
  },
}))

import { loadScriptQuizHub } from '../hub-state'

const Q = { books: [], next: null, unconfirmed: 0, readTotal: 0 }
const client = (user: { id: string } | null, error: { name: string } | null = null, throws = false) =>
  ({ auth: { getUser: async () => { if (throws) throw new Error('x'); return { data: { user }, error } } } }) as never

beforeEach(() => {
  st.queue = Q
  st.catalog = [{}]
  st.calls = []
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

describe('loadScriptQuizHub', () => {
  it('성공 — 대기열 그대로 · 카탈로그 유무', async () => {
    expect(await loadScriptQuizHub(client({ id: 'u' }))).toEqual({ status: 'ok', queue: Q, hasCatalog: true })
    st.catalog = []
    expect(await loadScriptQuizHub(client({ id: 'u' }))).toEqual({ status: 'ok', queue: Q, hasCatalog: false })
    expect(st.calls).toEqual(['u', 'u'])
  })

  it('대기열 · 카탈로그 중 하나라도 throw → unavailable', async () => {
    st.queue = new Error('q')
    expect(await loadScriptQuizHub(client({ id: 'u' }))).toEqual({ status: 'unavailable' })
    st.queue = Q
    st.catalog = new Error('c')
    expect(await loadScriptQuizHub(client({ id: 'u' }))).toEqual({ status: 'unavailable' })
  })

  it('인증 오류 · throw → unavailable 이고 조회 안 함, 세션 없음은 비로그인 조회', async () => {
    expect(await loadScriptQuizHub(client(null, { name: 'AuthApiError' }))).toEqual({ status: 'unavailable' })
    expect(await loadScriptQuizHub(client(null, null, true))).toEqual({ status: 'unavailable' })
    expect(st.calls).toEqual([])
    expect((await loadScriptQuizHub(client(null, { name: 'AuthSessionMissingError' }))).status).toBe('ok')
    expect(st.calls).toEqual([null])
  })
})
