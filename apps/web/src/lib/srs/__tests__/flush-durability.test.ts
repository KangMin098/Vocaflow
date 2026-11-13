// apps/web/src/lib/srs/__tests__/flush-durability.test.ts
//
// **평가는 탭보다 오래 산다** — 세션을 완주하지 않고 떠나도 남는가.
//
// 이 회귀는 실측 결함에서 나왔다(2026-09-05): flush 는 "완주" 에만 걸려 있었고 큐는
// `sessionStorage` 였다. 30장 중 12장을 평가하고 ✕ 로 나가면 그 12장은 같은 탭에서
// 다음 세션을 **끝까지** 마칠 때만 올라갔고, 탭을 닫으면 영구히 사라졌다.
//
// 여기서 재는 것은 세 가지다:
//   ① 큐가 `localStorage` 에 산다 (탭을 닫아도 남는다)
//   ② 옛 `sessionStorage` 큐를 **버리지 않고** 옮긴다
//   ③ 떠나는 순간 전송이 실제로 나가고, 나갔으면 큐를 비운다
//
// ⚠️ 서버의 멱등 가드(중복 적재 방지)는 DB 가 필요해 여기서 못 잰다 —
//    `flush-actions.ts` 주석에 근거를 남겼고, 그 검증은 통합 테스트의 몫이다.
//    **여기서 재지 않는 것을 잰 것처럼 세지 않는다.**

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

class MemoryStorage {
  private map = new Map<string, string>()
  getItem(k: string) {
    return this.map.has(k) ? (this.map.get(k) as string) : null
  }
  setItem(k: string, v: string) {
    this.map.set(k, String(v))
  }
  removeItem(k: string) {
    this.map.delete(k)
  }
  clear() {
    this.map.clear()
  }
  get size() {
    return this.map.size
  }
}

const g = globalThis as unknown as Record<string, unknown>

/** Node 20+ 의 `navigator` 는 getter 전용이라 대입이 던진다 — 속성을 다시 정의한다. */
function setNavigator(value: unknown) {
  Object.defineProperty(globalThis, 'navigator', {
    value,
    configurable: true,
    writable: true,
  })
}

let local: MemoryStorage
let session: MemoryStorage
let beaconCalls: { url: string; body: string }[]

beforeEach(() => {
  local = new MemoryStorage()
  session = new MemoryStorage()
  beaconCalls = []
  g.window = g.window ?? {}
  g.localStorage = local
  g.sessionStorage = session
  g.Blob = class {
    parts: unknown[]
    constructor(parts: unknown[]) {
      this.parts = parts
    }
    text() {
      return String(this.parts[0])
    }
  }
  // Node 20+ 의 `navigator` 는 **getter 전용** 전역이라 대입이 던진다 —
  // 스텁을 심으려면 속성 자체를 다시 정의해야 한다.
  setNavigator({
    sendBeacon: (url: string, blob: { parts: unknown[] }) => {
      beaconCalls.push({ url, body: String(blob.parts[0]) })
      return true
    },
  })
  vi.resetModules()
})

afterEach(() => {
  delete g.window
  delete g.localStorage
  delete g.sessionStorage
  delete (globalThis as unknown as Record<string, unknown>).navigator
  delete g.Blob
})

const item = (word: string, at: string) => ({
  cardId: `card-${word}`,
  word,
  cardUpdate: {},
  rating: 3,
  reviewedAt: at,
  module: 'flashcard',
})

describe('평가 대기열은 탭보다 오래 산다', () => {
  it('평가는 localStorage 에 쌓인다 — sessionStorage 가 아니다', async () => {
    const store = await import('../session-storage')
    store.setSrsQueueOwner('user-1') // T-0172 — 큐는 계정별이다
    store.pushPendingResult(item('science', '2026-09-05T01:00:00.000Z'))

    expect(local.getItem('srs_pending')).not.toBeNull()
    expect(session.getItem('srs_pending')).toBeNull()
    expect(store.getPendingResults()).toHaveLength(1)
  })

  it('옛 sessionStorage 큐를 버리지 않고 옮긴다', async () => {
    session.setItem('srs_pending', JSON.stringify([item('study', '2026-09-05T01:00:00.000Z')]))
    const store = await import('../session-storage')
    store.setSrsQueueOwner('user-1') // T-0172 — 큐는 계정별이다
    store.pushPendingResult(item('create', '2026-09-05T01:01:00.000Z'))

    // 옛 큐 항목은 주인을 증명할 수 없어 보류(T-0172) — 옮기되 이 계정 몫으로 세지 않는다
    const words = (JSON.parse(local.getItem('srs_pending') ?? '[]') as { word: string }[]).map((p) => p.word).sort()
    expect(words).toEqual(['create', 'study'])
    expect(store.getPendingResults().map((p) => p.word)).toEqual(['create'])
    // 옮긴 뒤에는 옛 자리를 비운다 — 안 비우면 다음 읽기에서 또 합쳐져 두 번 올라간다.
    expect(session.getItem('srs_pending')).toBeNull()
  })

  it('비우면 이 계정 항목과 옛 sessionStorage 자리를 비운다', async () => {
    session.setItem('srs_pending', JSON.stringify([item('abandon', '2026-09-05T01:00:00.000Z')]))
    const store = await import('../session-storage')
    store.setSrsQueueOwner('user-1') // T-0172 — 큐는 계정별이다
    store.pushPendingResult(item('effective', '2026-09-05T01:02:00.000Z'))
    store.clearPendingResults()

    expect(store.getPendingResults()).toEqual([])
    // 주인 없는 옛 항목은 지우지 않고 보류로 남긴다(T-0172) — 이 계정 항목만 비운다
    expect(local.getItem('srs_pending')).toContain('abandon')
    expect(local.getItem('srs_pending')).not.toContain('effective')
    expect(session.getItem('srs_pending')).toBeNull()
  })
})

describe('떠나는 순간 전송', () => {
  it('큐가 있으면 beacon 으로 보내되 큐는 서버 확인 전까지 남긴다', async () => {
    const store = await import('../session-storage')
    store.setSrsQueueOwner('user-1') // T-0172 — 큐는 계정별이다
    store.pushPendingResult(item('develop', '2026-09-05T02:00:00.000Z'))
    store.pushPendingResult(item('achieve', '2026-09-05T02:00:01.000Z'))

    const { flushOnLeave } = await import('../flush-session')
    flushOnLeave()

    expect(beaconCalls).toHaveLength(1)
    expect(beaconCalls[0].url).toBe('/api/srs/flush')
    const sent = JSON.parse(beaconCalls[0].body) as { items: { word: string }[] }
    expect(sent.items.map((i) => i.word)).toEqual(['develop', 'achieve'])
    // beacon 의 true 는 저장 확인이 아니다 — 큐는 남기고 다음 진입의 확인 전송이 서버 ACK 로 지운다(T-0172 r1 P1-4).
    // 그 재전송의 이중 적용은 서버가 (vocabulary_id, attempted_at) 로 막는다.
    expect(store.getPendingResults().map((p) => p.word)).toEqual(['develop', 'achieve'])
  })

  it('한 번 떠날 때 겹쳐 불려도(언마운트 · hidden · pagehide) 같은 큐는 한 번만 보낸다', async () => {
    // E03 합성 코호트 실측(2026-11-13): 동시 두 전송이 서버 멱등 가드를 경합으로 통과해 learning_records 가 두 줄 생겼다.
    const store = await import('../session-storage')
    store.setSrsQueueOwner('user-1')
    store.pushPendingResult(item('develop', '2026-09-05T02:00:00.000Z'))
    const { flushOnLeave } = await import('../flush-session')
    const t = Date.parse('2026-11-13T05:11:50.000Z')
    flushOnLeave(t)
    flushOnLeave(t + 5)
    flushOnLeave(t + 40)
    expect(beaconCalls).toHaveLength(1)
    // 큐가 바뀌면(새 평가) 바로 보낸다
    store.pushPendingResult(item('achieve', '2026-09-05T02:00:01.000Z'))
    flushOnLeave(t + 100)
    expect(beaconCalls).toHaveLength(2)
    // 창이 지나면 같은 큐도 다시 보낸다(앞 전송이 실패했을 수 있다 — 큐는 남아 있다)
    flushOnLeave(t + 100 + 6000)
    expect(beaconCalls).toHaveLength(3)
  })

  it('[A] 뒤 [A,B] 면 A 는 한 번만, B 는 바로 보낸다 — 항목 단위 중복 제거', async () => {
    const store = await import('../session-storage')
    store.setSrsQueueOwner('user-1')
    store.pushPendingResult(item('develop', '2026-09-05T02:00:00.000Z'))
    const { flushOnLeave } = await import('../flush-session')
    const t = Date.parse('2026-11-13T05:11:50.000Z')
    flushOnLeave(t)
    store.pushPendingResult(item('achieve', '2026-09-05T02:00:01.000Z'))
    flushOnLeave(t + 10)
    expect(beaconCalls).toHaveLength(2)
    const words = (b: string) => (JSON.parse(b) as { items: { word: string }[] }).items.map((i) => i.word)
    expect(words(beaconCalls[0].body)).toEqual(['develop'])
    expect(words(beaconCalls[1].body)).toEqual(['achieve'])
    // 같은 낱말이라도 다른 평가(시각·등급)는 버리지 않는다
    store.pushPendingResult({ ...item('develop', '2026-09-05T02:00:02.000Z'), rating: 1 })
    flushOnLeave(t + 20)
    expect(beaconCalls).toHaveLength(3)
    expect(words(beaconCalls[2].body)).toEqual(['develop'])
  })

  it('빈 큐면 아무것도 보내지 않는다', async () => {
    const { flushOnLeave } = await import('../flush-session')
    flushOnLeave()
    expect(beaconCalls).toHaveLength(0)
  })

  it('beacon 이 실패하면 큐를 지우지 않는다 — 유실을 만들지 않는다', async () => {
    setNavigator({ sendBeacon: () => false })
    // keepalive fetch 폴백도 막아 "보낼 길이 없는" 상황을 만든다.
    g.fetch = () => {
      throw new Error('offline')
    }
    const store = await import('../session-storage')
    store.setSrsQueueOwner('user-1') // T-0172 — 큐는 계정별이다
    store.pushPendingResult(item('fundamental', '2026-09-05T03:00:00.000Z'))

    const { flushOnLeave } = await import('../flush-session')
    flushOnLeave()

    expect(store.getPendingResults()).toHaveLength(1)
    delete g.fetch
  })
})
