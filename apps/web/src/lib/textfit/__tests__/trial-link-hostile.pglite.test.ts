// apps/web/src/lib/textfit/__tests__/trial-link-hostile.pglite.test.ts
//
// T-0359 적대 픽스처(C) — 실제 handleTrialLink 를 제안 SQL(proposed.apply.sql)을 올린 격리 PGlite 위에서 돌린다.
//   본문 · URL 토큰 · 중복 쿠키 · 출처 · GET 읽기 전용(S01) · 분기 동결 · 동의 없는 연결 · 다른 계정 핸들 · 이미 소유된 행 ·
//   저장소 불가 · 관문 꺼짐을 센다. 합성 주체만. ⚠️ 단일 프로세스 PGlite — 동시성 · 다중 연결 잠금은 증명하지 않는다.
import { PGlite } from '@electric-sql/pglite'
import fs from 'node:fs'
import path from 'node:path'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { TRIAL_EXCERPT_SHA256, TRIAL_ITEM_ID } from '../reading-trial'
import { TokenBucketLimiter } from '../rate-limit'
import {
  TRIAL_HEAD_COOKIE,
  TRIAL_LINK_CONSENT_VERSION,
  TRIAL_LINK_SCOPE,
  TRIAL_PENDING_COOKIE,
} from '../trial-link-contract'
import { handleTrialLink, type TrialLinkDeps } from '../trial-link-server'
import { TrialStoreUnavailable, createRpcTrialLinkStore, type TrialRpc } from '../trial-link-store'

const SQL = path.resolve(process.cwd(), '../../output/claude-team/r0-trial-account-bridge/proposed.apply.sql')
const A = '11111111-1111-4111-8111-111111111111'
const B = '22222222-2222-4222-8222-222222222222'
const ORIGIN = 'https://vocaflow.test'
const CONSENT = { version: TRIAL_LINK_CONSENT_VERSION, scope: TRIAL_LINK_SCOPE, accept: true }
const RECORD = { op: 'record', itemId: TRIAL_ITEM_ID, sourceHash: TRIAL_EXCERPT_SHA256, choice: 1 }

const SIGS: Record<string, string> = {
  fit_trial_record: 'p_head_hash => $1::text, p_new_head_hash => $2::text, p_choice => $3::int, p_correct => $4::boolean, p_goal_selected => $5::boolean',
  fit_trial_prepare: 'p_head_hash => $1::text, p_user => $2::uuid, p_pending_hash => $3::text',
  fit_trial_claim: 'p_pending_hash => $1::text, p_user => $2::uuid, p_consent_version => $3::text, p_consent_scope => $4::text',
  fit_trial_decline: 'p_pending_hash => $1::text, p_user => $2::uuid',
  fit_trial_abandon: 'p_head_hash => $1::text',
  fit_trial_result: 'p_user => $1::uuid',
}

let db: PGlite
/** 이번 테스트에서 불린 RPC 이름 — 읽기 전용 · 미생성 판정에 쓴다 */
let rpcCalls: string[] = []
let storeCreated = 0

const pgRpc: TrialRpc = async (fn, args) => {
  rpcCalls.push(fn)
  try {
    await db.exec('set role service_role')
    const r = await db.query<{ r: unknown }>(`select public.${fn}(${SIGS[fn]}) as r`, Object.values(args))
    return { data: r.rows[0]?.r ?? null, error: null }
  } catch (e) {
    return { data: null, error: e }
  } finally {
    await db.exec('reset role')
  }
}

type Reply = { status: number; body: Record<string, unknown>; setCookies: string[] }

class Browser {
  jar = new Map<string, string>()
  env: Record<string, string | undefined> = { FIT_TRIAL_LINK_ENABLED: '1' }
  rpc: TrialRpc = pgRpc
  constructor(public user: string | null = null) {}
  async call(method: string, body?: unknown, extra: Record<string, string> = {}, url = `${ORIGIN}/api/fit/trial`): Promise<Reply> {
    const headers: Record<string, string> = { origin: ORIGIN, 'content-type': 'application/json', ...extra }
    const cookie = [...this.jar].map(([k, v]) => `${k}=${v}`).join('; ')
    if (cookie && !('cookie' in extra)) headers.cookie = cookie
    for (const [k, v] of Object.entries(headers)) if (v === '') delete headers[k]
    const req = new Request(url, { method, headers, body: method === 'POST' ? JSON.stringify(body) : undefined })
    const user = this.user
    const rpc = this.rpc
    const deps: TrialLinkDeps = {
      env: this.env,
      getUserId: async () => user,
      makeStore: () => {
        storeCreated += 1
        return createRpcTrialLinkStore(rpc)
      },
      limiter: new TokenBucketLimiter({ capacity: 1000, refillPerSecond: 100, idleTtlMs: 60_000, maxKeys: 10 }),
      now: () => 0,
    }
    const res = await handleTrialLink(req, deps)
    const setCookies = res.headers.getSetCookie()
    for (const c of setCookies) {
      const [pair] = c.split(';')
      const k = pair.slice(0, pair.indexOf('='))
      if (/Max-Age=0/.test(c)) this.jar.delete(k)
      else this.jar.set(k, pair.slice(pair.indexOf('=') + 1))
    }
    return { status: res.status, body: (await res.json()) as Record<string, unknown>, setCookies }
  }
  record(choice = 1) {
    return this.call('POST', { ...RECORD, choice })
  }
  prepare() {
    return this.call('POST', { op: 'prepare' })
  }
  claim(consent: unknown = CONSENT) {
    return this.call('POST', { op: 'claim', consent })
  }
}

async function q<T>(sql: string, params: unknown[] = []): Promise<T[]> {
  return (await db.query<T>(sql, params)).rows
}
const owned = (u: string) => q<{ n: number }>('select count(*)::int n from public.fit_trial_records where user_id=$1', [u]).then((r) => r[0].n)
const claims = () => q<{ n: number }>('select count(*)::int n from public.fit_trial_claims').then((r) => r[0].n)
/** 체험 표 전체의 행 수 지문 — 「아무것도 쓰지 않았다」 판정 */
async function footprint(): Promise<string> {
  const t = ['fit_trial_chains', 'fit_trial_tokens', 'fit_trial_records', 'fit_trial_pending', 'fit_trial_claims']
  const out: string[] = []
  for (const n of t) out.push(`${n}=${(await q<{ n: number }>(`select count(*)::int n from public.${n}`))[0].n}`)
  return out.join(',')
}

/** 기록 → 로그인 → prepare 까지 마친 브라우저 */
async function prepared(user: string) {
  const br = new Browser()
  expect((await br.record(1)).status).toBe(200)
  br.user = user
  expect((await br.prepare()).status).toBe(200)
  return br
}

beforeAll(async () => {
  db = new PGlite()
  await db.exec('create role anon; create role authenticated; create role service_role;')
  await db.exec(fs.readFileSync(SQL, 'utf8'))
})
afterAll(async () => {
  await db?.close()
})
beforeEach(async () => {
  rpcCalls = []
  storeCreated = 0
  await db.exec(
    'truncate public.fit_trial_claims, public.fit_trial_pending, public.fit_trial_records, public.fit_trial_tokens, public.fit_trial_chains cascade',
  )
})

describe.sequential('적대 픽스처 — 토큰 운반 경로', () => {
  it.each([
    ['본문 token', { token: 'a'.repeat(43) }],
    ['본문 head', { head: 'a'.repeat(43) }],
    ['본문 pending', { pending: 'a'.repeat(43) }],
    ['본문 userId', { userId: A }],
    ['본문 correct', { correct: true }],
  ])('record 에 %s → bad_request · 저장소 미생성 · 쿠키 없음', async (_n, extra) => {
    const br = new Browser()
    const r = await br.call('POST', { ...RECORD, ...extra })
    expect(r.body).toEqual({ ok: false, code: 'bad_request' })
    expect(storeCreated).toBe(0)
    expect(r.setCookies).toEqual([])
  })

  it.each([
    ['claim 본문 pending', { op: 'claim', consent: CONSENT, pending: 'a'.repeat(43) }],
    ['claim 본문 userId', { op: 'claim', consent: CONSENT, userId: B }],
    ['prepare 본문 head', { op: 'prepare', head: 'a'.repeat(43) }],
    ['decline 본문 handle', { op: 'decline', handle: 'a'.repeat(43) }],
  ])('%s → bad_request · 저장소 미생성', async (_n, body) => {
    const br = new Browser(A)
    const r = await br.call('POST', body)
    expect(r.body.code).toBe('bad_request')
    expect(storeCreated).toBe(0)
  })

  it('본문으로 실제 대기 핸들 원문을 보내도 연결되지 않는다(쿠키 없는 다른 계정)', async () => {
    const br = await prepared(A)
    const handle = br.jar.get(TRIAL_PENDING_COOKIE)!
    const thief = new Browser(B)
    const r = await thief.call('POST', { op: 'claim', consent: CONSENT, pending: handle })
    expect(r.body.code).toBe('bad_request')
    expect(await claims()).toBe(0)
  })

  it('URL 쿼리의 토큰은 무시된다 — 쿠키가 없으면 prepare 는 no_chain', async () => {
    const br = new Browser()
    await br.record(1)
    const head = br.jar.get(TRIAL_HEAD_COOKIE)!
    const other = new Browser(A)
    const r = await other.call('POST', { op: 'prepare' }, {}, `${ORIGIN}/api/fit/trial?token=${head}&${TRIAL_HEAD_COOKIE}=${head}`)
    expect(r.body.code).toBe('no_chain')
    expect(await q('select 1 from public.fit_trial_pending')).toHaveLength(0)
  })

  it('형식 밖 쿠키 값(짧음 · 기호)은 없는 것으로 — 저장소에 원문 비교가 가지 않는다', async () => {
    const br = new Browser(A)
    br.jar.set(TRIAL_HEAD_COOKIE, "x' or 1=1 --")
    expect((await br.prepare()).body.code).toBe('no_chain')
    expect(storeCreated).toBe(0)
  })
})

describe.sequential('적대 픽스처 — 중복 쿠키 주입', () => {
  it.each([
    ['머리 쿠키 두 개', (h: string) => `${TRIAL_HEAD_COOKIE}=${h}; ${TRIAL_HEAD_COOKIE}=${'b'.repeat(43)}`],
    ['같은 값 두 번', (h: string) => `${TRIAL_HEAD_COOKIE}=${h}; ${TRIAL_HEAD_COOKIE}=${h}`],
    ['대기 쿠키 두 개', (h: string) => `${TRIAL_HEAD_COOKIE}=${h}; ${TRIAL_PENDING_COOKIE}=${'c'.repeat(43)}; ${TRIAL_PENDING_COOKIE}=${'d'.repeat(43)}`],
  ])('%s → duplicate_cookie · 모든 연산에서 저장소 미생성 · 행 변화 없음', async (_n, mk) => {
    const seed = new Browser()
    await seed.record(1)
    const h = seed.jar.get(TRIAL_HEAD_COOKIE)!
    const before = await footprint()
    storeCreated = 0
    for (const body of [RECORD, { op: 'prepare' }, { op: 'claim', consent: CONSENT }, { op: 'decline' }, { op: 'abandon' }]) {
      const br = new Browser(A)
      const r = await br.call('POST', body, { cookie: mk(h) })
      expect(r.body).toEqual({ ok: false, code: 'duplicate_cookie' })
      expect(r.setCookies).toEqual([])
    }
    const get = await new Browser(A).call('GET', undefined, { cookie: mk(h) })
    expect(get.body.code).toBe('duplicate_cookie')
    expect(storeCreated).toBe(0)
    expect(await footprint()).toBe(before)
  })
})

describe.sequential('적대 픽스처 — 출처', () => {
  it.each([
    ['Origin 없음(POST)', { origin: '' }],
    ['다른 호스트', { origin: 'https://evil.test' }],
    ['하위 도메인', { origin: 'https://sub.vocaflow.test' }],
    ['스킴 다름', { origin: 'http://vocaflow.test' }],
    ['포트 다름', { origin: 'https://vocaflow.test:8443' }],
    ['null 출처', { origin: 'null' }],
    ['접두 일치 위장', { origin: 'https://vocaflow.test.evil.test' }],
    ['같은 출처 + cross-site', { origin: ORIGIN, 'sec-fetch-site': 'cross-site' }],
  ])('%s → bad_origin · 저장소 미생성', async (_n, h) => {
    for (const body of [RECORD, { op: 'prepare' }, { op: 'claim', consent: CONSENT }]) {
      const r = await new Browser(A).call('POST', body, h)
      expect(r.body).toEqual({ ok: false, code: 'bad_origin' })
    }
    expect(storeCreated).toBe(0)
  })

  it('GET 이라도 cross-site · 다른 출처면 거부', async () => {
    expect((await new Browser(A).call('GET', undefined, { origin: '', 'sec-fetch-site': 'cross-site' })).body.code).toBe('bad_origin')
    expect((await new Browser(A).call('GET', undefined, { origin: 'https://evil.test' })).body.code).toBe('bad_origin')
    expect(storeCreated).toBe(0)
  })

  it.each(['PUT', 'DELETE', 'PATCH'])('%s 메서드 → bad_request · 저장소 미생성', async (m) => {
    const r = await new Browser(A).call(m, undefined)
    expect(r.body.code).toBe('bad_request')
    expect(storeCreated).toBe(0)
  })
})

describe.sequential('S01 — GET 은 읽기 전용', () => {
  it('머리 · 대기 쿠키를 들고 GET 해도 결과 RPC 만 · 쿠키 변경 없음 · 행 변화 없음', async () => {
    const br = await prepared(A)
    const jarBefore = new Map(br.jar)
    const before = await footprint()
    rpcCalls = []
    const r = await br.call('GET', undefined, { origin: '' })
    expect(r.status).toBe(200)
    expect(r.body).toEqual({ ok: true, records: [] })
    expect(rpcCalls).toEqual(['fit_trial_result'])
    expect(r.setCookies).toEqual([])
    expect(br.jar).toEqual(jarBefore)
    expect(await footprint()).toBe(before)
    // 대기 핸들은 여전히 청구 가능 — GET 이 회전 · 소비하지 않았다
    expect((await br.claim()).body).toMatchObject({ ok: true, status: 'linked', replayed: false })
  })

  it('비로그인 GET → unauthenticated · 저장소 미생성', async () => {
    const br = new Browser()
    await br.record(1)
    storeCreated = 0
    const r = await br.call('GET', undefined)
    expect(r.body.code).toBe('unauthenticated')
    expect(storeCreated).toBe(0)
    expect(r.setCookies).toEqual([])
  })
})

describe.sequential('적대 픽스처 — 회전 · 분기 동결', () => {
  it('회전 전 머리 재사용(record) → chain_frozen · 머리 쿠키 삭제 · 이후 어느 머리로도 prepare 불가', async () => {
    const br = new Browser()
    await br.record(1)
    const old = br.jar.get(TRIAL_HEAD_COOKIE)!
    await br.record(2)
    const cur = br.jar.get(TRIAL_HEAD_COOKIE)!
    expect(cur).not.toBe(old)
    const fork = new Browser()
    fork.jar.set(TRIAL_HEAD_COOKIE, old)
    const f = await fork.record(3)
    expect(f.body.code).toBe('chain_frozen')
    expect(f.setCookies.some((c) => c.startsWith(`${TRIAL_HEAD_COOKIE}=;`) && /Max-Age=0/.test(c))).toBe(true)
    br.user = A
    expect((await br.prepare()).body.code).toBe('chain_frozen')
    expect(await claims()).toBe(0)
    expect(await owned(A)).toBe(0)
  })

  it('동결 뒤 정상 머리로 record 해도 체인이 살아나지 않는다', async () => {
    const br = new Browser()
    await br.record(1)
    const old = br.jar.get(TRIAL_HEAD_COOKIE)!
    await br.record(2)
    const fork = new Browser()
    fork.jar.set(TRIAL_HEAD_COOKIE, old)
    await fork.record(1)
    const again = await br.record(1)
    expect(again.body.code).toBe('chain_frozen')
  })

  it('prepare 뒤 지워진 머리를 다른 계정이 재사용 → 동결 · 원 사용자 claim 도 이관 0', async () => {
    const br = new Browser()
    await br.record(1)
    const head = br.jar.get(TRIAL_HEAD_COOKIE)!
    br.user = A
    await br.prepare()
    const other = new Browser(B)
    other.jar.set(TRIAL_HEAD_COOKIE, head)
    expect((await other.prepare()).body.code).toBe('chain_frozen')
    expect((await br.claim()).body.code).toBe('chain_frozen')
    expect(await owned(A)).toBe(0)
    expect(await owned(B)).toBe(0)
  })
})

describe.sequential('적대 픽스처 — 인증 prepare 는 연결하지 않는다', () => {
  it('prepare 만으로는 소유 행 · 청구 원장이 0 이고 결과 조회도 비어 있다', async () => {
    const br = await prepared(A)
    expect(await owned(A)).toBe(0)
    expect(await claims()).toBe(0)
    expect((await br.call('GET', undefined)).body).toEqual({ ok: true, records: [] })
    expect(br.jar.has(TRIAL_HEAD_COOKIE)).toBe(false)
    expect(br.jar.has(TRIAL_PENDING_COOKIE)).toBe(true)
  })
})

describe.sequential('적대 픽스처 — 동의 누락 · 거부 · 만료 → 연결 0', () => {
  it.each([
    ['consent 없음', undefined],
    ['accept false', { ...CONSENT, accept: false }],
    ['accept "true" 문자열', { ...CONSENT, accept: 'true' }],
    ['버전 다름', { ...CONSENT, version: 'fit-trial-link-consent/v0' }],
    ['범위 다름', { ...CONSENT, scope: 'all-history' }],
    ['추가 키', { ...CONSENT, userId: A }],
    ['배열', [CONSENT]],
  ])('%s → consent_required · 저장소 미생성 · 핸들 유지', async (_n, consent) => {
    const br = await prepared(A)
    storeCreated = 0
    const r = await br.call('POST', consent === undefined ? { op: 'claim' } : { op: 'claim', consent })
    expect(r.body.code).toBe('consent_required')
    expect(storeCreated).toBe(0)
    expect(await claims()).toBe(0)
    expect(await owned(A)).toBe(0)
    expect(br.jar.has(TRIAL_PENDING_COOKIE)).toBe(true)
  })

  it('거부 뒤 같은 핸들 claim → 연결 0', async () => {
    const br = await prepared(A)
    const handle = br.jar.get(TRIAL_PENDING_COOKIE)!
    expect((await br.call('POST', { op: 'decline' })).body).toEqual({ ok: true, status: 'declined' })
    br.jar.set(TRIAL_PENDING_COOKIE, handle)
    const c = await br.claim()
    expect(c.body.ok).toBe(false)
    expect(await claims()).toBe(0)
    expect(await owned(A)).toBe(0)
  })

  it('대기 핸들 만료 → expired · 대기 쿠키 삭제 · 연결 0', async () => {
    const br = await prepared(A)
    await db.exec(`update public.fit_trial_pending set expires_at = now() - interval '1 minute'`)
    const c = await br.claim()
    expect(c.body.code).toBe('expired')
    expect(c.setCookies.some((s) => s.startsWith(`${TRIAL_PENDING_COOKIE}=;`))).toBe(true)
    expect(await claims()).toBe(0)
    expect(await owned(A)).toBe(0)
  })
})

describe.sequential('적대 픽스처 — 다른 계정의 대기 · 소비된 핸들', () => {
  it('B 가 A 의 대기 핸들로 claim · decline → pending_other_account · A 는 여전히 연결 가능', async () => {
    const br = await prepared(A)
    const handle = br.jar.get(TRIAL_PENDING_COOKIE)!
    const thief = new Browser(B)
    thief.jar.set(TRIAL_PENDING_COOKIE, handle)
    expect((await thief.claim()).body.code).toBe('pending_other_account')
    expect((await thief.call('POST', { op: 'decline' })).body.code).toBe('pending_other_account')
    expect(await owned(B)).toBe(0)
    expect((await br.claim()).body).toMatchObject({ ok: true, replayed: false })
    expect(await owned(A)).toBe(1)
  })

  it('A 가 소비한 핸들을 B 가 제시 → already_linked_other · B 결과 조회는 비어 있다', async () => {
    const br = await prepared(A)
    const handle = br.jar.get(TRIAL_PENDING_COOKIE)!
    await br.claim()
    const thief = new Browser(B)
    thief.jar.set(TRIAL_PENDING_COOKIE, handle)
    const r = await thief.claim()
    expect(r.body.code).toBe('already_linked_other')
    expect(r.body).not.toHaveProperty('linkId')
    expect((await thief.call('GET', undefined)).body).toEqual({ ok: true, records: [] })
    expect(await claims()).toBe(1)
  })
})

describe.sequential('적대 픽스처 — 이미 소유된 행 · 소유자 전용 조회', () => {
  it('다른 계정이 소유한 기록은 claim 뒤에도 그대로 · A 의 결과에 나타나지 않는다', async () => {
    const br = new Browser()
    await br.record(1)
    await db.exec(`update public.fit_trial_records set user_id = '${B}'`)
    const snap = await q('select id, user_id, choice, correct, response_count from public.fit_trial_records order by id')
    br.user = A
    await br.prepare()
    expect((await br.claim()).body).toMatchObject({ ok: true, recordId: null })
    expect(await q('select id, user_id, choice, correct, response_count from public.fit_trial_records order by id')).toEqual(snap)
    expect((await br.call('GET', undefined)).body).toEqual({ ok: true, records: [] })
  })

  it('A 의 연결 기록은 A 의 GET 에만 · B 의 GET 은 비어 있다', async () => {
    const br = await prepared(A)
    await br.claim()
    const a = await br.call('GET', undefined)
    expect((a.body.records as unknown[]).length).toBe(1)
    expect((a.body.records as Record<string, unknown>[])[0]).toMatchObject({ assistance: 'guided', itemId: TRIAL_ITEM_ID })
    expect((await new Browser(B).call('GET', undefined)).body).toEqual({ ok: true, records: [] })
  })
})

describe.sequential('적대 픽스처 — 저장소 불가 · 관문 꺼짐', () => {
  it.each([
    ['RPC 오류', async () => ({ data: null, error: { message: 'down' } })],
    ['ok 없는 모양', async () => ({ data: { linked: true }, error: null })],
    ['code 없는 거부', async () => ({ data: { ok: false }, error: null })],
    ['네트워크 throw', async () => {
      throw new Error('net')
    }],
  ] as [string, TrialRpc][])('%s → 모든 연산 503 · 성공 쿠키 없음', async (_n, rpc) => {
    for (const [user, body] of [
      [null, RECORD],
      [A, { op: 'prepare' }],
      [A, { op: 'claim', consent: CONSENT }],
      [A, { op: 'decline' }],
      [null, { op: 'abandon' }],
    ] as [string | null, unknown][]) {
      const br = new Browser(user)
      br.rpc = rpc
      br.jar.set(TRIAL_HEAD_COOKIE, 'a'.repeat(43))
      br.jar.set(TRIAL_PENDING_COOKIE, 'b'.repeat(43))
      const r = await br.call('POST', body)
      expect(r.status).toBe(503)
      expect(r.body).toEqual({ ok: false, code: 'store_unavailable' })
      expect(r.setCookies.filter((c) => !/Max-Age=0/.test(c))).toEqual([])
    }
    const g = new Browser(A)
    g.rpc = rpc
    expect((await g.call('GET', undefined)).status).toBe(503)
  })

  it('저장소 팩토리가 던지면(서비스 env 없음) 503', async () => {
    const br = new Browser(A)
    br.rpc = async () => {
      throw new TrialStoreUnavailable('config')
    }
    expect((await br.record(1)).body.code).toBe('store_unavailable')
  })

  it.each([undefined, '', '0', 'true', 'TRUE', ' 1', '1 '])('관문 %j → 모든 연산 · GET 이 특권 클라이언트 전에 404', async (v) => {
    const seed = await prepared(A)
    const before = await footprint()
    storeCreated = 0
    rpcCalls = []
    for (const [method, body] of [
      ['POST', RECORD],
      ['POST', { op: 'prepare' }],
      ['POST', { op: 'claim', consent: CONSENT }],
      ['POST', { op: 'decline' }],
      ['POST', { op: 'abandon' }],
      ['GET', undefined],
      ['PUT', undefined],
    ] as [string, unknown][]) {
      const br = new Browser(A)
      br.env = { FIT_TRIAL_LINK_ENABLED: v }
      br.jar = new Map(seed.jar)
      const r = await br.call(method, body, { origin: 'https://evil.test' })
      expect(r.status).toBe(404)
      expect(r.body).toEqual({ ok: false, code: 'gate_disabled' })
      expect(r.setCookies).toEqual([])
    }
    expect(storeCreated).toBe(0)
    expect(rpcCalls).toEqual([])
    expect(await footprint()).toBe(before)
  })
})
