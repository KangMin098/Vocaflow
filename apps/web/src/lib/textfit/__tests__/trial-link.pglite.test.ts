// apps/web/src/lib/textfit/__tests__/trial-link.pglite.test.ts
//
// T-0359 체험 → 계정 연결: 제안 SQL(proposed.apply.sql)을 격리 PGlite 에 적용하고, 실제 서버 처리(handleTrialLink)를
//   그 함수들 위에서 돌린다. 합성 주체만 쓴다. ⚠️ 단일 프로세스 PGlite — 다중 연결 잠금 · 동시성은 증명하지 않는다.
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
import { handleTrialLink, hashTrialSecret, type TrialLinkDeps } from '../trial-link-server'
import { createRpcTrialLinkStore, type TrialRpc } from '../trial-link-store'

const SQL = path.resolve(process.cwd(), '../../output/claude-team/r0-trial-account-bridge/proposed.apply.sql')
const A = '11111111-1111-4111-8111-111111111111'
const B = '22222222-2222-4222-8222-222222222222'
const ORIGIN = 'https://vocaflow.test'

let db: PGlite

const SIGS: Record<string, string> = {
  fit_trial_record: 'p_head_hash => $1::text, p_new_head_hash => $2::text, p_choice => $3::int, p_correct => $4::boolean, p_goal_selected => $5::boolean',
  fit_trial_prepare: 'p_head_hash => $1::text, p_user => $2::uuid, p_pending_hash => $3::text',
  fit_trial_pending_summary: 'p_pending_hash => $1::text, p_user => $2::uuid',
  fit_trial_claim: 'p_pending_hash => $1::text, p_user => $2::uuid, p_consent_version => $3::text, p_consent_scope => $4::text',
  fit_trial_decline: 'p_pending_hash => $1::text, p_user => $2::uuid',
  fit_trial_abandon: 'p_head_hash => $1::text',
  fit_trial_withdraw: 'p_link => $1::uuid, p_user => $2::uuid',
  fit_trial_result: 'p_user => $1::uuid',
}

/** service_role 로 RPC 를 부르는 PGlite 어댑터 */
const pgRpc: TrialRpc = async (fn, args) => {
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

let storeCreated = 0
/** 브라우저 하나 — __Host- 쿠키 항아리 */
class Browser {
  jar = new Map<string, string>()
  constructor(public user: string | null = null) {}
  async call(method: 'GET' | 'POST', body?: unknown, extra: Record<string, string> = {}) {
    const headers: Record<string, string> = { origin: ORIGIN, 'content-type': 'application/json', ...extra }
    const cookie = [...this.jar].map(([k, v]) => `${k}=${v}`).join('; ')
    if (cookie && !headers.cookie) headers.cookie = cookie
    const req = new Request(`${ORIGIN}/api/fit/trial`, {
      method,
      headers,
      body: method === 'POST' ? JSON.stringify(body) : undefined,
    })
    const user = this.user
    const deps: TrialLinkDeps = {
      env: { FIT_TRIAL_LINK_ENABLED: '1' },
      getUserId: async () => user,
      makeStore: () => {
        storeCreated += 1
        return createRpcTrialLinkStore(pgRpc)
      },
      limiter: new TokenBucketLimiter({ capacity: 1000, refillPerSecond: 100, idleTtlMs: 60_000, maxKeys: 10 }),
      now: () => 0,
    }
    const res = await handleTrialLink(req, deps)
    const setCookies = res.headers.getSetCookie()
    for (const c of setCookies) {
      const [pair] = c.split(';')
      const [k, v] = [pair.slice(0, pair.indexOf('=')), pair.slice(pair.indexOf('=') + 1)]
      if (/Max-Age=0/.test(c)) this.jar.delete(k)
      else this.jar.set(k, v)
    }
    return { status: res.status, body: (await res.json()) as Record<string, unknown>, setCookies }
  }
  record(choice = 1) {
    return this.call('POST', { op: 'record', itemId: TRIAL_ITEM_ID, sourceHash: TRIAL_EXCERPT_SHA256, choice })
  }
  prepare() {
    return this.call('POST', { op: 'prepare' })
  }
  claim(consent: unknown = { version: TRIAL_LINK_CONSENT_VERSION, scope: TRIAL_LINK_SCOPE, accept: true }) {
    return this.call('POST', { op: 'claim', consent })
  }
}

async function q<T>(sql: string, params: unknown[] = []): Promise<T[]> {
  return (await db.query<T>(sql, params)).rows
}
const owned = (u: string) => q<{ n: number }>('select count(*)::int n from public.fit_trial_records where user_id=$1', [u]).then((r) => r[0].n)

beforeAll(async () => {
  db = new PGlite()
  await db.exec('create role anon; create role authenticated; create role service_role;')
  await db.exec(fs.readFileSync(SQL, 'utf8'))
})
afterAll(async () => {
  await db?.close()
})
beforeEach(async () => {
  await db.exec(
    'truncate public.fit_trial_claims, public.fit_trial_pending, public.fit_trial_records, public.fit_trial_tokens, public.fit_trial_chains cascade',
  )
})

describe.sequential('proposed.apply.sql 권한 (격리 PGlite)', () => {
  it('표 직접 접근은 anon · authenticated · service_role 모두 불가, RPC 는 service_role 만', async () => {
    for (const role of ['anon', 'authenticated', 'service_role']) {
      for (const t of ['chains', 'tokens', 'records', 'pending', 'claims']) {
        for (const p of ['select', 'insert', 'update', 'delete']) {
          const [r] = await q<{ a: boolean }>(`select has_table_privilege($1, 'public.fit_trial_${t}', $2) a`, [role, p])
          expect(r.a, `${role} ${p} ${t}`).toBe(false)
        }
      }
    }
    for (const [fn, sig] of [
      ['fit_trial_record', 'text,text,integer,boolean,boolean'],
      ['fit_trial_claim', 'text,uuid,text,text'],
      ['fit_trial_result', 'uuid'],
    ]) {
      for (const role of ['anon', 'authenticated', 'public']) {
        const [r] = await q<{ a: boolean }>(`select has_function_privilege($1, 'public.${fn}(${sig})', 'execute') a`, [role === 'public' ? 'anon' : role])
        expect(r.a).toBe(false)
      }
      const [s] = await q<{ a: boolean }>(`select has_function_privilege('service_role', 'public.${fn}(${sig})', 'execute') a`)
      expect(s.a).toBe(true)
    }
    const [f] = await q<{ a: boolean }>(`select has_function_privilege('service_role', 'public.fit_trial_freeze(uuid,text)', 'execute') a`)
    expect(f.a).toBe(false)
    const rls = await q<{ relrowsecurity: boolean }>(`select relrowsecurity from pg_class where relname like 'fit_trial_%' and relkind='r'`)
    expect(rls).toHaveLength(5)
    expect(rls.every((r) => r.relrowsecurity)).toBe(true)
  })

  it('anon 역할로 함수를 직접 부르면 거부된다', async () => {
    await db.exec('set role anon')
    await expect(db.query(`select public.fit_trial_result('${A}'::uuid)`)).rejects.toThrow()
    await db.exec('reset role')
  })

  it('DB 에는 해시만 — 쿠키 원문은 어떤 컬럼에도 없다', async () => {
    const br = new Browser()
    await br.record(2)
    const raw = br.jar.get(TRIAL_HEAD_COOKIE)!
    expect(raw).toMatch(/^[A-Za-z0-9_-]{43}$/)
    const dump = JSON.stringify(await q('select * from public.fit_trial_chains')) + JSON.stringify(await q('select * from public.fit_trial_tokens'))
    expect(dump).not.toContain(raw)
    expect(dump).toContain(hashTrialSecret(raw))
  })
})

describe.sequential('기록 · 회전 체인', () => {
  it('서버가 정오를 계산하고 매 기록마다 머리를 회전, 고정 기록은 체인당 하나', async () => {
    const br = new Browser()
    const r1 = await br.record(3)
    expect(r1.status).toBe(200)
    expect(r1.body).toMatchObject({ ok: true, correct: false, responseCount: 1, assistance: 'guided', version: 1, answerKey: { answer: 1 } })
    const t1 = br.jar.get(TRIAL_HEAD_COOKIE)
    expect(r1.setCookies[0]).toMatch(/^__Host-vf-fit-trial=[^;]+; Path=\/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000$/)
    expect(r1.setCookies[0]).not.toMatch(/Domain/i)
    const r2 = await br.record(1)
    expect(r2.body).toMatchObject({ ok: true, correct: true, responseCount: 2, recordId: r1.body.recordId })
    expect(br.jar.get(TRIAL_HEAD_COOKIE)).not.toBe(t1)
    expect(await q('select id from public.fit_trial_records')).toHaveLength(1)
  })

  it('본문의 정오 · userId · 토큰 · 다른 문항 · 다른 원문 해시는 거부(bad_request)', async () => {
    const br = new Browser()
    const base = { op: 'record', itemId: TRIAL_ITEM_ID, sourceHash: TRIAL_EXCERPT_SHA256, choice: 1 }
    for (const bad of [
      { ...base, correct: true },
      { ...base, userId: A },
      { ...base, token: 'x' },
      { ...base, itemId: 'other' },
      { ...base, sourceHash: '0'.repeat(64) },
      { ...base, choice: 6 },
      { ...base, choice: '1' },
      { ...base, text: 'pasted passage' },
    ]) {
      const r = await br.call('POST', bad)
      expect(r.status).toBe(400)
      expect(r.body.code).toBe('bad_request')
    }
    expect(await q('select id from public.fit_trial_chains')).toHaveLength(0)
  })

  it('(b) 같은 이름 쿠키 두 개 → 거부 · 저장소 미생성', async () => {
    const br = new Browser()
    await br.record(1)
    const before = storeCreated
    const v = br.jar.get(TRIAL_HEAD_COOKIE)!
    const r = await br.call('POST', { op: 'prepare' }, { cookie: `${TRIAL_HEAD_COOKIE}=${v}; ${TRIAL_HEAD_COOKIE}=${v}` })
    expect(r.body.code).toBe('duplicate_cookie')
    expect(storeCreated).toBe(before)
  })

  it('(c) __Host- 아닌 동명 쿠키는 무시되어 새 체인이 된다', async () => {
    const br = new Browser()
    await br.record(1)
    const v = br.jar.get(TRIAL_HEAD_COOKIE)!
    const r = await br.call('POST', { op: 'record', itemId: TRIAL_ITEM_ID, sourceHash: TRIAL_EXCERPT_SHA256, choice: 1 }, { cookie: `vf-fit-trial=${v}` })
    expect(r.body.responseCount).toBe(1)
    expect(await q('select id from public.fit_trial_chains')).toHaveLength(2)
  })

  it('(g) 회전 전 토큰 재사용(분기) → 체인 동결 · 이후 prepare · claim 불가', async () => {
    const victim = new Browser()
    await victim.record(1)
    const old = victim.jar.get(TRIAL_HEAD_COOKIE)!
    await victim.record(2)
    const attacker = new Browser(B)
    attacker.jar.set(TRIAL_HEAD_COOKIE, old)
    const r = await attacker.record(1)
    expect(r.body.code).toBe('chain_frozen')
    expect(attacker.jar.has(TRIAL_HEAD_COOKIE)).toBe(false)
    victim.user = A
    const p = await victim.prepare()
    expect(p.body.code).toBe('chain_frozen')
    expect(await owned(A)).toBe(0)
    expect(await owned(B)).toBe(0)
  })

  it('(f) 공격자가 심은 T 로 피해자가 기록 → 공격자가 T 로 로그인·prepare → 동결 · 이관 0', async () => {
    const attacker = new Browser()
    await attacker.record(5)
    const T = attacker.jar.get(TRIAL_HEAD_COOKIE)!
    const victim = new Browser()
    victim.jar.set(TRIAL_HEAD_COOKIE, T)
    await victim.record(1) // T → T'
    attacker.user = B
    const p = await attacker.prepare()
    expect(p.body.code).toBe('chain_frozen')
    expect(await owned(B)).toBe(0)
  })
})

describe.sequential('prepare · 동의 · 청구', () => {
  it('(e) 인증 prepare 는 이관하지 않고 머리를 무효화, user 결속 대기 핸들과 정확한 요약을 준다', async () => {
    const br = new Browser()
    await br.record(3)
    await br.record(1)
    const oldHead = br.jar.get(TRIAL_HEAD_COOKIE)!
    br.user = A
    const p = await br.prepare()
    expect(p.status).toBe(200)
    expect(p.body.summary).toMatchObject({
      module: 'fit-reading-trial', itemId: TRIAL_ITEM_ID, recordCount: 1, responseCount: 2, latestCorrect: true,
      assistance: 'guided', consentVersion: TRIAL_LINK_CONSENT_VERSION, scope: TRIAL_LINK_SCOPE,
    })
    expect(br.jar.has(TRIAL_HEAD_COOKIE)).toBe(false)
    expect(br.jar.has(TRIAL_PENDING_COOKIE)).toBe(true)
    expect(p.setCookies.find((c) => c.startsWith(TRIAL_PENDING_COOKIE))).toMatch(/Max-Age=900$/)
    expect(await owned(A)).toBe(0)
    // 로그인 전 머리는 더 이상 기록에 쓸 수 없다
    const stale = new Browser()
    stale.jar.set(TRIAL_HEAD_COOKIE, oldHead)
    expect((await stale.record(1)).body.code).toBe('chain_frozen')
  })

  it('비로그인 prepare · claim 은 unauthenticated', async () => {
    const br = new Browser()
    await br.record(1)
    expect((await br.prepare()).body.code).toBe('unauthenticated')
    expect((await br.claim()).body.code).toBe('unauthenticated')
  })

  it('(a) 동의 누락 · 거짓 accept · 버전 불일치 → 이관 0', async () => {
    const br = new Browser(A)
    br.user = null
    await br.record(1)
    br.user = A
    await br.prepare()
    expect((await br.call('POST', { op: 'claim' })).body.code).toBe('consent_required')
    for (const c of [null, {}, { version: TRIAL_LINK_CONSENT_VERSION, scope: TRIAL_LINK_SCOPE, accept: false }, { version: 'v0', scope: TRIAL_LINK_SCOPE, accept: true }]) {
      const r = await br.claim(c)
      expect(r.body.code).toBe('consent_required')
    }
    expect(await owned(A)).toBe(0)
  })

  it('거부 → 비연결 · 다시 청구 불가', async () => {
    const br = new Browser()
    await br.record(1)
    br.user = A
    await br.prepare()
    const handle = br.jar.get(TRIAL_PENDING_COOKIE)!
    const d = await br.call('POST', { op: 'decline' })
    expect(d.body).toEqual({ ok: true, status: 'declined' })
    br.jar.set(TRIAL_PENDING_COOKIE, handle)
    expect((await br.claim()).body.code).toBe('pending_missing')
    expect(await owned(A)).toBe(0)
  })

  it('대기 핸들 만료 → 비연결 · 체인 만료 → 기록 · prepare 불가', async () => {
    const br = new Browser()
    await br.record(1)
    br.user = A
    await br.prepare()
    await db.exec(`update public.fit_trial_pending set expires_at = now() - interval '1 second'`)
    expect((await br.claim()).body.code).toBe('expired')
    expect(await owned(A)).toBe(0)

    const b2 = new Browser()
    await b2.record(1)
    await db.exec(`update public.fit_trial_chains set expires_at = now() - interval '1 second' where status='active'`)
    expect((await b2.record(2)).body.code).toBe('expired')
  })

  it('(h) 다른 계정이 대기 핸들을 제시 → 거부 · 원 사용자는 계속 청구 가능', async () => {
    const br = new Browser()
    await br.record(1)
    br.user = A
    await br.prepare()
    const other = new Browser(B)
    other.jar.set(TRIAL_PENDING_COOKIE, br.jar.get(TRIAL_PENDING_COOKIE)!)
    expect((await other.claim()).body.code).toBe('pending_other_account')
    expect((await other.call('POST', { op: 'decline' })).body.code).toBe('pending_other_account')
    const c = await br.claim()
    expect(c.body).toMatchObject({ ok: true, status: 'linked', replayed: false })
    expect(await owned(A)).toBe(1)
    expect(await owned(B)).toBe(0)
  })

  it('동의 기록(버전 · 범위 · user)이 청구와 같은 원장 행에 남는다', async () => {
    const br = new Browser()
    await br.record(1)
    br.user = A
    await br.prepare()
    await br.claim()
    const [c] = await q<Record<string, unknown>>('select user_id, consent_version, consent_scope, linked_count from public.fit_trial_claims')
    expect(c).toEqual({ user_id: A, consent_version: TRIAL_LINK_CONSENT_VERSION, consent_scope: TRIAL_LINK_SCOPE, linked_count: 1 })
  })

  it('응답 유실: 같은 계정 재시도는 원래 결과(replayed) · 재이관 없음, 다른 계정은 already_linked_other', async () => {
    const br = new Browser()
    await br.record(1)
    br.user = A
    await br.prepare()
    const handle = br.jar.get(TRIAL_PENDING_COOKIE)!
    const first = await br.claim()
    br.jar.set(TRIAL_PENDING_COOKIE, handle) // 응답 유실로 쿠키 삭제가 반영되지 않은 상황
    const again = await br.claim()
    expect(again.body).toMatchObject({ ok: true, replayed: true, linkId: first.body.linkId, recordId: first.body.recordId })
    expect(await q('select id from public.fit_trial_claims')).toHaveLength(1)
    const thief = new Browser(B)
    thief.jar.set(TRIAL_PENDING_COOKIE, handle)
    expect((await thief.claim()).body.code).toBe('already_linked_other')
    expect(await owned(B)).toBe(0)
  })

  it('S01: 무효화된 머리는 같은 계정이라도 prepare 불가 — 동결, 새 핸들 · 연장 없음', async () => {
    const br = new Browser()
    await br.record(1)
    const head = br.jar.get(TRIAL_HEAD_COOKIE)!
    br.user = A
    await br.prepare()
    const firstHandle = br.jar.get(TRIAL_PENDING_COOKIE)!
    const [before] = await q<{ e: string }>('select expires_at::text e from public.fit_trial_pending')
    br.jar.delete(TRIAL_PENDING_COOKIE) // 대기 핸들 쿠키 없이 옛 머리만 남은 상태(응답 유실)
    br.jar.set(TRIAL_HEAD_COOKIE, head)
    const p2 = await br.prepare()
    expect(p2.body.code).toBe('chain_frozen')
    expect(br.jar.has(TRIAL_PENDING_COOKIE)).toBe(false)
    expect(await q('select handle_hash from public.fit_trial_pending')).toHaveLength(1)
    const [after] = await q<{ e: string }>('select expires_at::text e from public.fit_trial_pending')
    expect(after.e).toBe(before.e)
    br.jar.set(TRIAL_PENDING_COOKIE, firstHandle)
    expect((await br.claim()).body.code).toBe('chain_frozen')
    expect(await owned(A)).toBe(0)

    const b2 = new Browser()
    await b2.record(1)
    const h2 = b2.jar.get(TRIAL_HEAD_COOKIE)!
    b2.user = A
    await b2.prepare()
    const other = new Browser(B)
    other.jar.set(TRIAL_HEAD_COOKIE, h2)
    expect((await other.prepare()).body.code).toBe('chain_frozen')
    expect((await b2.claim()).body.code).toBe('chain_frozen')
  })

  it('U01: 새로고침 재진입 — 같은 소유자의 열린 대기 핸들이면 원래 요약 · 만료, 회전 · 쿠키 변경 · 청구 없음', async () => {
    const br = new Browser()
    await br.record(4)
    br.user = A
    const p1 = await br.prepare()
    const handle = br.jar.get(TRIAL_PENDING_COOKIE)!
    const p2 = await br.prepare()
    expect(p2.status).toBe(200)
    expect(p2.setCookies).toHaveLength(0)
    expect(p2.body.summary).toEqual(p1.body.summary)
    expect(br.jar.get(TRIAL_PENDING_COOKIE)).toBe(handle)
    expect(await q('select handle_hash from public.fit_trial_pending')).toHaveLength(1)
    expect(await owned(A)).toBe(0)
    const other = new Browser(B)
    other.jar.set(TRIAL_PENDING_COOKIE, handle)
    expect((await other.prepare()).body.code).toBe('pending_other_account')
    await db.exec(`update public.fit_trial_pending set expires_at = now() - interval '1 second'`)
    const p3 = await br.prepare()
    expect(p3.body.code).toBe('expired')
    expect(br.jar.has(TRIAL_PENDING_COOKIE)).toBe(false)
    expect(await owned(A)).toBe(0)
  })

  it('U01: 소비된 핸들로 prepare 재진입은 요약을 주지 않는다(청구 결과 재생은 claim 만)', async () => {
    const br = new Browser()
    await br.record(1)
    br.user = A
    await br.prepare()
    const handle = br.jar.get(TRIAL_PENDING_COOKIE)!
    await br.claim()
    br.jar.set(TRIAL_PENDING_COOKIE, handle)
    expect((await br.prepare()).body.code).toBe('pending_missing')
    br.jar.set(TRIAL_PENDING_COOKIE, handle)
    expect((await br.claim()).body).toMatchObject({ ok: true, replayed: true })
  })

  it('이미 소유된 행은 건드리지 않는다(user_id is null 인 행만 갱신)', async () => {
    const br = new Browser()
    await br.record(1)
    await db.exec(`update public.fit_trial_records set user_id = '${B}'`)
    br.user = A
    const p = await br.prepare()
    expect(p.body.summary).toMatchObject({ recordCount: 0 })
    const c = await br.claim()
    expect(c.body).toMatchObject({ ok: true, recordId: null })
    expect(await owned(B)).toBe(1)
    expect(await owned(A)).toBe(0)
  })

  it('소유자 결과 조회는 그 계정의 연결 기록만 · guided 출처', async () => {
    const br = new Browser()
    await br.record(2)
    br.user = A
    await br.prepare()
    await br.claim()
    const mine = await br.call('GET')
    expect(mine.body).toMatchObject({ ok: true, records: [{ itemId: TRIAL_ITEM_ID, choice: 2, correct: false, assistance: 'guided' }] })
    expect((await new Browser(B).call('GET')).body).toEqual({ ok: true, records: [] })
    expect((await new Browser(null).call('GET')).body.code).toBe('unauthenticated')
  })

  it('abandon: 현재 머리로 체인 폐기 · 그 뒤 prepare 불가', async () => {
    const br = new Browser()
    await br.record(1)
    const head = br.jar.get(TRIAL_HEAD_COOKIE)!
    expect((await br.call('POST', { op: 'abandon' })).body).toEqual({ ok: true, status: 'abandoned' })
    br.jar.set(TRIAL_HEAD_COOKIE, head)
    br.user = A
    expect((await br.prepare()).body.code).toBe('chain_frozen')
  })
})

describe.sequential('S03 철회(비파괴 분리)', () => {
  async function linked() {
    const br = new Browser()
    await br.record(2)
    br.user = A
    await br.prepare()
    const handle = br.jar.get(TRIAL_PENDING_COOKIE)!
    const c = await br.claim()
    return { br, handle, linkId: c.body.linkId as string, recordId: c.body.recordId as string }
  }

  it('소유자 철회 → records.user_id NULL · withdrawn_at 1회 · 원장 · 첫 소비자 · 체인 종단 보존, GET 에서 숨김', async () => {
    const { br, linkId, recordId } = await linked()
    const [before] = await q<Record<string, unknown>>('select user_id, pending_hash, consented_at::text t, anon_token_hash, record_id from public.fit_trial_claims')
    const w = await br.call('POST', { op: 'withdraw', linkId })
    expect(w.status).toBe(200)
    expect(w.body).toMatchObject({ ok: true, status: 'withdrawn', linkId, replayed: false })
    expect(w.setCookies).toHaveLength(0)
    expect(await owned(A)).toBe(0)
    expect(await q('select id from public.fit_trial_records where id=$1 and user_id is null', [recordId])).toHaveLength(1)
    const [after] = await q<Record<string, unknown>>('select user_id, pending_hash, consented_at::text t, anon_token_hash, record_id from public.fit_trial_claims')
    expect(after).toEqual(before)
    expect((await q<{ s: string }>('select status s from public.fit_trial_chains'))[0].s).toBe('claimed')
    expect((await q<{ c: string | null }>('select consumed_at::text c from public.fit_trial_pending'))[0].c).not.toBeNull()
    expect((await br.call('GET')).body).toEqual({ ok: true, records: [] })
  })

  it('같은 소유자 반복은 무해(replayed · 처음 시각) · 다른 계정 거부 · 없는 링크 · 잘못된 linkId', async () => {
    const { br, linkId } = await linked()
    const first = await br.call('POST', { op: 'withdraw', linkId })
    const again = await br.call('POST', { op: 'withdraw', linkId })
    expect(again.body).toMatchObject({ ok: true, replayed: true, withdrawnAt: first.body.withdrawnAt })
    const [n] = await q<{ n: number }>('select count(*)::int n from public.fit_trial_claims where withdrawn_at is not null')
    expect(n.n).toBe(1)
    expect((await new Browser(B).call('POST', { op: 'withdraw', linkId })).body.code).toBe('link_other_account')
    expect((await br.call('POST', { op: 'withdraw', linkId: '33333333-3333-4333-8333-333333333333' })).body.code).toBe('link_missing')
    expect((await br.call('POST', { op: 'withdraw', linkId: 'nope' })).body.code).toBe('bad_request')
    expect((await br.call('POST', { op: 'withdraw', linkId, userId: A })).body.code).toBe('bad_request')
    expect((await new Browser(null).call('POST', { op: 'withdraw', linkId })).body.code).toBe('unauthenticated')
  })

  it('다른 계정의 철회 시도는 소유자 연결을 바꾸지 않는다', async () => {
    const { linkId } = await linked()
    await new Browser(B).call('POST', { op: 'withdraw', linkId })
    expect(await owned(A)).toBe(1)
    expect(await q('select id from public.fit_trial_claims where withdrawn_at is not null')).toHaveLength(0)
  })

  it('철회 뒤 claim 재생은 link_withdrawn — linked 아님 · 재연결 없음, 다른 계정은 already_linked_other', async () => {
    const { br, handle, linkId } = await linked()
    await br.call('POST', { op: 'withdraw', linkId })
    br.jar.set(TRIAL_PENDING_COOKIE, handle)
    const r = await br.claim()
    expect(r.body).toEqual({ ok: false, code: 'link_withdrawn' })
    expect(await owned(A)).toBe(0)
    const thief = new Browser(B)
    thief.jar.set(TRIAL_PENDING_COOKIE, handle)
    expect((await thief.claim()).body.code).toBe('already_linked_other')
    expect(await owned(B)).toBe(0)
    br.jar.set(TRIAL_PENDING_COOKIE, handle)
    expect((await br.prepare()).body.code).toBe('pending_missing')
  })

  it('withdraw RPC 는 service_role 만 · DELETE 문 없음', async () => {
    for (const role of ['anon', 'authenticated']) {
      const [r] = await q<{ a: boolean }>(`select has_function_privilege($1, 'public.fit_trial_withdraw(uuid,uuid)', 'execute') a`, [role])
      expect(r.a).toBe(false)
    }
    const [s] = await q<{ a: boolean }>(`select has_function_privilege('service_role', 'public.fit_trial_withdraw(uuid,uuid)', 'execute') a`)
    expect(s.a).toBe(true)
    expect(fs.readFileSync(SQL, 'utf8').replace(/--.*$/gm, '')).not.toMatch(/\b(delete|drop|truncate)\b/i)
  })
})


describe('S04 잠금 순서(정적 확인 — 동시성 증명 아님)', () => {
  it('쓰기 함수마다 첫 FOR UPDATE 는 fit_trial_chains', () => {
    const sql = fs.readFileSync(SQL, 'utf8')
    for (const fn of ['fit_trial_record', 'fit_trial_prepare', 'fit_trial_claim', 'fit_trial_decline', 'fit_trial_abandon', 'fit_trial_withdraw']) {
      const start = sql.indexOf(`create function public.${fn}(`)
      const body = sql.slice(start, sql.indexOf('end $$;', start))
      const locks = body.split('\n').filter((l) => /for update/.test(l) && !l.trim().startsWith('--'))
      expect(locks.length, fn).toBeGreaterThan(0)
      expect(locks[0], fn).toContain('public.fit_trial_chains')
    }
  })
})
