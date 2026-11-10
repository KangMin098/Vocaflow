// apps/web/src/lib/learner/__tests__/reading-goal-repository.server.test.ts
//
// T-0381 — 실제 저장소(createReadingGoalRepository)를 결정적 일반 클라이언트 이중(double)과 **실제 SQL 출력 corpus** 로 시험한다.
//   corpus = fixtures/reading-goal-sql/corpus.json — 승인 SQL(11ac5171…) 바이트를 격리 PGlite 에서 실제로 실행해 기록한 jsonb
//   (generate.test.mjs). 이중 클라이언트는 그 기록을 (함수, 인자, 주체)로 찾아 돌려줄 뿐이다. 실제 Auth · DB · PostgREST 없음.
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

import { beforeEach, describe, expect, it } from 'vitest'

import type { ReadingGoalAppendRequest } from '../reading-goals/types'
import { createReadingGoalRepository, type ReadingGoalClient } from '../reading-goal-repository.server'

interface Entry { name: string; sub: string | null; fn: string; args: Record<string, unknown>; out: unknown }
const CORPUS_PATH = path.resolve(__dirname, 'fixtures/reading-goal-sql/corpus.json')
const corpus = JSON.parse(fs.readFileSync(CORPUS_PATH, 'utf8')) as {
  kind: string
  sql: { path: string; sha256: string }
  users: { A: string; B: string }
  entries: Entry[]
}
const A = corpus.users.A
const B = corpus.users.B
const byName = (n: string) => corpus.entries.find((e) => e.name === n)!
const GOAL = (byName('create_A').out as { revision: { goalId: string } }).revision.goalId
const key = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`

type Call = { kind: 'create' } | { kind: 'getUser'; client: number } | { kind: 'rpc'; client: number; fn: string; args?: Record<string, unknown> }
let calls: Call[]

interface ClientOpts {
  /** getUser 결과의 사용자 — null 은 세션 없음 */
  user?: string | null
  authError?: 'missing' | 'other' | 'throw'
  /** 지정하면 corpus 대신 이 값을 data 로 */
  data?: unknown
  rpcError?: 'error' | 'throw' | 'sync-throw'
  /** corpus 를 찾을 때 쓸 SQL 주체(기본 = user) */
  sqlSub?: string | null
  /** getUser 전에 기다릴 약속(끼어들기) */
  gate?: Promise<void>
}

let clientSeq = 0
function client(o: ClientOpts): ReadingGoalClient {
  const id = ++clientSeq
  const user = o.user === undefined ? A : o.user
  return {
    auth: {
      async getUser() {
        calls.push({ kind: 'getUser', client: id })
        if (o.gate) await o.gate
        if (o.authError === 'throw') throw new Error('auth transport')
        if (o.authError === 'missing') return { data: { user: null }, error: Object.assign(new Error('Auth session missing!'), { name: 'AuthSessionMissingError', status: 400 }) }
        if (o.authError === 'other') return { data: { user: null }, error: Object.assign(new Error('jwt expired'), { name: 'AuthApiError', status: 401 }) }
        return { data: { user: user ? { id: user } : null }, error: null }
      },
    },
    rpc(fn, args) {
      calls.push({ kind: 'rpc', client: id, fn, args })
      if (o.rpcError === 'sync-throw') throw new Error('sync')
      if (o.rpcError === 'throw') return Promise.reject(new Error('network'))
      if (o.rpcError === 'error') return Promise.resolve({ data: null, error: { message: 'PGRST' } })
      if ('data' in o) return Promise.resolve({ data: o.data, error: null })
      const sub = o.sqlSub === undefined ? user : o.sqlSub
      const hit = corpus.entries.find((e) => e.fn === fn && e.sub === sub && JSON.stringify(e.args) === JSON.stringify(args ?? {}))
      if (!hit) return Promise.resolve({ data: null, error: { message: `no corpus entry ${fn} ${JSON.stringify(args)}` } })
      return Promise.resolve({ data: hit.out, error: null })
    },
  }
}
function repoWith(...clients: ReadingGoalClient[]) {
  const queue = [...clients]
  return createReadingGoalRepository({
    createClient: async () => {
      calls.push({ kind: 'create' })
      const c = queue.shift()
      if (!c) throw new Error('no client')
      return c
    },
  })
}
const rpcCalls = () => calls.filter((c) => c.kind === 'rpc')

const req = (k: number, action: ReadingGoalAppendRequest['action'], goalId: string | null = null, expected: number | null = null, templateVersion = 1): ReadingGoalAppendRequest => ({
  requestKey: key(k), action, goalId, expectedPreviousRevision: expected, templateId: 'C-RD1', templateVersion,
})

beforeEach(() => {
  calls = []
})

describe('corpus 출처', () => {
  it('승인 SQL sha 11ac5171… 의 PGlite 실행 기록이고 지금 SQL 파일 바이트와 같다', () => {
    expect(corpus.kind).toBe('pglite-captured-sql-output')
    expect(corpus.sql.sha256).toBe('11ac517186b7ab2b804c85987fc595f70bf8eef707980afb9cdb2f747088e9cb')
    const sql = fs.readFileSync(path.resolve(__dirname, '../../../../../..', corpus.sql.path))
    expect(createHash('sha256').update(sql).digest('hex')).toBe(corpus.sql.sha256)
    expect(corpus.entries).toHaveLength(18)
  })
})

describe('정상 — 실제 SQL 출력', () => {
  it('create → appended + 확인한 ownerId · RPC 한 번 · 정확한 인자', async () => {
    const r = await repoWith(client({})).append(A, req(1, 'create'))
    expect(r).toEqual({ status: 'appended', ownerId: A, revision: (byName('create_A').out as { revision: unknown }).revision })
    expect(rpcCalls()).toEqual([{ kind: 'rpc', client: expect.any(Number), fn: 'reading_goal_append', args: {
      p_request_key: key(1), p_action: 'create', p_goal_id: null, p_expected_previous_revision: null, p_template_id: 'C-RD1', p_template_version: 1,
    } }])
    expect(calls.map((c) => c.kind)).toEqual(['create', 'getUser', 'rpc'])
  })

  it('같은 키 재전송 → replayed(처음 개정) · 같은 키 다른 본문 → conflict · 두 번째 create → conflict', async () => {
    expect(await repoWith(client({ data: byName('replay_create_A').out })).append(A, req(1, 'create'))).toEqual({
      status: 'replayed', ownerId: A, revision: (byName('create_A').out as { revision: unknown }).revision,
    })
    const c1 = await repoWith(client({})).append(A, req(1, 'pause', GOAL, 1))
    expect(c1).toEqual({ status: 'conflict', ownerId: A, current: (byName('changed_body_same_key_A').out as { current: unknown }).current })
    const c2 = await repoWith(client({})).append(A, req(2, 'create'))
    expect(c2.status).toBe('conflict')
  })

  it('pause(1) → appended 2 · 낡은 resume(1) → conflict(현재 2) · resume(2) → appended 3', async () => {
    const p = await repoWith(client({})).append(A, req(3, 'pause', GOAL, 1))
    expect(p.status === 'appended' && p.revision.revision).toBe(2)
    const s = await repoWith(client({})).append(A, req(4, 'resume', GOAL, 1))
    expect(s.status === 'conflict' && s.current.revision).toBe(2)
    const r = await repoWith(client({})).append(A, req(5, 'resume', GOAL, 2))
    expect(r.status === 'appended' && r.revision.lifecycle).toBe('active')
  })

  it('남의 목표 → invalid · 지원 안 하는 판본 → invalid(SQL) · SQL signed_out 은 그대로', async () => {
    expect(await repoWith(client({ user: B })).append(B, req(7, 'pause', GOAL, 3))).toEqual({ status: 'invalid' })
    expect(await repoWith(client({})).append(A, req(6, 'create', null, null, 2))).toEqual({ status: 'invalid' })
    expect(await repoWith(client({ sqlSub: null })).append(A, req(8, 'create'))).toEqual({ status: 'signed_out' })
  })

  it('load: 본인 목표(최신) · 이력, 빈 계정은 빈 목록이 아니라 own + [] · status found/absent', async () => {
    // 같은 (함수, 주체) 기록이 두 개(빈 시점 · 진행 뒤)라 정확한 기록을 이름으로 고른다
    expect(await repoWith(client({ data: byName('load_empty_A').out })).load(A)).toEqual({ state: 'own', ownerId: A, goals: [], history: [] })
    const l = await repoWith(client({ data: byName('load_A').out })).load(A)
    expect(l).toEqual(byName('load_A').out)
    expect(l.state === 'own' && [l.goals.length, l.history.length]).toEqual([1, 3])
    expect(await repoWith(client({ user: B })).load(B)).toEqual({ state: 'own', ownerId: B, goals: [], history: [] })
    expect(await repoWith(client({})).statusByRequestKey(A, key(3))).toEqual({
      status: 'found', ownerId: A, revision: (byName('status_found_A').out as { revision: unknown }).revision,
    })
    expect(await repoWith(client({})).statusByRequestKey(A, key(4))).toEqual({ status: 'absent', ownerId: A })
    expect(await repoWith(client({ user: B })).statusByRequestKey(B, key(1))).toEqual({ status: 'absent', ownerId: B })
    expect(await repoWith(client({ sqlSub: null })).load(A)).toEqual({ state: 'signed_out' })
    expect(await repoWith(client({ sqlSub: null })).statusByRequestKey(A, key(1))).toEqual({ status: 'signed_out' })
  })
})

describe('정체성 — 기대 주인 · 새 getUser', () => {
  it('기대 A · 실제 B → RPC 0, signed_out(세 호출 모두)', async () => {
    expect(await repoWith(client({ user: B })).append(A, req(1, 'create'))).toEqual({ status: 'signed_out' })
    expect(await repoWith(client({ user: B })).load(A)).toEqual({ state: 'signed_out' })
    expect(await repoWith(client({ user: B })).statusByRequestKey(A, key(1))).toEqual({ status: 'signed_out' })
    expect(rpcCalls()).toHaveLength(0)
  })

  it('세션 없음 → signed_out · RPC 0 / 다른 Auth 오류 · 예외 → append unconfirmed · 읽기 unavailable · RPC 0', async () => {
    expect(await repoWith(client({ authError: 'missing' })).append(A, req(1, 'create'))).toEqual({ status: 'signed_out' })
    expect(await repoWith(client({ user: null })).load(A)).toEqual({ state: 'signed_out' })
    for (const authError of ['other', 'throw'] as const) {
      expect(await repoWith(client({ authError })).append(A, req(1, 'create'))).toEqual({ status: 'unconfirmed' })
      expect(await repoWith(client({ authError })).load(A)).toEqual({ state: 'unavailable' })
      expect(await repoWith(client({ authError })).statusByRequestKey(A, key(1))).toEqual({ status: 'unavailable' })
    }
    const failingFactory = createReadingGoalRepository({ createClient: async () => { throw new Error('cookies') } })
    expect(await failingFactory.append(A, req(1, 'create'))).toEqual({ status: 'unconfirmed' })
    expect(await failingFactory.load(A)).toEqual({ state: 'unavailable' })
    expect(rpcCalls()).toHaveLength(0)
  })

  it('getUser 는 호출마다 새 클라이언트에서 — 같은 저장소로 세 번 부르면 클라이언트 3개 · getUser 3번 · RPC 는 각자 자기 클라이언트', async () => {
    const repo = repoWith(client({}), client({}), client({}))
    await repo.load(A)
    await repo.statusByRequestKey(A, key(3))
    await repo.append(A, req(1, 'create'))
    expect(calls.filter((c) => c.kind === 'create')).toHaveLength(3)
    const gu = calls.filter((c): c is Extract<Call, { kind: 'getUser' }> => c.kind === 'getUser').map((c) => c.client)
    const rp = calls.filter((c): c is Extract<Call, { kind: 'rpc' }> => c.kind === 'rpc').map((c) => c.client)
    expect(new Set(gu).size).toBe(3)
    expect(rp).toEqual(gu)
  })

  it('반례: A · B 클라이언트 끼어들기 — 각 결과는 자기 클라이언트의 확인 주체만 ownerId 로 갖는다', async () => {
    let releaseA!: () => void
    const gateA = new Promise<void>((r) => { releaseA = r })
    const repo = repoWith(client({ user: A, gate: gateA, data: byName('load_A').out }), client({ user: B }))
    const pA = repo.load(A)
    const lB = await repo.load(B)
    releaseA()
    const lA = await pA
    expect(lB).toEqual({ state: 'own', ownerId: B, goals: [], history: [] })
    expect(lA.state === 'own' && lA.ownerId).toBe(A)
    expect(lA).toEqual(byName('load_A').out)
    // 각 RPC 는 자기 getUser 를 부른 그 클라이언트에서
    const gu = calls.filter((c): c is Extract<Call, { kind: 'getUser' }> => c.kind === 'getUser').map((c) => c.client)
    const rp = calls.filter((c): c is Extract<Call, { kind: 'rpc' }> => c.kind === 'rpc').map((c) => c.client)
    expect(rp.sort()).toEqual(gu.sort())
  })

  it('load 응답의 ownerId 가 확인한 사용자와 다르면(SQL 주체 다름) unavailable — 빈 목록 · 다른 사람 데이터로 접지 않는다', async () => {
    expect(await repoWith(client({ user: A, data: byName('load_empty_B').out })).load(A)).toEqual({ state: 'unavailable' })
  })
})

describe('오류 · 모양 불일치 — 닫힌 결과', () => {
  it('입력이 틀리면 클라이언트 · getUser · RPC 0', async () => {
    const repo = repoWith()
    const bad: Array<[string, unknown]> = [
      ['A-UPPER', req(1, 'create')],
      [A, { ...req(1, 'create'), requestKey: 'NOT-UUID' }],
      [A, { ...req(1, 'create'), goalId: GOAL }],
      [A, { ...req(1, 'create'), expectedPreviousRevision: 1 }],
      [A, req(1, 'pause', GOAL, null)],
      [A, req(1, 'pause', null, 1)],
      [A, req(1, 'pause', GOAL, 0)],
      [A, { ...req(1, 'create'), action: 'archive' }],
      [A, { ...req(1, 'create'), templateId: 'C-RD9' }],
      [A, { ...req(1, 'create'), templateVersion: 0 }],
      [A, { ...req(1, 'create'), userId: B }],
    ]
    for (const [owner, r] of bad) expect(await repo.append(owner, r as ReadingGoalAppendRequest)).toEqual({ status: 'invalid' })
    expect(await repo.load('nope')).toEqual({ state: 'unavailable' })
    expect(await repo.statusByRequestKey(A, 'nope')).toEqual({ status: 'unavailable' })
    expect(calls).toEqual([])
  })

  it('RPC 오류 · 비동기 거부 · 동기 throw → append unconfirmed · 읽기 unavailable, RPC 정확히 한 번(자동 재시도 없음)', async () => {
    for (const rpcError of ['error', 'throw', 'sync-throw'] as const) {
      calls = []
      expect(await repoWith(client({ rpcError })).append(A, req(1, 'create'))).toEqual({ status: 'unconfirmed' })
      expect(rpcCalls()).toHaveLength(1)
      expect(await repoWith(client({ rpcError })).load(A)).toEqual({ state: 'unavailable' })
      expect(await repoWith(client({ rpcError })).statusByRequestKey(A, key(3))).toEqual({ status: 'unavailable' })
      expect(rpcCalls()).toHaveLength(3)
    }
  })

  it('append 응답 변조 → unconfirmed: 다른 키 · 다른 행위 · 다른 목표 · 다른 이전 개정 · 추가 키 · 빠진 키 · 모르는 상태 · 시각 형식', async () => {
    const good = byName('pause_A').out as { status: string; revision: Record<string, unknown> }
    const rev = good.revision
    const tampered: unknown[] = [
      { ...good, revision: { ...rev, requestKey: key(99) } },
      { ...good, revision: { ...rev, action: 'resume', lifecycle: 'active' } },
      { ...good, revision: { ...rev, goalId: key(98) } },
      { ...good, revision: { ...rev, revision: 3, previousRevision: 2 } },
      { ...good, extra: 1 },
      { ...good, revision: { ...rev, extra: 1 } },
      { status: 'appended' },
      { ...good, status: 'saved' },
      { ...good, revision: { ...rev, recordedAt: '2026-11-02 00:00:00' } },
      { ...good, ownerId: B },
      null,
      'appended',
      { status: 'conflict', current: { ...rev, lifecycle: 'active' } },
      { status: 'invalid', reason: 'x' },
    ]
    for (const data of tampered) expect(await repoWith(client({ data })).append(A, req(3, 'pause', GOAL, 1))).toEqual({ status: 'unconfirmed' })
  })

  it('status · load 변조 → unavailable: 다른 키의 found · 추가 키 · goals 가 최신이 아님 · 이력에 없는 목표 · 깨진 행', async () => {
    const found = byName('status_found_A').out as { revision: Record<string, unknown> }
    expect(await repoWith(client({ data: found })).statusByRequestKey(A, key(5))).toEqual({ status: 'unavailable' })
    expect(await repoWith(client({ data: { status: 'absent', ownerId: A } })).statusByRequestKey(A, key(4))).toEqual({ status: 'unavailable' })
    const l = byName('load_A').out as { goals: Array<Record<string, unknown>>; history: Array<Record<string, unknown>> } & Record<string, unknown>
    const variants = [
      { ...l, goals: [l.history[0]] },
      { ...l, goals: [] },
      { ...l, history: l.history.slice(0, 2) },
      { ...l, goals: [...l.goals, { ...l.goals[0], goalId: key(97) }] },
      { ...l, history: [...l.history, { ...l.history[0], templateId: 'C-RD9' }] },
      { ...l, extra: true },
      { state: 'own', ownerId: A, goals: [] },
    ]
    for (const data of variants) expect(await repoWith(client({ data })).load(A)).toEqual({ state: 'unavailable' })
  })

  it('같은 키 재시도는 호출자가 명시적으로 — 저장소는 unconfirmed 뒤 스스로 다시 보내지 않고, 다음 호출이 같은 키로 replayed 를 받는다', async () => {
    expect(await repoWith(client({ rpcError: 'throw' })).append(A, req(1, 'create'))).toEqual({ status: 'unconfirmed' })
    expect(rpcCalls()).toHaveLength(1)
    const again = await repoWith(client({ data: byName('replay_create_A').out })).append(A, req(1, 'create'))
    expect(again.status).toBe('replayed')
    expect(rpcCalls()).toHaveLength(2)
    expect((rpcCalls()[1] as { args: Record<string, unknown> }).args.p_request_key).toBe(key(1))
  })
})

describe('경계', () => {
  it('server-only · 일반 서버 클라이언트만 — service role · 직접 표 · 다른 RPC 없음', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../reading-goal-repository.server.ts'), 'utf8')
    expect(src).toMatch(/^import 'server-only'$/m)
    expect(src).toMatch(/from '@\/lib\/supabase\/server'/)
    expect(src).not.toMatch(/service_role|SERVICE_ROLE|supabase\/admin|\.from\(/)
    // 호출부가 `.rpc('<리터럴>')` 을 직접 적는다(rpc-call-sites 권한 감사가 수집하는 모양) — 이름 셋 외의 RPC 가 없어야 한다
    const rpcs = [...src.matchAll(/\.rpc\(\s*'([a-z_]+)'/g)].map((m) => m[1]).sort()
    expect(rpcs).toEqual(['reading_goal_append', 'reading_goal_load', 'reading_goal_status_by_request_key'])
    expect(src).not.toMatch(/\.rpc\(\s*[A-Za-z_$]/)
  })
})
