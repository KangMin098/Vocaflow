// apps/web/src/lib/srs/__tests__/flush-transport-dispatch.test.ts
//
// 2026-11-13 실측 회귀 — 완료 직후 탭을 닫으면 평가가 저장되지 않았다. 확인 전송(server action)이 라우터 action 큐에서 대기하는 동안
// 이탈 전송(beacon)은 그 항목을 「전송 중」으로 보고 뺐고, 대기 중 action 은 문서와 함께 사라졌다.
// 지금 확인 전송은 keepalive fetch 로 **호출 즉시 나간다** — 「전송 중」 표시가 붙은 순간 요청은 이미 네트워크에 있다.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    auth: {
      getSession: async () => ({ data: { session: { user: { id: 'user-A' } } }, error: null }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
    },
  }),
}))

class MemoryStorage {
  private map = new Map<string, string>()
  getItem(k: string) { return this.map.has(k) ? (this.map.get(k) as string) : null }
  setItem(k: string, v: string) { this.map.set(k, String(v)) }
  removeItem(k: string) { this.map.delete(k) }
}
const g = globalThis as unknown as Record<string, unknown>
type Call = { url: string; init: RequestInit }
let calls: Call[]
let beacons: string[]
let releases: (() => void)[]
const release = () => { for (const r of releases.splice(0)) r() }

const entry = (word: string, n: number) => ({ cardId: `c-${word}`, word, cardUpdate: {}, rating: 3, reviewedAt: `2026-11-13T01:00:0${n}.000Z`, module: 'flashcard', owner: 'user-A' })

beforeEach(() => {
  vi.resetModules()
  calls = []; beacons = []; releases = []
  g.window = {}
  g.localStorage = new MemoryStorage()
  g.sessionStorage = new MemoryStorage()
  vi.stubGlobal('navigator', { sendBeacon: (_u: string, b: Blob) => { void b.text().then((t) => beacons.push(t)); return true } })
  vi.stubGlobal('fetch', vi.fn((url: string, init: RequestInit) => {
    calls.push({ url, init })
    const items = JSON.parse(String(init.body)).items as { word: string; reviewedAt: string; module: string }[]
    const result = { ok: true, persisted: items.length, skipped: 0, duplicated: 0, unknownModule: 0, acked: items.map((i) => `${i.word}@${i.reviewedAt}@${i.module}`), skippedKeys: [] }
    return new Promise((resolve) => { releases.push(() => resolve({ json: async () => result })) })
  }))
})
afterEach(() => { delete g.window; delete g.localStorage; delete g.sessionStorage; vi.unstubAllGlobals() })

describe('확인 전송은 표시되는 순간 이미 나가 있다', () => {
  it('완료 직후 탭 닫기 — 확인 요청은 keepalive 로 이미 dispatch 됐고, 이탈 전송은 같은 항목을 다시 보내지 않는다', async () => {
    const storage = await import('../session-storage')
    const flush = await import('../flush-session')
    ;(g.localStorage as MemoryStorage).setItem('srs_pending', JSON.stringify([entry('ask', 1), entry('like', 2)]))
    await flush.resolveSrsQueueOwner()
    const keys = storage.getPendingResults().map(storage.pendingKey)

    const pending = flush.flushScopedPending('user-A', keys, { includeUnscoped: true })
    await vi.waitFor(() => expect(calls).toHaveLength(1))
    // 응답 전 = 탭을 닫는 순간
    expect(calls[0].url).toBe('/api/srs/flush')
    expect(calls[0].init.keepalive).toBe(true)
    expect(JSON.parse(String(calls[0].init.body)).items.map((i: { word: string }) => i.word)).toEqual(['ask', 'like'])
    flush.flushOnLeave(Date.parse('2026-11-13T02:00:00Z'))
    expect(beacons).toHaveLength(0)

    release()
    const outcome = await pending
    expect(outcome.status).toBe('sent')
    expect(outcome.acked).toHaveLength(2)
    expect(storage.getPendingResults()).toHaveLength(0)
  })

  it('keepalive 본문 상한을 넘는 큐는 일반 fetch 로, route 상한(500)을 넘으면 나눠 보낸다', async () => {
    const t = await import('../flush-transport')
    const many = Array.from({ length: 501 }, (_, i) => ({ word: `w${i}-${'x'.repeat(150)}`, rating: 3, reviewedAt: '2026-11-13T01:00:00.000Z', module: 'flashcard', owner: 'user-A' }))
    const p = t.postFlushItems(many)
    await vi.waitFor(() => expect(calls).toHaveLength(2))
    expect(calls[0].init.keepalive).toBe(false)
    expect(calls[1].init.keepalive).toBe(true)
    release()
    const merged = await p
    expect(merged.ok).toBe(true)
    if (merged.ok) expect(merged.acked).toHaveLength(501)
  })
})
