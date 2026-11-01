// apps/web/src/lib/textfit/__tests__/trial-link-hostile-withdraw.pglite.test.ts
//
// T-0359 S03 철회(withdraw) 픽스처(C) — 실제 handleTrialLink + 제안 SQL(격리 PGlite). 비파괴 분리 · 반복 무해 · 타 계정 거부 ·
//   GET 숨김 · 철회 뒤 claim replay 는 link_withdrawn · 체인 종결 · DELETE 없음 · 다른 학습 표 불변. ⚠️ 단일 프로세스 — 동시성 미증명.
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
  fit_trial_withdraw: 'p_link => $1::uuid, p_user => $2::uuid',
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


beforeAll(async () => {
  db = new PGlite()
  await db.exec('create role anon; create role authenticated; create role service_role;')
  await db.exec(fs.readFileSync(SQL, 'utf8'))
  // 감시: 체험 표 · 다른 학습 표 대역의 모든 DML 을 남긴다(체험 연결이 다른 학습 표를 건드리면 안 된다)
  await db.exec(`
    create table public.dml_log (tbl text, op text);
    create table public.user_learning_records (id int primary key, user_id uuid, note text);
    create table public.flashcard_reviews (id int primary key, user_id uuid, rating int);
    create function public.log_dml() returns trigger language plpgsql security definer as $f$
      begin insert into public.dml_log values (tg_table_name, tg_op); return null; end $f$;
  `)
  for (const t of ['fit_trial_chains', 'fit_trial_tokens', 'fit_trial_records', 'fit_trial_pending', 'fit_trial_claims', 'user_learning_records', 'flashcard_reviews'])
    await db.exec(`create trigger log_${t} after insert or update or delete on public.${t} for each row execute function public.log_dml()`)
})
afterAll(async () => {
  await db?.close()
})
beforeEach(async () => {
  rpcCalls = []
  storeCreated = 0
  await db.exec(
    'truncate public.dml_log, public.user_learning_records, public.flashcard_reviews, public.fit_trial_claims, public.fit_trial_pending, public.fit_trial_records, public.fit_trial_tokens, public.fit_trial_chains cascade',
  )
})

/** 기록 → prepare → claim 까지 마친 브라우저와 linkId */
async function linked(user = A) {
  const br = new Browser()
  await br.record(1)
  br.user = user
  await br.prepare()
  const c = await br.claim()
  expect(c.body).toMatchObject({ ok: true, status: 'linked' })
  return { br, linkId: c.body.linkId as string }
}
const withdraw = (br: Browser, linkId: unknown) => br.call('POST', { op: 'withdraw', linkId })
const claimRow = (id: string) =>
  q<{ user_id: string; withdrawn_at: string | null }>('select user_id, withdrawn_at::text from public.fit_trial_claims where id=$1', [id]).then((r) => r[0])
const deletes = () => q<{ n: number }>("select count(*)::int n from public.dml_log where op='DELETE'").then((r) => r[0].n)
const NO_LINK = '33333333-3333-4333-8333-333333333333'

describe.sequential('S03 철회 — 소유자', () => {
  it('① 소유자 철회: withdrawn_at 1회 · 기록 user_id NULL · 원장 행 유지', async () => {
    const { br, linkId } = await linked()
    expect(await owned(A)).toBe(1)
    const r = await withdraw(br, linkId)
    expect(r.status).toBe(200)
    expect(r.body).toMatchObject({ ok: true, status: 'withdrawn', linkId, replayed: false })
    expect(typeof r.body.withdrawnAt).toBe('string')
    const row = await claimRow(linkId)
    expect(row.user_id).toBe(A)
    expect(row.withdrawn_at).not.toBeNull()
    expect(await owned(A)).toBe(0)
    expect(await q('select 1 from public.fit_trial_records where user_id is null')).toHaveLength(1)
    expect(await claims()).toBe(1)
  })

  it('② 반복 철회는 무해 — replayed · 처음 시각 그대로 · 쓰기 없음', async () => {
    const { br, linkId } = await linked()
    const first = await withdraw(br, linkId)
    const at = (await claimRow(linkId)).withdrawn_at
    await db.exec('truncate public.dml_log')
    for (let i = 0; i < 2; i += 1) {
      const again = await withdraw(br, linkId)
      expect(again.status).toBe(200)
      expect(again.body).toMatchObject({ ok: true, replayed: true, linkId, withdrawnAt: first.body.withdrawnAt })
    }
    expect((await claimRow(linkId)).withdrawn_at).toBe(at)
    expect(await q('select * from public.dml_log')).toEqual([])
  })
})

describe.sequential('S03 철회 — 적대', () => {
  it('③ 다른 계정의 철회 → link_other_account · 아무것도 바뀌지 않음', async () => {
    const { linkId } = await linked()
    await db.exec('truncate public.dml_log')
    const r = await withdraw(new Browser(B), linkId)
    expect(r.status).toBe(403)
    expect(r.body).toEqual({ ok: false, code: 'link_other_account' })
    expect((await claimRow(linkId)).withdrawn_at).toBeNull()
    expect(await owned(A)).toBe(1)
    expect(await q('select * from public.dml_log')).toEqual([])
  })

  it('없는 linkId → link_missing · 비로그인 → unauthenticated(저장소 미생성) · 형식 밖 → bad_request', async () => {
    const br = new Browser(A)
    expect((await withdraw(br, NO_LINK)).body.code).toBe('link_missing')
    storeCreated = 0
    expect((await withdraw(new Browser(null), NO_LINK)).body.code).toBe('unauthenticated')
    for (const bad of [undefined, '', 'not-a-uuid', 1, ['x'], { id: 'x' }]) expect((await withdraw(br, bad)).body.code).toBe('bad_request')
    expect((await br.call('POST', { op: 'withdraw', linkId: NO_LINK, userId: A })).body.code).toBe('bad_request')
    expect(storeCreated).toBe(0)
  })

  it('④ 소유자 GET 은 철회된 기록을 숨긴다', async () => {
    const { br, linkId } = await linked()
    expect(((await br.call('GET', undefined)).body.records as unknown[]).length).toBe(1)
    await withdraw(br, linkId)
    expect((await br.call('GET', undefined)).body).toEqual({ ok: true, records: [] })
  })

  it('⑤ 철회 뒤 같은 핸들 claim replay → link_withdrawn · 연결로 보고하지 않음 · 재부착 없음', async () => {
    const br = new Browser()
    await br.record(1)
    br.user = A
    await br.prepare()
    const handle = br.jar.get(TRIAL_PENDING_COOKIE)!
    const c = await br.claim()
    await withdraw(br, c.body.linkId)
    br.jar.set(TRIAL_PENDING_COOKIE, handle)
    const replay = await br.claim()
    expect(replay.status).toBe(410)
    expect(replay.body).toEqual({ ok: false, code: 'link_withdrawn' })
    expect(await owned(A)).toBe(0)
    const thief = new Browser(B)
    thief.jar.set(TRIAL_PENDING_COOKIE, handle)
    expect((await thief.claim()).body.ok).toBe(false)
    expect(await owned(B)).toBe(0)
  })

  it('⑥ 체인은 종결 상태로 남는다 — 옛 머리로 record · prepare 불가, 재청구 0', async () => {
    const br = new Browser()
    await br.record(1)
    const head = br.jar.get(TRIAL_HEAD_COOKIE)!
    br.user = A
    await br.prepare()
    const c = await br.claim()
    await withdraw(br, c.body.linkId)
    const st = await q<{ status: string }>('select status from public.fit_trial_chains')
    expect(st).toHaveLength(1)
    expect(st[0].status).not.toBe('active')
    for (const u of [null, A, B]) {
      const x = new Browser(u)
      x.jar.set(TRIAL_HEAD_COOKIE, head)
      const r = u ? await x.prepare() : await x.record(2)
      expect(r.body.ok).toBe(false)
    }
    expect(await claims()).toBe(1)
    expect(await owned(A)).toBe(0)
    expect(await owned(B)).toBe(0)
  })
})

describe.sequential('S03 철회 — 비파괴', () => {
  it('⑦ 전 과정에서 DELETE 0건', async () => {
    const { br, linkId } = await linked()
    await withdraw(br, linkId)
    await withdraw(br, linkId)
    await withdraw(new Browser(B), linkId)
    await br.call('GET', undefined)
    expect(await deletes()).toBe(0)
  })

  it('⑧ 다른 학습 표는 손대지 않는다', async () => {
    await db.exec(`insert into public.user_learning_records values (1, '${A}', 'keep'); insert into public.flashcard_reviews values (1, '${A}', 3)`)
    const before = [await q('select * from public.user_learning_records'), await q('select * from public.flashcard_reviews')]
    await db.exec('truncate public.dml_log')
    const { br, linkId } = await linked()
    await withdraw(br, linkId)
    expect([await q('select * from public.user_learning_records'), await q('select * from public.flashcard_reviews')]).toEqual(before)
    const touched = await q<{ tbl: string }>('select distinct tbl from public.dml_log order by tbl')
    expect(touched.length).toBeGreaterThan(0)
    expect(touched.every((t) => t.tbl.startsWith('fit_trial_'))).toBe(true)
  })
})
