// apps/web/src/lib/textfit/__tests__/trial-link-retry.pglite.test.ts
//
// T-0359 재시도 픽스처(C) — S01: 「같은 계정의 응답 유실 재시도 = 저장된 원래 결과」와 「옛 익명 머리 재사용 = 체인 동결」을 분리해 센다.
//   실제 handleTrialLink + 제안 SQL(격리 PGlite). 합성 주체만. ⚠️ 단일 프로세스 — 동시 경합은 증명하지 않는다.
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
import { createRpcTrialLinkStore, type TrialRpc } from '../trial-link-store'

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


describe.sequential('S01 — 같은 계정 응답 유실 재시도', () => {
  it('claim 응답 유실 → 같은 계정 재시도 3회 모두 원래 결과(replayed) · 원장 1행 · 소유 1행', async () => {
    const br = await prepared(A)
    const handle = br.jar.get(TRIAL_PENDING_COOKIE)!
    const first = await br.claim()
    expect(first.body).toMatchObject({ ok: true, status: 'linked', replayed: false })
    const snap = await q('select * from public.fit_trial_records order by id')
    for (let i = 0; i < 3; i += 1) {
      br.jar.set(TRIAL_PENDING_COOKIE, handle)
      const again = await br.claim()
      expect(again.status).toBe(200)
      expect(again.body).toEqual({ ...first.body, replayed: true })
    }
    expect(await claims()).toBe(1)
    expect(await owned(A)).toBe(1)
    expect(await q('select * from public.fit_trial_records order by id')).toEqual(snap)
  })

  it('재시도는 체인을 동결하지 않는다 — 재시도 뒤에도 결과 조회가 원래 연결 1건', async () => {
    const br = await prepared(A)
    const handle = br.jar.get(TRIAL_PENDING_COOKIE)!
    const first = await br.claim()
    br.jar.set(TRIAL_PENDING_COOKIE, handle)
    await br.claim()
    expect(await q<{ status: string }>('select status from public.fit_trial_chains')).toEqual([{ status: 'claimed' }])
    const g = await br.call('GET', undefined)
    expect(g.body.records).toHaveLength(1)
    expect((g.body.records as Record<string, unknown>[])[0]).toMatchObject({ linkId: first.body.linkId, recordId: first.body.recordId })
  })

  it('재시도 중 다른 계정 제시는 매번 already_linked_other — 원래 결과 · 소유 불변', async () => {
    const br = await prepared(A)
    const handle = br.jar.get(TRIAL_PENDING_COOKIE)!
    const first = await br.claim()
    for (let i = 0; i < 2; i += 1) {
      const thief = new Browser(B)
      thief.jar.set(TRIAL_PENDING_COOKIE, handle)
      expect((await thief.claim()).body).toEqual({ ok: false, code: 'already_linked_other' })
      br.jar.set(TRIAL_PENDING_COOKIE, handle)
      expect((await br.claim()).body).toMatchObject({ replayed: true, linkId: first.body.linkId })
    }
    expect(await owned(B)).toBe(0)
    expect(await owned(A)).toBe(1)
  })

  it('재시도에서도 동의는 다시 검사된다 — 동의 없는 재시도는 consent_required(원래 결과 노출 없음)', async () => {
    const br = await prepared(A)
    const handle = br.jar.get(TRIAL_PENDING_COOKIE)!
    await br.claim()
    br.jar.set(TRIAL_PENDING_COOKIE, handle)
    const r = await br.claim({ ...CONSENT, accept: false })
    expect(r.body).toEqual({ ok: false, code: 'consent_required' })
  })

  it('비로그인 재시도는 unauthenticated — 원래 결과를 주지 않는다', async () => {
    const br = await prepared(A)
    const handle = br.jar.get(TRIAL_PENDING_COOKIE)!
    await br.claim()
    br.user = null
    br.jar.set(TRIAL_PENDING_COOKIE, handle)
    const before = await footprint()
    storeCreated = 0
    expect((await br.claim()).body).toEqual({ ok: false, code: 'unauthenticated' })
    expect(storeCreated).toBe(0)
    expect(await footprint()).toBe(before)
  })
})

describe.sequential('S01 — 옛 익명 머리 재사용은 동결(재시도와 구분)', () => {
  it('연결이 끝난 뒤 옛 익명 머리로 record → chain_frozen · 이미 연결된 결과는 그대로', async () => {
    const br = new Browser()
    await br.record(1)
    const oldHead = br.jar.get(TRIAL_HEAD_COOKIE)!
    br.user = A
    await br.prepare()
    const first = await br.claim()
    const replay = new Browser()
    replay.jar.set(TRIAL_HEAD_COOKIE, oldHead)
    const r = await replay.record(2)
    // 연결 뒤 옛 머리: 동결 또는 닫힘 — 어느 쪽이든 새 기록 · 이관 없음
    expect(['chain_frozen', 'chain_closed']).toContain(r.body.code)
    expect(replay.jar.has(TRIAL_HEAD_COOKIE)).toBe(false)
    const g = await br.call('GET', undefined)
    expect(g.body.records).toHaveLength(1)
    expect((g.body.records as Record<string, unknown>[])[0]).toMatchObject({ linkId: first.body.linkId, choice: 1 })
  })

  it('같은 계정이라도 회전 전 머리를 다시 내면(record 응답 유실 흉내) 동결 — 재시도 관용은 소비된 핸들에만', async () => {
    const br = new Browser()
    await br.record(1)
    const old = br.jar.get(TRIAL_HEAD_COOKIE)!
    await br.record(2) // 회전 완료
    br.jar.set(TRIAL_HEAD_COOKIE, old)
    const r = await br.record(2)
    expect(r.body.code).toBe('chain_frozen')
    br.user = A
    expect((await br.prepare()).body.ok).toBe(false)
    expect(await owned(A)).toBe(0)
  })

  it('record 응답이 유실돼도 서버는 새 머리를 주지 않은 상태와 구분 — 옛 머리로 다음 record 는 동결', async () => {
    const br = new Browser()
    await br.record(1)
    const head = br.jar.get(TRIAL_HEAD_COOKIE)!
    const lost = await br.record(2) // 응답 유실: 쿠키 반영 안 됨
    expect(lost.status).toBe(200)
    br.jar.set(TRIAL_HEAD_COOKIE, head)
    expect((await br.record(3)).body.code).toBe('chain_frozen')
  })
})
