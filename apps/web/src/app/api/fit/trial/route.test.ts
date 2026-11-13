// apps/web/src/app/api/fit/trial/route.test.ts
//
// T-0378 — 설치된 실제 Next NextRequest 를 실제 라우트(POST · GET)에 넣는다. Next 14.2.35 는 127.0.0.1 요청의
//   req.url 을 localhost 로 정규화하므로, 원래 엄격한 originAllowed 는 같은 출처 127 브라우저를 bad_origin 으로 막았다.
//   저장소 · 세션은 주입 대역(가짜 저장소 · 가짜 getUser)이다 — 실제 Auth · DB · 네트워크 없음.
import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { TRIAL_EXCERPT_SHA256, TRIAL_ITEM_ID } from '@/lib/textfit/reading-trial'

const calls = { store: 0, record: 0, auth: 0 }

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => {
    calls.auth++
    return { auth: { getUser: async () => ({ data: { user: null }, error: null }) } }
  },
}))

vi.mock('@/lib/textfit/trial-link-store', async (orig) => {
  const real = await orig<typeof import('@/lib/textfit/trial-link-store')>()
  return {
    ...real,
    createServiceTrialLinkStore: () => {
      calls.store++
      return {
        record: async () => {
          calls.record++
          return { ok: true, record_id: 'rec-1', recorded_at: '2026-11-02T00:00:00.000Z', correct: true, response_count: 1 }
        },
        prepare: async () => ({ ok: false, code: 'no_chain' }),
        pendingSummary: async () => ({ ok: false, code: 'pending_missing' }),
        claim: async () => ({ ok: false, code: 'pending_missing' }),
        decline: async () => ({ ok: false, code: 'pending_missing' }),
        abandon: async () => ({ ok: true }),
        withdraw: async () => ({ ok: false, code: 'link_missing' }),
        result: async () => ({ ok: true, records: [] }),
      }
    },
  }
})

const URL127 = 'http://127.0.0.1:3311/api/fit/trial'
const RECORD = { op: 'record', itemId: TRIAL_ITEM_ID, sourceHash: TRIAL_EXCERPT_SHA256, choice: 1 }

function nextPost(headers: Record<string, string>, body: unknown = RECORD, url = URL127) {
  return new NextRequest(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) })
}

async function route() {
  return import('./route')
}

beforeEach(() => {
  calls.store = calls.record = calls.auth = 0
  vi.stubEnv('FIT_TRIAL_LINK_ENABLED', '1')
  vi.stubEnv('NEXT_PUBLIC_SITE_URL', '')
})
afterEach(() => {
  vi.unstubAllEnvs()
})

describe('설치된 NextRequest 정규화 사실', () => {
  it('NextRequest(127).url 은 localhost 로 바뀌고, new Request(req).url 은 원래 127 을 유지한다', () => {
    const req = nextPost({ origin: 'http://127.0.0.1:3311' })
    expect(req.url).toBe('http://localhost:3311/api/fit/trial')
    expect(new Request(req).url).toBe(URL127)
  })

  it('이전 경계(NextRequest 를 그대로 넘김)는 같은 출처 127 을 403 bad_origin 으로 막는다 — 저장소 · 인증 0', async () => {
    const { handleTrialLink, TRIAL_LINK_RATE_LIMIT } = await import('@/lib/textfit/trial-link-server')
    const { TokenBucketLimiter } = await import('@/lib/textfit/rate-limit')
    let made = 0
    const res = await handleTrialLink(nextPost({ origin: 'http://127.0.0.1:3311' }), {
      env: { FIT_TRIAL_LINK_ENABLED: '1' },
      getUserId: async () => null,
      makeStore: () => {
        made++
        throw new Error('unreachable')
      },
      limiter: new TokenBucketLimiter(TRIAL_LINK_RATE_LIMIT),
      now: () => 0,
    })
    expect(res.status).toBe(403)
    expect(await res.json()).toEqual({ ok: false, code: 'bad_origin' })
    expect(made).toBe(0)
  })
})

describe('실제 라우트 + 실제 NextRequest', () => {
  it('같은 출처 127 POST record → 기존 검증을 지나 저장소 한 번 · 본문은 사본에서 한 번만 읽는다', async () => {
    const { POST } = await route()
    const req = nextPost({ origin: 'http://127.0.0.1:3311' })
    const textSpy = vi.spyOn(req, 'text')
    const jsonSpy = vi.spyOn(req, 'json')
    const res = await POST(req)
    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({ ok: true, recordId: 'rec-1', correct: true })
    expect(calls).toEqual({ store: 1, record: 1, auth: 0 })
    expect(textSpy).not.toHaveBeenCalled()
    expect(jsonSpy).not.toHaveBeenCalled()
    expect(req.bodyUsed).toBe(true) // 본문은 사본으로 옮겨져 한 번 소비됐다
  })

  it.each([
    ['적대 출처', { origin: 'https://evil.test' }],
    ['다른 포트', { origin: 'http://127.0.0.1:3312' }],
    ['localhost 별칭(허용 목록 없음)', { origin: 'http://localhost:3311' }],
    ['cross-site', { origin: 'http://127.0.0.1:3311', 'sec-fetch-site': 'cross-site' }],
    ['Origin 없음', {}],
    ['깨진 Origin', { origin: 'not a url' }],
    ['null Origin', { origin: 'null' }],
  ])('%s → 403 bad_origin · 저장소 0 · 인증 0', async (_n, h) => {
    const { POST } = await route()
    const res = await POST(nextPost(h as Record<string, string>))
    expect(res.status).toBe(403)
    expect(await res.json()).toEqual({ ok: false, code: 'bad_origin' })
    expect(calls).toEqual({ store: 0, record: 0, auth: 0 })
  })

  it('설정된 비루프백 사이트 출처는 이전과 같이 허용 · 다른 비루프백은 거부', async () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://vocaflow.example')
    const { POST } = await route()
    const ok = await POST(nextPost({ origin: 'https://vocaflow.example' }, RECORD, 'https://vocaflow.example/api/fit/trial'))
    expect(ok.status).toBe(200)
    const bad = await POST(nextPost({ origin: 'https://other.example' }, RECORD, 'https://vocaflow.example/api/fit/trial'))
    expect(bad.status).toBe(403)
    expect(calls.record).toBe(1)
  })

  it("'0' 이면 꺼짐 → 404 gate_disabled · 저장소 0 · 인증 0(POST · GET)", async () => {
    vi.stubEnv('FIT_TRIAL_LINK_ENABLED', '0')
    const { POST, GET } = await route()
    const p = await POST(nextPost({ origin: 'http://127.0.0.1:3311' }))
    const g = await GET(new NextRequest(URL127, { method: 'GET', headers: { origin: 'http://127.0.0.1:3311' } }))
    expect([p.status, g.status]).toEqual([404, 404])
    expect(calls).toEqual({ store: 0, record: 0, auth: 0 })
  })

  it('GET 도 같은 경계 — 같은 출처 127 은 출처를 지나 인증으로(비로그인 401) · 적대 출처는 403 · 저장소 0', async () => {
    const { GET } = await route()
    const same = await GET(new NextRequest(URL127, { method: 'GET', headers: { origin: 'http://127.0.0.1:3311' } }))
    expect(same.status).toBe(401)
    expect(calls).toEqual({ store: 0, record: 0, auth: 1 })
    const hostile = await GET(new NextRequest(URL127, { method: 'GET', headers: { origin: 'https://evil.test' } }))
    expect(hostile.status).toBe(403)
    expect(calls.auth).toBe(1)
  })
})
