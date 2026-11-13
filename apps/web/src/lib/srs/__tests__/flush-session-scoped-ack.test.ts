// apps/web/src/lib/srs/__tests__/flush-session-scoped-ack.test.ts
//
// T-0433 — 범위를 정한 확인 전송(flushScopedPending). 실제 대기열(session-storage) · 실제 주인 해석 + 대역 서버 액션.
// 확인은 **보낸 범위 키에 대한 명시적 ACK** 뿐이다: 다른 키 · 다른 계정 ACK · ok 인데 ACK 없음 · 큐에 없는 키는 확인이 아니다.
// 다시 보내기는 큐의 원래 항목(같은 rating · reviewedAt)만 보내고 새 항목을 만들지 않는다. 기존 flushPendingSession 은 그대로.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

type Item = { word: string; owner?: string; reviewedAt: string; module: string; rating: number }
type Session = { user: { id: string } } | null
const h = vi.hoisted(() => ({
  user: null as string | null,
  listeners: [] as ((event: string, session: { user: { id: string } } | null) => void)[],
  calls: [] as Item[][],
  respond: null as null | ((items: Item[]) => unknown),
}))

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    auth: {
      getSession: async () => ({ data: { session: h.user ? { user: { id: h.user } } : null }, error: null }),
      onAuthStateChange: (cb: (event: string, session: Session) => void) => { h.listeners.push(cb); return { data: { subscription: { unsubscribe: () => {} } } } },
    },
  }),
}))
vi.mock('../flush-transport', async () => { const m = await import('../flush-actions'); return { postFlushItems: (items: Parameters<typeof m.flushPendingSrsResults>[0]) => m.flushPendingSrsResults(items) } })
vi.mock('../flush-actions', () => ({
  flushPendingSrsResults: async (items: Item[]) => {
    h.calls.push(items)
    if (h.respond) return h.respond(items)
    return { ok: true, persisted: items.length, skipped: 0, duplicated: 0, acked: items.map((i) => `${i.word}@${i.reviewedAt}@${i.module}`) }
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
const queue = () => JSON.parse(local.getItem('srs_pending') ?? '[]') as Item[]
const at = (n: number) => `2026-11-02T01:00:0${n}.000Z`
const entry = (word: string, n: number, owner: string, rating = 3) => ({ cardId: `c-${word}`, word, cardUpdate: {}, rating, reviewedAt: at(n), module: 'wordvault', owner })
const key = (word: string, n: number) => `${word}@${at(n)}@wordvault`
const ack = (keys: string[]) => ({ ok: true, persisted: 0, skipped: 0, duplicated: keys.length, acked: keys })

beforeEach(() => {
  vi.resetModules()
  h.user = 'user-A'; h.listeners = []; h.calls = []; h.respond = null
  local = new MemoryStorage()
  g.window = {}
  g.localStorage = local
  g.sessionStorage = new MemoryStorage()
})
afterEach(() => { delete g.window; delete g.localStorage; delete g.sessionStorage })

async function load() {
  return { storage: await import('../session-storage'), flush: await import('../flush-session') }
}
function seed(items: ReturnType<typeof entry>[]) { local.setItem('srs_pending', JSON.stringify(items)) }

describe('flushScopedPending', () => {
  it('부분 ACK: 확인된 범위 키만 지우고 나머지는 원래 평가 그대로 남긴다 → 남은 것만 다시 보내 모두 확인', async () => {
    seed([entry('harbor', 1, 'user-A', 2), entry('lantern', 2, 'user-A', 4), entry('meadow', 3, 'user-A', 1)])
    const { flush } = await load()
    const keys = [key('harbor', 1), key('lantern', 2), key('meadow', 3)]
    h.respond = () => ack([key('harbor', 1)])
    const first = await flush.flushScopedPending('user-A', keys)
    expect(first).toEqual({ status: 'sent', acked: [key('harbor', 1)], missing: [], skipped: [] })
    expect(queue().map((p) => [p.word, p.rating, p.reviewedAt])).toEqual([['lantern', 4, at(2)], ['meadow', 1, at(3)]])
    h.respond = null
    const second = await flush.flushScopedPending('user-A', [key('lantern', 2), key('meadow', 3)])
    expect(second.status).toBe('sent')
    expect(second.acked.sort()).toEqual([key('lantern', 2), key('meadow', 3)])
    expect(h.calls[1].map((i) => [i.word, i.rating, i.reviewedAt])).toEqual([['lantern', 4, at(2)], ['meadow', 1, at(3)]])
    expect(queue()).toEqual([])
  })

  it('ACK 가 범위 밖 키 · ok 인데 ACK 없음 · ok:false · 예외는 확인이 아니다(큐 보존)', async () => {
    seed([entry('harbor', 1, 'user-A')])
    const { flush } = await load()
    const keys = [key('harbor', 1)]
    for (const respond of [() => ack(['other@x@wordvault']), () => ack([]), () => ({ ok: false, error: 'boom' }), () => { throw new Error('network') }]) {
      h.respond = respond
      const r = await flush.flushScopedPending('user-A', keys)
      expect(r.acked).toEqual([])
      expect(queue()).toHaveLength(1)
    }
  })

  it('F01 — 보내지 않은 대기 항목(old)의 키가 ACK 에 들어 있어도 지우지 않고 확인으로 치지 않는다', async () => {
    seed([entry('old', 0, 'user-A'), entry('harbor', 1, 'user-A')])
    const { flush } = await load()
    h.respond = () => ack([key('old', 0)])
    const r = await flush.flushScopedPending('user-A', [key('harbor', 1)])
    expect(h.calls[0].map((i) => i.word)).toEqual(['harbor'])
    expect(r).toEqual({ status: 'sent', acked: [], missing: [], skipped: [] })
    expect(queue().map((p) => p.word)).toEqual(['old', 'harbor'])
    // 함께 보낸 경우(includeUnscoped)에는 그 ACK 로 지워도 된다(기존 동작)
    const r2 = await flush.flushScopedPending('user-A', [key('harbor', 1)], { includeUnscoped: true })
    expect(r2.acked).toEqual([])
    expect(queue().map((p) => p.word)).toEqual(['harbor'])
  })

  it('큐에 없는 범위 키는 missing — 보내지 않고 확인으로 치지 않는다', async () => {
    seed([entry('harbor', 1, 'user-A')])
    const { flush } = await load()
    const r = await flush.flushScopedPending('user-A', [key('harbor', 1), key('ghost', 9)])
    expect(r).toEqual({ status: 'sent', acked: [key('harbor', 1)], missing: [key('ghost', 9)], skipped: [] })
    expect(h.calls[0].map((i) => i.word)).toEqual(['harbor'])
    const none = await flush.flushScopedPending('user-A', [key('ghost', 9)])
    expect(none).toEqual({ status: 'nothing-queued', acked: [], missing: [key('ghost', 9)] })
    expect(h.calls).toHaveLength(1)
  })

  it('다른 계정 · 로그아웃이면 보내지 않는다(identity-unavailable) · 다른 계정 항목은 그대로', async () => {
    seed([entry('harbor', 1, 'user-A'), entry('apple', 4, 'user-B')])
    const { flush } = await load()
    h.user = 'user-B'
    expect(await flush.flushScopedPending('user-A', [key('harbor', 1)])).toEqual({ status: 'identity-unavailable', acked: [], missing: [] })
    h.user = null
    expect(await flush.flushScopedPending('user-A', [key('harbor', 1)])).toEqual({ status: 'identity-unavailable', acked: [], missing: [] })
    expect(h.calls).toEqual([])
    expect(queue()).toHaveLength(2)
  })

  it('범위 전송(기본)은 범위 키만 보낸다 · includeUnscoped 는 이 계정 대기 항목 전체를 보내되 결과는 범위 키만 센다 · 다른 계정 항목은 보내지 않는다', async () => {
    seed([entry('old', 0, 'user-A'), entry('harbor', 1, 'user-A'), entry('apple', 4, 'user-B')])
    const { flush } = await load()
    await flush.flushScopedPending('user-A', [key('harbor', 1)])
    expect(h.calls[0].map((i) => i.word)).toEqual(['harbor'])
    seed([entry('old', 0, 'user-A'), entry('harbor', 1, 'user-A'), entry('apple', 4, 'user-B')])
    const r = await flush.flushScopedPending('user-A', [key('harbor', 1)], { includeUnscoped: true })
    expect(h.calls[1].map((i) => i.word)).toEqual(['old', 'harbor'])
    expect(r.acked).toEqual([key('harbor', 1)])
    expect(queue().map((p) => p.word)).toEqual(['apple'])
  })

  it('기존 flushPendingSession 은 결과 없이 그대로(void · ACK 만 지움)', async () => {
    seed([entry('harbor', 1, 'user-A'), entry('lantern', 2, 'user-A')])
    const { flush } = await load()
    h.respond = () => ack([key('harbor', 1)])
    expect(await flush.flushPendingSession()).toBeUndefined()
    expect(queue().map((p) => p.word)).toEqual(['lantern'])
  })

  it('적용 없이 ACK 된 키(단어장에 없음 등)는 큐에서 내리되 저장(acked)이 아니라 skipped 로 돌려준다', async () => {
    seed([entry('harbor', 1, 'user-A'), entry('ghostword', 2, 'user-A')])
    const { flush } = await load()
    h.respond = () => ({ ok: true, persisted: 1, skipped: 1, duplicated: 0, unknownModule: 0, acked: [key('harbor', 1), key('ghostword', 2)], skippedKeys: [key('ghostword', 2)] })
    const r = await flush.flushScopedPending('user-A', [key('harbor', 1), key('ghostword', 2)])
    expect(r).toEqual({ status: 'sent', acked: [key('harbor', 1)], missing: [], skipped: [key('ghostword', 2)] })
    expect(queue()).toEqual([])
  })
})

describe('확인 전송이 진행 중일 때 이탈 전송', () => {
  it('보내는 중인 항목은 이탈 전송에서 빼고, 끝난 뒤에는 다시 보낼 수 있다', async () => {
    // 학습자 A 실측(2026-11-13): 같은 (vocabulary_id, attempted_at) 기록이 6쌍 두 줄 — 겹친 전송이 서버 읽고-쓰기 가드를 경합으로 통과
    const beacons: string[] = []
    Object.defineProperty(globalThis, 'navigator', {
      value: { sendBeacon: (_u: string, b: { parts: unknown[] }) => { beacons.push(String(b.parts[0])); return true } },
      configurable: true, writable: true,
    })
    g.Blob = class { parts: unknown[]; constructor(p: unknown[]) { this.parts = p } }
    let release: (v: unknown) => void = () => {}
    h.respond = (items) => new Promise((r) => { release = () => r(ack(items.map((i) => `${i.word}@${i.reviewedAt}@${i.module}`))) })
    const { storage, flush } = await load()
    seed([entry('alpha', 1, 'user-A')])
    storage.setSrsQueueOwner('user-A')
    const pending = flush.flushScopedPending('user-A', [key('alpha', 1)])
    await vi.waitFor(() => expect(h.calls).toHaveLength(1))
    flush.flushOnLeave(Date.parse('2026-11-13T05:00:00Z'))
    expect(beacons).toHaveLength(0)
    // 진행 중 새 평가는 그대로 간다
    seed([entry('alpha', 1, 'user-A'), entry('beta', 2, 'user-A')])
    flush.flushOnLeave(Date.parse('2026-11-13T05:00:01Z'))
    expect(beacons.map((b) => (JSON.parse(b) as { items: Item[] }).items.map((i) => i.word))).toEqual([['beta']])
    release(null)
    await pending
    delete (globalThis as unknown as Record<string, unknown>).navigator
    delete g.Blob
  })
})
