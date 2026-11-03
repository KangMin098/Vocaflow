// apps/web/src/lib/learner/__tests__/recent-activity-auth-read.test.ts
// 대시보드 「최근 학습 활동」 — 신원 확인 실패(세션 없음이 아닌 인증 오류 · 예외)는 비로그인 · 빈 기록이 아니다.
//   실패(failed)로 내려 화면이 「불러오지 못했어요 + 다시 시도」를 그린다. 기록 표는 읽지 않는다. SDK 이중(실제 Auth · DB 없음).
import { beforeEach, describe, expect, it, vi } from 'vitest'

const db = vi.hoisted(() => ({
  auth: (async () => ({ data: { user: null }, error: null })) as () => Promise<unknown>,
  tables: [] as string[],
}))

vi.mock('react', async (orig) => ({ ...(await orig<typeof import('react')>()), cache: <T>(f: T) => f }))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: () => db.auth() },
    from(table: string) {
      db.tables.push(table)
      const b: Record<string, unknown> = {}
      for (const op of ['select', 'eq', 'in', 'order', 'limit', 'not']) b[op] = () => b
      b.then = (res: (r: unknown) => unknown) => Promise.resolve({ data: [], error: null }).then(res)
      return b
    },
    async rpc() {
      return { data: [], error: null }
    },
  }),
}))

import { fetchRecentActivity } from '../recent-activity-query'

beforeEach(() => {
  db.tables = []
})

describe('fetchRecentActivity — 신원 확인 실패', () => {
  it('인증 오류(AuthRetryableFetchError) · 사용자 없음 → failed(빈 기록 아님) · 기록 표 조회 0', async () => {
    db.auth = async () => ({ data: { user: null }, error: { name: 'AuthRetryableFetchError', message: 'Failed to fetch', status: 0 } })
    const r = await fetchRecentActivity()
    expect(r.failed).toBe(true)
    expect(r.items).toEqual([])
    expect(r.viewerId).toBeNull()
    expect(db.tables).toEqual([])
  })

  it('사용자와 함께 온 인증 오류(user + AuthRetryableFetchError) → failed · 개인 기록 조회 0', async () => {
    db.auth = async () => ({ data: { user: { id: 'user-A' } }, error: { name: 'AuthRetryableFetchError', message: 'Failed to fetch', status: 0 } })
    const r = await fetchRecentActivity()
    expect(r).toEqual({ items: [], failed: true, partial: false, viewerId: null })
    expect(db.tables).toEqual([])
  })

  it('getUser 예외 → failed', async () => {
    db.auth = async () => {
      throw new TypeError('Failed to fetch')
    }
    const r = await fetchRecentActivity()
    expect(r.failed).toBe(true)
    expect(db.tables).toEqual([])
  })

  it('대조: 세션 없음(AuthSessionMissingError) → 기존 비로그인 빈 값(failed 아님)', async () => {
    db.auth = async () => ({ data: { user: null }, error: { name: 'AuthSessionMissingError', message: 'Auth session missing!' } })
    const r = await fetchRecentActivity()
    expect(r).toEqual({ items: [], failed: false, partial: false, viewerId: null })
  })

  it('대조: 로그인 확인됨 → 기록을 읽는다(failed 아님 · 주인 = 그 사용자)', async () => {
    db.auth = async () => ({ data: { user: { id: 'user-A' } }, error: null })
    const r = await fetchRecentActivity()
    expect(r.failed).toBe(false)
    expect(r.viewerId).toBe('user-A')
    expect(db.tables).toContain('learning_records')
  })
})
