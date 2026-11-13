// apps/web/src/lib/srs/__tests__/flush-backoff.test.ts
//
// 자동 재전송(flushPendingSession) 물러서기 — 실패한 평가는 큐에 남고, 연속 실패는 두 배씩 기다린 뒤에만 다시 두드린다.
// 성공하면 창이 지워지고 ACK 된 항목만 큐에서 내린다. 학습자의 확인 전송(flushScopedPending)은 창을 보지 않는다.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

type Item = { word: string; owner?: string; reviewedAt: string; module: string; rating: number }
const h = vi.hoisted(() => ({ calls: 0, ok: false }))

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    auth: {
      getSession: async () => ({ data: { session: { user: { id: 'user-A' } } }, error: null }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
    },
  }),
}))
vi.mock('../flush-transport', () => ({
  postFlushItems: async (items: Item[]) => {
    h.calls += 1
    if (!h.ok) return { ok: false, error: 'server down' }
    return { ok: true, persisted: items.length, skipped: 0, duplicated: 0, unknownModule: 0, acked: items.map((i) => `${i.word}@${i.reviewedAt}@${i.module}`), skippedKeys: [] }
  },
}))

class MemoryStorage {
  private map = new Map<string, string>()
  getItem(k: string) { return this.map.has(k) ? (this.map.get(k) as string) : null }
  setItem(k: string, v: string) { this.map.set(k, String(v)) }
  removeItem(k: string) { this.map.delete(k) }
}
const g = globalThis as unknown as Record<string, unknown>
let local: MemoryStorage
const T0 = Date.parse('2026-11-13T10:00:00.000Z')
const queue = () => JSON.parse(local.getItem('srs_pending') ?? '[]') as Item[]

beforeEach(() => {
  vi.resetModules()
  h.calls = 0; h.ok = false
  local = new MemoryStorage()
  g.window = {}
  g.localStorage = local
  g.sessionStorage = new MemoryStorage()
  local.setItem('srs_pending', JSON.stringify([
    { cardId: 'c', word: 'apple', cardUpdate: {}, rating: 3, reviewedAt: '2026-11-13T09:59:00.000Z', module: 'flashcard', owner: 'user-A' },
  ]))
})
afterEach(() => { delete g.window; delete g.localStorage; delete g.sessionStorage })

describe('자동 재전송 물러서기', () => {
  it('실패는 큐를 남기고, 창 안의 재진입은 보내지 않으며, 창 뒤에는 다시 보낸다(5초 → 10초)', async () => {
    const { flushPendingSession } = await import('../flush-session')
    await flushPendingSession(T0)
    expect(h.calls).toBe(1)
    expect(queue()).toHaveLength(1)

    await flushPendingSession(T0 + 4_000)
    expect(h.calls).toBe(1) // 5초 창 안

    await flushPendingSession(T0 + 5_000)
    expect(h.calls).toBe(2) // 다시 실패 → 10초 창
    await flushPendingSession(T0 + 14_000)
    expect(h.calls).toBe(2)
    expect(queue()).toHaveLength(1)

    h.ok = true
    await flushPendingSession(T0 + 15_000)
    expect(h.calls).toBe(3)
    expect(queue()).toHaveLength(0)
    expect(local.getItem('vf_srs_flush_backoff')).toBeNull()
  })

  it('확인 전송(flushScopedPending)은 창과 무관하게 바로 보낸다', async () => {
    const { flushPendingSession, flushScopedPending } = await import('../flush-session')
    await flushPendingSession(T0)
    h.ok = true
    const res = await flushScopedPending('user-A', ['apple@2026-11-13T09:59:00.000Z@flashcard'])
    expect(res.status).toBe('sent')
    expect(h.calls).toBe(2)
    expect(queue()).toHaveLength(0)
  })
})

describe('겹친 확인 전송은 같은 평가를 한 번만 보낸다(재진입 이중 마운트 · 완주+진입 겹침)', () => {
  it('flushPendingSession 두 번 동시 호출 → 요청 1회 · 큐 비움', async () => {
    h.ok = true
    const { flushPendingSession } = await import('../flush-session')
    await Promise.all([flushPendingSession(T0), flushPendingSession(T0)])
    expect(h.calls).toBe(1)
    expect(queue()).toHaveLength(0)
  })

  it('진입 전송이 나가 있는 동안 범위 확인 전송은 같은 항목을 다시 보내지 않고 failed(미확인)로 돌려준다(미확인)', async () => {
    h.ok = true
    const { flushPendingSession, flushScopedPending } = await import('../flush-session')
    const [, scoped] = await Promise.all([
      flushPendingSession(T0),
      flushScopedPending('user-A', ['apple@2026-11-13T09:59:00.000Z@flashcard']),
    ])
    expect(h.calls).toBe(1)
    // 타이밍에 따라 failed(전송 중) 또는 nothing-queued(이미 ACK 로 큐에서 내려감) — 어느 쪽도 두 번째 요청이나 거짓 「저장됨」이 아니다
    expect(['failed', 'nothing-queued']).toContain(scoped.status)
    expect(queue()).toHaveLength(0)
  })
})
