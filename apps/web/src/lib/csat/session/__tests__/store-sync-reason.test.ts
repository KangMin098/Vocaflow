// apps/web/src/lib/csat/session/__tests__/store-sync-reason.test.ts
// T-0456 — loadSyncedDissectionRecord 가 synced:false 의 까닭(reason)을 추가로 돌려준다. synced 의미는 그대로다.
//   server_unavailable(로그인했는데 서버 사본을 못 읽음) · signed_out(이 기기 전용) · 정상 동기화는 null.
//   대역: Supabase 브라우저 세션(getSession) · IndexedDB(memory-idb, 기존 T-0172 대역) · fetch(/api/csat/state). 실제 Auth/DB 없음.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { memoryIndexedDB } from './memory-idb'

const h = vi.hoisted(() => ({
  user: null as string | null,
  idb: new Map<string, Map<string, unknown>>(),
  get: 'ok' as 'ok' | 'http500' | 'reject' | 'empty',
}))

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    auth: {
      getSession: async () => ({ data: { session: h.user ? { user: { id: h.user } } : null }, error: null }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
    },
  }),
}))

const SERVER = { version: 1 as const, seed: 3, onboarded: true, predictions: [], formulas: [], queue: [], completed: [{ id: 'S-2026#1', at: 1000 }] }

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-11-02T09:00:00Z'))
  h.idb = new Map()
  h.user = 'user-A'
  h.get = 'ok'
  vi.stubGlobal('window', { addEventListener: () => {} })
  vi.stubGlobal('indexedDB', memoryIndexedDB(() => h.idb))
  vi.stubGlobal('fetch', vi.fn(async (_url: string, init?: RequestInit) => {
    if ((init?.method ?? 'GET') === 'PUT') return new Response(JSON.stringify({ ok: true }), { status: 200 })
    if (h.get === 'reject') throw new TypeError('network down')
    if (h.get === 'http500') return new Response('{}', { status: 500 })
    return new Response(JSON.stringify({ ok: true, owner: h.user, record: h.get === 'empty' ? null : SERVER }), { status: 200 })
  }))
  vi.resetModules()
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

const load = async () => (await import('../store')).loadSyncedDissectionRecord()

describe('loadSyncedDissectionRecord — reason (T-0456)', () => {
  it('로그인 + 서버 500 → synced:false, reason server_unavailable', async () => {
    h.get = 'http500'
    const r = await load()
    expect(r.synced).toBe(false)
    expect(r.reason).toBe('server_unavailable')
  })
  it('로그인 + fetch 거부 → synced:false, reason server_unavailable', async () => {
    h.get = 'reject'
    const r = await load()
    expect(r.synced).toBe(false)
    expect(r.reason).toBe('server_unavailable')
  })
  it('비로그인 → synced:false, reason signed_out (서버 실패와 구분)', async () => {
    h.user = null
    const r = await load()
    expect(r.synced).toBe(false)
    expect(r.reason).toBe('signed_out')
  })
  it('정상 병합 → synced:true, reason null, 서버 기록 포함 (기존 의미)', async () => {
    const r = await load()
    expect(r.synced).toBe(true)
    expect(r.reason).toBeNull()
    expect(r.record.completed.map((c) => c.id)).toContain('S-2026#1')
  })
  it('서버 사본 없음 → synced:true, reason null (기존 의미)', async () => {
    h.get = 'empty'
    const r = await load()
    expect(r.synced).toBe(true)
    expect(r.reason).toBeNull()
  })
})
