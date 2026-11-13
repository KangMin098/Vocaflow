// apps/web/src/lib/textfit/__tests__/trial-link-server.test.ts
//
// T-0359 서버 관문 · 출처 · 실패 닫힘 — 저장소 대역(double)으로 「특권 클라이언트를 만들기 전에 거부」를 센다.
import { describe, expect, it, vi } from 'vitest'

import { TRIAL_EXCERPT_SHA256, TRIAL_ITEM_ID } from '../reading-trial'
import { TokenBucketLimiter } from '../rate-limit'
import { TRIAL_HEAD_COOKIE, TRIAL_PENDING_COOKIE, createTrialLinkFetchClient, isTrialLinkServerEnabled } from '../trial-link-contract'
import { handleTrialLink, readHostCookie, type TrialLinkDeps } from '../trial-link-server'
import { TrialStoreUnavailable, createRpcTrialLinkStore, type TrialLinkStore } from '../trial-link-store'

const ORIGIN = 'https://vocaflow.test'
const RECORD = { op: 'record', itemId: TRIAL_ITEM_ID, sourceHash: TRIAL_EXCERPT_SHA256, choice: 1 }

function req(body: unknown, headers: Record<string, string> = { origin: ORIGIN }, method = 'POST') {
  return new Request(`${ORIGIN}/api/fit/trial`, { method, headers, body: method === 'POST' ? JSON.stringify(body) : undefined })
}

function mkDeps(over: Partial<TrialLinkDeps> = {}) {
  const makeStore = vi.fn((): TrialLinkStore => {
    throw new TrialStoreUnavailable('double')
  })
  const getUserId = vi.fn(async () => 'u')
  const deps: TrialLinkDeps = {
    env: { FIT_TRIAL_LINK_ENABLED: '1' },
    getUserId,
    makeStore,
    limiter: new TokenBucketLimiter({ capacity: 100, refillPerSecond: 1, idleTtlMs: 60_000, maxKeys: 10 }),
    now: () => 0,
    ...over,
  }
  return { deps, makeStore: over.makeStore ?? makeStore, getUserId: over.getUserId ?? getUserId }
}

describe('서버 관문(FIT_TRIAL_LINK_ENABLED)', () => {
  it('값 "0" 만 꺼짐', () => {
    expect(isTrialLinkServerEnabled({ FIT_TRIAL_LINK_ENABLED: '0' })).toBe(false)
  })
  it.each([undefined, '', '1', 'true', 'yes', ' 1'])('값 %j 은 켜짐(기본 켜짐 · 2026-11-13)', (v) => {
    expect(isTrialLinkServerEnabled({ FIT_TRIAL_LINK_ENABLED: v })).toBe(true)
  })
  it.each(['record', 'prepare', 'claim', 'decline', 'abandon', 'withdraw'])('꺼져 있으면 %s 직접 요청도 404 · 저장소 · 세션 미생성', async (op) => {
    const { deps, makeStore, getUserId } = mkDeps({ env: { FIT_TRIAL_LINK_ENABLED: '0' } })
    const res = await handleTrialLink(req(op === 'record' ? RECORD : { op }), deps)
    expect(res.status).toBe(404)
    expect(await res.json()).toEqual({ ok: false, code: 'gate_disabled' })
    expect(makeStore).not.toHaveBeenCalled()
    expect(getUserId).not.toHaveBeenCalled()
    expect(res.headers.get('set-cookie')).toBeNull()
  })
  it('꺼져 있으면 GET 결과 조회도 404', async () => {
    const { deps, makeStore } = mkDeps({ env: { FIT_TRIAL_LINK_ENABLED: '0' } })
    expect((await handleTrialLink(req(null, {}, 'GET'), deps)).status).toBe(404)
    expect(makeStore).not.toHaveBeenCalled()
  })
})

describe('출처 · 쿠키 · 한도 — 저장소 전에 거부', () => {
  it.each([
    ['Origin 없음', {}],
    ['다른 출처', { origin: 'https://evil.test' }],
    ['cross-site', { origin: ORIGIN, 'sec-fetch-site': 'cross-site' }],
  ])('%s → bad_origin', async (_n, h) => {
    const { deps, makeStore } = mkDeps()
    const res = await handleTrialLink(req(RECORD, h as Record<string, string>), deps)
    expect((await res.json()).code).toBe('bad_origin')
    expect(makeStore).not.toHaveBeenCalled()
  })
  it('레이트리밋 초과 → 429', async () => {
    const { deps, makeStore } = mkDeps({ limiter: new TokenBucketLimiter({ capacity: 0, refillPerSecond: 0.001, idleTtlMs: 1, maxKeys: 1 }) })
    expect((await handleTrialLink(req(RECORD), deps)).status).toBe(429)
    expect(makeStore).not.toHaveBeenCalled()
  })
  it('readHostCookie: 중복은 무효 · 형식 밖 값은 없음 처리', () => {
    const v = 'a'.repeat(43)
    expect(readHostCookie(`${TRIAL_HEAD_COOKIE}=${v}`, TRIAL_HEAD_COOKIE)).toEqual({ ok: true, value: v })
    expect(readHostCookie(`${TRIAL_HEAD_COOKIE}=${v}; x=1; ${TRIAL_HEAD_COOKIE}=${v}`, TRIAL_HEAD_COOKIE)).toEqual({ ok: false })
    expect(readHostCookie(`${TRIAL_HEAD_COOKIE}=short`, TRIAL_HEAD_COOKIE)).toEqual({ ok: true, value: null })
  })
  it('본문 상한 초과 → bad_request', async () => {
    const { deps, makeStore } = mkDeps()
    const res = await handleTrialLink(req({ ...RECORD, pad: 'x'.repeat(2000) }), deps)
    expect(res.status).toBe(400)
    expect(makeStore).not.toHaveBeenCalled()
  })
})

describe('실패 닫힘', () => {
  it('저장소 생성 실패(env 없음 등) → 503 · 성공 쿠키 없음', async () => {
    const { deps } = mkDeps()
    const res = await handleTrialLink(req(RECORD), deps)
    expect(res.status).toBe(503)
    expect(await res.json()).toEqual({ ok: false, code: 'store_unavailable' })
    expect(res.headers.get('set-cookie')).toBeNull()
  })
  it('RPC 오류 · 모르는 모양도 store_unavailable 로 닫힌다', async () => {
    for (const rpc of [
      async () => ({ data: null, error: { message: 'down' } }),
      async () => ({ data: { weird: 1 }, error: null }),
      async () => ({ data: { ok: false }, error: null }),
      async () => {
        throw new Error('net')
      },
    ]) {
      const { deps } = mkDeps({ makeStore: () => createRpcTrialLinkStore(rpc) })
      const res = await handleTrialLink(req(RECORD), deps)
      expect(res.status).toBe(503)
      expect(res.headers.get('set-cookie')).toBeNull()
    }
  })
  it('getUser 가 던지면 unauthenticated · 저장소 미생성', async () => {
    const { deps, makeStore } = mkDeps({
      getUserId: async () => {
        throw new Error('auth down')
      },
    })
    const res = await handleTrialLink(req({ op: 'prepare' }, { origin: ORIGIN, cookie: `${TRIAL_HEAD_COOKIE}=${'a'.repeat(43)}` }), deps)
    expect((await res.json()).code).toBe('unauthenticated')
    expect(makeStore).not.toHaveBeenCalled()
  })
})

describe('P01 성공 모양 검사', () => {
  const T = '2026-11-01T00:00:00.000Z'
  const CHOICE = { itemId: TRIAL_ITEM_ID, sourceHash: TRIAL_EXCERPT_SHA256, choice: 1 } as const
  it.each([
    ['맨 ok', { ok: true }],
    ['record_id 없음', { ok: true, recorded_at: T, correct: true, response_count: 1 }],
    ['시각 깨짐', { ok: true, record_id: 'r', recorded_at: 'nope', correct: true, response_count: 1 }],
    ['응답 수 0', { ok: true, record_id: 'r', recorded_at: T, correct: true, response_count: 0 }],
    ['정오 문자열', { ok: true, record_id: 'r', recorded_at: T, correct: 'yes', response_count: 1 }],
  ])('record 저장소 성공 %s → 503 · 쿠키 없음', async (_n, data) => {
    const { deps } = mkDeps({ makeStore: () => createRpcTrialLinkStore(async () => ({ data, error: null })) })
    const res = await handleTrialLink(req(RECORD), deps)
    expect(res.status).toBe(503)
    expect(res.headers.get('set-cookie')).toBeNull()
  })
  it('claim · prepare · pendingSummary · result 저장소 맨 ok 도 store_unavailable', async () => {
    const store = createRpcTrialLinkStore(async () => ({ data: { ok: true }, error: null }))
    await expect(store.claim({ pendingHash: 'h', userId: 'u', consentVersion: 'v', consentScope: 's' })).rejects.toBeInstanceOf(TrialStoreUnavailable)
    await expect(store.prepare({ headHash: 'h', userId: 'u', pendingHash: 'p' })).rejects.toBeInstanceOf(TrialStoreUnavailable)
    await expect(store.pendingSummary({ pendingHash: 'p', userId: 'u' })).rejects.toBeInstanceOf(TrialStoreUnavailable)
    await expect(store.result({ userId: 'u' })).rejects.toBeInstanceOf(TrialStoreUnavailable)
    const empty = createRpcTrialLinkStore(async () => ({ data: { ok: true, records: [] }, error: null }))
    expect(await empty.result({ userId: 'u' })).toEqual({ ok: true, records: [] })
    const badRow = createRpcTrialLinkStore(async () => ({ data: { ok: true, records: [{ record_id: 'r' }] }, error: null }))
    await expect(badRow.result({ userId: 'u' })).rejects.toBeInstanceOf(TrialStoreUnavailable)
  })
  it('withdraw 저장소 · 클라이언트 성공 모양 검사', async () => {
    const bad = createRpcTrialLinkStore(async () => ({ data: { ok: true, link_id: 'l' }, error: null }))
    await expect(bad.withdraw({ linkId: 'l', userId: 'u' })).rejects.toBeInstanceOf(TrialStoreUnavailable)
    const respond = (body: unknown) => (async () => new Response(JSON.stringify(body), { status: 200 })) as unknown as typeof fetch
    expect(await createTrialLinkFetchClient(respond({ ok: true, status: 'withdrawn' })).withdraw('l')).toEqual({ ok: false, code: 'store_unavailable' })
    const good = { ok: true, status: 'withdrawn', linkId: 'l', withdrawnAt: T, replayed: false }
    expect(await createTrialLinkFetchClient(respond(good)).withdraw('l')).toEqual(good)
  })
  it('fetch 클라이언트: 맨 ok · 필드 누락 성공은 store_unavailable, 올바른 성공은 통과', async () => {
    const respond = (body: unknown) => (async () => new Response(JSON.stringify(body), { status: 200 })) as unknown as typeof fetch
    const bare = createTrialLinkFetchClient(respond({ ok: true }))
    for (const r of [await bare.record(CHOICE), await bare.prepare(), await bare.claim(), await bare.decline(), await bare.abandon(), await bare.result()]) {
      expect(r).toEqual({ ok: false, code: 'store_unavailable' })
    }
    expect(await createTrialLinkFetchClient(respond({ ok: true, status: 'linked', linkId: 'l', linkedAt: T, recordId: null })).claim()).toEqual({ ok: false, code: 'store_unavailable' })
    const good = { ok: true, status: 'linked', linkId: 'l', linkedAt: T, recordId: 'r', replayed: false }
    expect(await createTrialLinkFetchClient(respond(good)).claim()).toEqual(good)
    expect(await createTrialLinkFetchClient(respond({ ok: true, records: [] })).result()).toEqual({ ok: true, records: [] })
    const rec = { ok: true, recordId: 'r', recordedAt: T, version: 1, correct: true, answerKey: { explanation_ko: 'x' }, responseCount: 1, assistance: 'guided' }
    expect(await createTrialLinkFetchClient(respond(rec)).record(CHOICE)).toEqual(rec)
    expect(await createTrialLinkFetchClient(respond({ ...rec, assistance: 'independent' })).record(CHOICE)).toEqual({ ok: false, code: 'store_unavailable' })
  })
})

describe('F02 로컬 종료(abandon)는 머리 · 대기 쿠키를 둘 다 지운다', () => {
  const H = 'a'.repeat(43)
  const P = 'p'.repeat(43)
  const cleared = (res: Response) =>
    res.headers
      .getSetCookie()
      .filter((c) => /Max-Age=0/.test(c))
      .map((c) => c.slice(0, c.indexOf('=')))
      .sort()
  function storeWith(abandon: TrialLinkStore['abandon']) {
    const calls: string[] = []
    const store = new Proxy({} as TrialLinkStore, {
      get: (_t, k: string) => {
        if (k === 'abandon') return (a: { headHash: string }) => (calls.push('abandon'), abandon(a))
        return () => {
          calls.push(k)
          throw new Error(`unexpected ${k}`)
        }
      },
    })
    return { store, calls }
  }
  it('머리 없음 + 다른 계정 대기 쿠키 → 둘 다 삭제 · 저장소 연산 없음', async () => {
    const { deps, makeStore } = mkDeps()
    const res = await handleTrialLink(req({ op: 'abandon' }, { origin: ORIGIN, cookie: `${TRIAL_PENDING_COOKIE}=${P}` }), deps)
    expect(await res.json()).toEqual({ ok: true, status: 'abandoned' })
    expect(cleared(res)).toEqual([TRIAL_HEAD_COOKIE, TRIAL_PENDING_COOKIE].sort())
    expect(makeStore).not.toHaveBeenCalled()
  })
  it.each([
    ['정상 머리', { ok: true } as const],
    ['허용된 no_chain', { ok: false, code: 'no_chain' } as const],
  ])('%s 종료 → 둘 다 삭제 · abandon RPC 한 번만', async (_n, outcome) => {
    const { store, calls } = storeWith(async () => outcome)
    const { deps } = mkDeps({ makeStore: () => store })
    const res = await handleTrialLink(req({ op: 'abandon' }, { origin: ORIGIN, cookie: `${TRIAL_HEAD_COOKIE}=${H}; ${TRIAL_PENDING_COOKIE}=${P}` }), deps)
    expect(res.status).toBe(200)
    expect(cleared(res)).toEqual([TRIAL_HEAD_COOKIE, TRIAL_PENDING_COOKIE].sort())
    expect(calls).toEqual(['abandon'])
  })
  it('저장소 실패는 성공이 아니다 — 503 · 대기 쿠키 유지', async () => {
    const { store } = storeWith(async () => {
      throw new TrialStoreUnavailable('fit_trial_abandon')
    })
    const { deps } = mkDeps({ makeStore: () => store })
    const res = await handleTrialLink(req({ op: 'abandon' }, { origin: ORIGIN, cookie: `${TRIAL_HEAD_COOKIE}=${H}; ${TRIAL_PENDING_COOKIE}=${P}` }), deps)
    expect(res.status).toBe(503)
    expect(res.headers.get('set-cookie')).toBeNull()
  })
})
