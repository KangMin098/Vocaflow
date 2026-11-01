// apps/web/src/lib/learner/__tests__/r0-single-mc-server.test.ts
//
// T-0367 단일 객관식 원자 영수증 — 음성 · 경쟁 픽스처. 실제 저장소 코드(createR0McStore → g2Writer atomic)를
//   가짜 Supabase 클라이언트 위에서 돌린다. 가짜는 learning_attempt_submit 의 (user, mutation) 유일성과 payload(answered_at 포함) 비교를
//   흉내 낼 뿐이다 — ⚠️ 실제 SQL 동시성 · 잠금은 증명하지 않는다.
import fs from 'node:fs'
import path from 'node:path'

import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'

import {
  R0_MC_TASK_KEY,
  listR0SingleMcHistory,
  parseR0McSubmit,
  r0McMutationId,
  readR0SingleMcStatus,
  submitR0SingleMc,
  type R0McDeps,
  type R0McManifestEntry,
} from '../r0-single-mc-server'
import { createR0McStore } from '../r0-single-mc-store'

const A = '11111111-1111-4111-8111-111111111111'
const B = '22222222-2222-4222-8222-222222222222'
const S1 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const S2 = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const REV = { draft: 'd1', source: 's1', excerpt: 'e1', prompt: 'p1', rubric: 'r1' }
const ENTRY: R0McManifestEntry = {
  materialId: 'fixture-mc-1',
  revisions: REV,
  qualification: { revision: 'q1', status: 'qualified' },
  contentHash: 'h'.repeat(64),
  optionCount: 5,
  key: 3,
  protocolHelp: 'independent',
}
const REQ = { attemptSessionId: S1, materialId: 'fixture-mc-1', revisions: REV, choice: 3 }

type Row = Record<string, unknown>

/** learning_attempt_submit · learning_task_attempts 만 흉내 내는 가짜 클라이언트 */
class FakeDb {
  rows: Row[] = []
  rpcCalls: Array<{ fn: string; args: Row }> = []
  reads = 0
  failReads = false
  failRpc: 'error' | 'throw-after-commit' | null = null
  malformRead = false
  /** 디스패치 직전에 기다릴 약속 — 동시 요청 순서 조절 */
  gate: Promise<void> | null = null

  client(): SupabaseClient {
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const self = this
    return {
      async rpc(fn: string, args: Row) {
        self.rpcCalls.push({ fn, args })
        if (self.gate) await self.gate
        if (fn !== 'learning_attempt_submit') return { data: null, error: { message: 'unexpected rpc' } }
        if (self.failRpc === 'error') return { data: null, error: { message: 'down' } }
        const prior = self.rows.find((r) => r.user_id === args.p_user && r.client_mutation_id === args.p_mutation)
        let outcome: string
        if (prior) {
          const same =
            JSON.stringify(prior.response) === JSON.stringify(args.p_response) &&
            prior.content_hash === args.p_content_hash &&
            prior.answered_at === args.p_answered_at &&
            prior.is_correct === args.p_is_correct
          outcome = same ? 'duplicate' : 'conflict'
        } else {
          self.rows.push({
            user_id: args.p_user,
            client_mutation_id: args.p_mutation,
            item_ref: args.p_item_ref,
            task_key: args.p_task_key,
            content_hash: args.p_content_hash,
            phase: args.p_phase,
            help_level: args.p_help_level,
            is_correct: args.p_is_correct,
            answered_at: args.p_answered_at,
            synthetic: args.p_synthetic,
            application_id: args.p_application_id,
            response: structuredClone(args.p_response),
          })
          outcome = 'inserted'
        }
        if (self.failRpc === 'throw-after-commit') throw new Error('ack lost')
        return { data: [{ session_id: 'sess', attempt_id: 'att', outcome }], error: null }
      },
      from(table: string) {
        if (table !== 'learning_task_attempts') throw new Error('unexpected table')
        const filters: Array<[string, unknown]> = []
        let limit = Infinity
        const pick = () => {
          self.reads += 1
          if (self.failReads) return { data: null, error: { message: 'read down' } }
          let out = self.rows.filter((r) => filters.every(([k, v]) => r[k] === v))
          if (self.malformRead) out = out.map((r) => ({ ...r, response: { choice: 'x' } }))
          return { data: out.slice(0, limit).map((r) => ({ ...r })), error: null }
        }
        const q = {
          select: () => q,
          eq: (k: string, v: unknown) => (filters.push([k, v]), q),
          order: () => q,
          limit: (n: number) => ((limit = n), Promise.resolve(pick())),
          maybeSingle: () => {
            const r = pick()
            return Promise.resolve(r.error ? r : { data: (r.data as Row[])[0] ?? null, error: null })
          },
        }
        return q
      },
    } as unknown as SupabaseClient
  }
}

function deps(db: FakeDb, over: Partial<R0McDeps> = {}) {
  let t = Date.parse('2026-11-01T12:00:00.000Z')
  const calls = { store: 0, manifest: 0 }
  const d: R0McDeps = {
    verifiedUserId: async () => A,
    lookupManifest: async (id) => (calls.manifest++, id === ENTRY.materialId ? ENTRY : null),
    currentEligibility: async () => 'eligible',
    isSyntheticUser: async () => true,
    loadStore: () => (calls.store++, createR0McStore(db.client())),
    now: () => new Date((t += 1000)).toISOString(),
    ...over,
  }
  return { d, calls }
}

describe('음성 — 인증 · 요청 · 자료 · 자격은 저장소 전에 막는다', () => {
  const noUser = async (): Promise<string | null> => null
  const authDown = async (): Promise<string | null> => {
    throw new Error('x')
  }
  it.each([
    ['비로그인', { verifiedUserId: noUser }, 'signed_out'],
    ['인증 오류', { verifiedUserId: authDown }, 'unavailable'],
  ] as const)('%s → %s · 저장소 0', async (_n, over, status) => {
    const db = new FakeDb()
    const { d, calls } = deps(db, over as Partial<R0McDeps>)
    expect((await submitR0SingleMc(REQ, d)).status).toBe(status)
    expect(calls.store).toBe(0)
    expect(calls.manifest).toBe(0)
  })

  it.each([
    ['userId', { ...REQ, userId: A }],
    ['correct', { ...REQ, correct: true }],
    ['key', { ...REQ, key: 3 }],
    ['phase', { ...REQ, phase: 'transfer' }],
    ['help', { ...REQ, help: 'independent' }],
    ['synthetic', { ...REQ, synthetic: false }],
    ['qualification', { ...REQ, qualification: 'q1' }],
    ['answeredAt', { ...REQ, answeredAt: '2020-01-01T00:00:00Z' }],
    ['choice 0', { ...REQ, choice: 0 }],
    ['choice 6', { ...REQ, choice: 6 }],
    ['choice 문자', { ...REQ, choice: '3' }],
    ['choice 실수', { ...REQ, choice: 2.5 }],
    ['세션 uuid 아님', { ...REQ, attemptSessionId: 'x' }],
    ['개정 키 추가', { ...REQ, revisions: { ...REV, extra: 'x' } }],
    ['개정 키 누락', { ...REQ, revisions: { draft: 'd1' } }],
  ])('추가 · 잘못된 필드 %s → invalid · 쓰기 0', async (_n, body) => {
    const db = new FakeDb()
    const { d, calls } = deps(db)
    expect((await submitR0SingleMc(body, d)).status).toBe('invalid')
    expect(calls.store).toBe(0)
    expect(db.rpcCalls).toHaveLength(0)
  })

  it.each([
    ['없는 자료', { ...REQ, materialId: 'nope' }, {}, 'unknown_material'],
    ['개정 불일치', { ...REQ, revisions: { ...REV, rubric: 'r2' } }, {}, 'revision_mismatch'],
    ['hold', REQ, { lookupManifest: async () => ({ ...ENTRY, qualification: { revision: 'q1', status: 'hold' as const } }) }, 'not_qualified'],
    ['unsupported', REQ, { lookupManifest: async () => ({ ...ENTRY, qualification: { revision: 'q1', status: 'unsupported' as const } }) }, 'not_qualified'],
    ['자격 unknown', REQ, { currentEligibility: async () => 'unknown' as const }, 'eligibility_unknown'],
    ['자격 오류', REQ, { currentEligibility: async () => { throw new Error('x') } }, 'eligibility_unknown'],
    ['자격 없음', REQ, { currentEligibility: async () => 'ineligible' as const }, 'ineligible'],
  ])('%s → blocked · 쓰기 0 · 키 미노출', async (_n, body, over, reason) => {
    const db = new FakeDb()
    const { d, calls } = deps(db, over as Partial<R0McDeps>)
    const r = await submitR0SingleMc(body, d)
    expect(r).toEqual({ status: 'blocked', reason })
    expect(JSON.stringify(r)).not.toMatch(/key|rationale|"3"/)
    expect(calls.store).toBe(0)
  })

  it('parseR0McSubmit 은 정확히 네 키만', () => {
    expect(parseR0McSubmit(REQ)).toEqual(REQ)
    expect(parseR0McSubmit({ ...REQ, extra: 1 })).toBeNull()
  })
})

describe('첫 응답 — 원자 경로 한 번 · 자기 영수증', () => {
  it('유효한 첫 응답 → learning_attempt_submit 한 번 · practice · 서버 채점 · 영수증에 키 · user id 없음', async () => {
    const db = new FakeDb()
    const { d } = deps(db)
    const r = await submitR0SingleMc(REQ, d)
    expect(r.status).toBe('stored')
    expect(db.rpcCalls.map((c) => c.fn)).toEqual(['learning_attempt_submit'])
    const a = db.rpcCalls[0].args
    expect(a).toMatchObject({
      p_user: A, p_mutation: r0McMutationId(A, S1), p_activity: 'practice', p_phase: 'practice', p_task_key: R0_MC_TASK_KEY,
      p_item_ref: 'r0.single-mc:fixture-mc-1', p_application_id: null, p_sec: null, p_is_correct: true, p_synthetic: true,
      p_help_level: 'independent', p_client_session_id: S1,
    })
    expect((a.p_item_ref as string).length).toBeLessThanOrEqual(120)
    expect(a.p_response).toMatchObject({ choice: 3, r0_mc: { material_id: 'fixture-mc-1', revisions: REV, qualification_revision: 'q1' } })
    if (r.status !== 'stored') throw new Error()
    expect(r.receipt).toMatchObject({ choice: 3, correct: true, phase: 'practice', stored: true, qualificationRevision: 'q1' })
    expect(r.replayed).toBe(false)
    expect(JSON.stringify(r)).not.toContain(A)
    expect(JSON.stringify(r)).not.toContain(r0McMutationId(A, S1))
  })

  it('mutation id 는 선택 · 자료 · 시각과 무관(user · session · 목적만)', () => {
    expect(r0McMutationId(A, S1)).toBe(r0McMutationId(A, S1))
    expect(r0McMutationId(A, S1)).not.toBe(r0McMutationId(B, S1))
    expect(r0McMutationId(A, S1)).not.toBe(r0McMutationId(A, S2))
  })

  it('같은 요청 재전송 → 원래 영수증 · RPC 재호출 없음 · 재채점 없음', async () => {
    const db = new FakeDb()
    const { d } = deps(db)
    const first = await submitR0SingleMc(REQ, d)
    const again = await submitR0SingleMc(REQ, d)
    expect(db.rpcCalls).toHaveLength(1)
    expect(again).toEqual({ ...first, replayed: true })
    expect(db.rows).toHaveLength(1)
  })

  it.each([
    ['다른 선택', { ...REQ, choice: 1 }],
  ])('같은 시도 %s → conflict · 두 번째 기록 없음', async (_n, body) => {
    const db = new FakeDb()
    const { d } = deps(db)
    await submitR0SingleMc(REQ, d)
    expect((await submitR0SingleMc(body, d)).status).toBe('conflict')
    expect(db.rows).toHaveLength(1)
    expect(db.rows[0].is_correct).toBe(true)
  })

  it('같은 시도 · 다른 자료 개정(목록도 새 개정) → conflict', async () => {
    const db = new FakeDb()
    const { d } = deps(db)
    await submitR0SingleMc(REQ, d)
    const rev2 = { ...REV, rubric: 'r2' }
    const { d: d2 } = deps(db, { lookupManifest: async () => ({ ...ENTRY, revisions: rev2 }) })
    expect((await submitR0SingleMc({ ...REQ, revisions: rev2 }, d2)).status).toBe('conflict')
    expect(db.rows).toHaveLength(1)
  })
})

describe('경쟁 · 유실 · 재읽기', () => {
  it('동시 같은 선택 두 요청(serverNow 다름) → 하나의 불변 영수증으로 정리', async () => {
    const db = new FakeDb()
    let release!: () => void
    db.gate = new Promise((r) => (release = r))
    const { d } = deps(db)
    const p1 = submitR0SingleMc(REQ, d)
    const p2 = submitR0SingleMc(REQ, d)
    await new Promise((r) => setTimeout(r, 0))
    release()
    const [r1, r2] = await Promise.all([p1, p2])
    expect(db.rows).toHaveLength(1)
    expect(db.rpcCalls).toHaveLength(2)
    expect(r1.status).toBe('stored')
    expect(r2.status).toBe('stored')
    if (r1.status !== 'stored' || r2.status !== 'stored') throw new Error()
    expect(r1.receipt).toEqual(r2.receipt)
    expect(r1.receipt.answeredAt).toBe(db.rows[0].answered_at)
  })

  it('동시 서로 다른 첫 선택 → 먼저 들어간 것 유지 · 나머지 conflict', async () => {
    const db = new FakeDb()
    let release!: () => void
    db.gate = new Promise((r) => (release = r))
    const { d } = deps(db)
    const p1 = submitR0SingleMc(REQ, d)
    const p2 = submitR0SingleMc({ ...REQ, choice: 5 }, d)
    await new Promise((r) => setTimeout(r, 0))
    release()
    const [r1, r2] = await Promise.all([p1, p2])
    expect(db.rows).toHaveLength(1)
    expect(r1.status).toBe('stored')
    expect(r2.status).toBe('conflict')
    expect((db.rows[0].response as Row).choice).toBe(3)
  })

  it('다른 사용자 · 다른 세션의 결과는 돌려주지 않는다', async () => {
    const db = new FakeDb()
    await submitR0SingleMc(REQ, deps(db).d)
    const { d: dB } = deps(db, { verifiedUserId: async () => B })
    expect((await readR0SingleMcStatus({ attemptSessionId: S1 }, dB)).status).toBe('empty')
    expect((await readR0SingleMcStatus({ attemptSessionId: S2 }, deps(db).d)).status).toBe('empty')
    const h = await listR0SingleMcHistory(dB)
    expect(h).toEqual({ status: 'ok', receipts: [], malformed: 0 })
  })

  it('RPC 응답 유실(커밋 뒤 예외) → 상태 재읽기로 원래 결과 · 자동 재기록 없음', async () => {
    const db = new FakeDb()
    db.failRpc = 'throw-after-commit'
    const r = await submitR0SingleMc(REQ, deps(db).d)
    expect(r.status).toBe('stored')
    expect(db.rpcCalls).toHaveLength(1)
  })

  it('RPC 오류 · 행 없음 → unconfirmed(성공 아님) · 재시도 없음', async () => {
    const db = new FakeDb()
    db.failRpc = 'error'
    expect((await submitR0SingleMc(REQ, deps(db).d)).status).toBe('unconfirmed')
    expect(db.rpcCalls).toHaveLength(1)
  })

  it('제출 뒤 재읽기 실패 · 모양 깨짐 → unconfirmed · 저장됐다고 말하지 않음', async () => {
    const db = new FakeDb()
    const { d } = deps(db, {
      loadStore: () => {
        const s = createR0McStore(db.client())
        let n = 0
        return { ...s, readOwn: async (a) => (n++ === 0 ? s.readOwn(a) : Promise.reject(new Error('down'))) }
      },
    })
    expect((await submitR0SingleMc(REQ, d)).status).toBe('unconfirmed')
    const db2 = new FakeDb()
    const { d: d2 } = deps(db2, {
      loadStore: () => {
        const s = createR0McStore(db2.client())
        let n = 0
        return { ...s, readOwn: async (a) => (n++ === 0 ? null : { ...(await s.readOwn(a))!, response: { choice: 3 } }) }
      },
    })
    expect((await submitR0SingleMc(REQ, d2)).status).toBe('unconfirmed')
  })

  it('저장소 생성 실패 · 사전 읽기 실패 → unavailable · 쓰기 0', async () => {
    const db = new FakeDb()
    expect((await submitR0SingleMc(REQ, deps(db, { loadStore: () => { throw new Error('x') } }).d)).status).toBe('unavailable')
    db.failReads = true
    expect((await submitR0SingleMc(REQ, deps(db).d)).status).toBe('unavailable')
    expect(db.rpcCalls).toHaveLength(0)
  })
})

describe('F01 저장 당시 자료 해시 결속', () => {
  const H2 = 'k'.repeat(64)
  const withHash = (h: string) => async () => ({ ...ENTRY, contentHash: h })

  it('같은 이름표 · 같은 선택이어도 저장 해시 H1 ≠ 현재 H2 → 재전송은 conflict · 새 쓰기 0', async () => {
    const db = new FakeDb()
    await submitR0SingleMc(REQ, deps(db).d)
    const calls = db.rpcCalls.length
    const r = await submitR0SingleMc(REQ, deps(db, { lookupManifest: withHash(H2) }).d)
    expect(r).toEqual({ status: 'conflict' })
    expect(db.rpcCalls.length).toBe(calls)
    expect(db.rows).toHaveLength(1)
    expect(db.rows[0].content_hash).toBe(ENTRY.contentHash)
  })

  it('동시 경쟁: 다른 해시로 들어온 요청은 RPC conflict 뒤 재읽기로도 성공이 되지 않는다', async () => {
    const db = new FakeDb()
    let release!: () => void
    db.gate = new Promise((r) => (release = r))
    const p1 = submitR0SingleMc(REQ, deps(db).d)
    const p2 = submitR0SingleMc(REQ, deps(db, { lookupManifest: withHash(H2) }).d)
    await new Promise((r) => setTimeout(r, 0))
    release()
    const [r1, r2] = await Promise.all([p1, p2])
    expect(r1.status).toBe('stored')
    expect(r2).toEqual({ status: 'conflict' })
    expect(db.rows).toHaveLength(1)
    expect(db.rows[0].content_hash).toBe(ENTRY.contentHash)
  })

  it('대조: 같은 해시 H1 재전송은 원래 영수증 그대로', async () => {
    const db = new FakeDb()
    const first = await submitR0SingleMc(REQ, deps(db).d)
    const again = await submitR0SingleMc(REQ, deps(db, { lookupManifest: withHash(ENTRY.contentHash) }).d)
    expect(again).toEqual({ ...first, replayed: true })
    expect(db.rpcCalls).toHaveLength(1)
  })

  it('저장 해시가 없거나 깨진 행은 영수증이 아니다(재전송 conflict · 상태 mismatched)', async () => {
    const db = new FakeDb()
    await submitR0SingleMc(REQ, deps(db).d)
    db.rows[0].content_hash = null
    expect((await submitR0SingleMc(REQ, deps(db).d)).status).toBe('conflict')
    expect(await readR0SingleMcStatus({ attemptSessionId: S1 }, deps(db).d)).toEqual({ status: 'mismatched' })
  })

  it('상태 · 이력은 현재 목록이 H2 여도 저장된 H1 영수증을 그대로(재채점 없음)', async () => {
    const db = new FakeDb()
    const first = await submitR0SingleMc(REQ, deps(db).d)
    const d2 = deps(db, { lookupManifest: withHash(H2) }).d
    const st = await readR0SingleMcStatus({ attemptSessionId: S1 }, d2)
    const h = await listR0SingleMcHistory(d2)
    if (first.status !== 'stored') throw new Error()
    expect(st).toEqual({ status: 'stored', receipt: first.receipt })
    expect(h).toEqual({ status: 'ok', receipts: [first.receipt], malformed: 0 })
    expect(db.rows[0].content_hash).toBe(ENTRY.contentHash)
  })
})

describe('상태 · 이력 읽기', () => {
  it('상태 읽기는 쓰기 0 · empty / unavailable / mismatched / stored 를 구분', async () => {
    const db = new FakeDb()
    const { d } = deps(db)
    expect(await readR0SingleMcStatus({ attemptSessionId: S1 }, d)).toEqual({ status: 'empty' })
    await submitR0SingleMc(REQ, d)
    const before = db.rpcCalls.length
    expect((await readR0SingleMcStatus({ attemptSessionId: S1 }, d)).status).toBe('stored')
    expect(db.rpcCalls.length).toBe(before)
    db.malformRead = true
    expect(await readR0SingleMcStatus({ attemptSessionId: S1 }, d)).toEqual({ status: 'mismatched' })
    db.malformRead = false
    db.failReads = true
    expect(await readR0SingleMcStatus({ attemptSessionId: S1 }, d)).toEqual({ status: 'unavailable' })
    expect(await readR0SingleMcStatus({ attemptSessionId: S1, userId: B }, d)).toEqual({ status: 'invalid' })
    expect(await readR0SingleMcStatus({ attemptSessionId: S1 }, deps(db, { verifiedUserId: async () => null }).d)).toEqual({ status: 'signed_out' })
  })

  it('옛 영수증은 목록이 바뀐 뒤에도 원래 개정 · 시각 · 채점 그대로(재채점 없음)', async () => {
    const db = new FakeDb()
    const first = await submitR0SingleMc(REQ, deps(db).d)
    const changed = deps(db, { lookupManifest: async () => ({ ...ENTRY, key: 1, revisions: { ...REV, rubric: 'r9' }, qualification: { revision: 'q9', status: 'qualified' as const } }) }).d
    const h = await listR0SingleMcHistory(changed)
    if (first.status !== 'stored' || h.status !== 'ok') throw new Error()
    expect(h.receipts).toEqual([first.receipt])
    expect(h.receipts[0]).toMatchObject({ correct: true, qualificationRevision: 'q1', revisions: { rubric: 'r1' } })
  })

  it('이력: 깨진 행은 영수증이 아니라 malformed 로 센다 · 조회 실패는 unavailable', async () => {
    const db = new FakeDb()
    await submitR0SingleMc(REQ, deps(db).d)
    db.rows.push({ ...db.rows[0], client_mutation_id: 'other', response: { r0_mc: { schema: 'nope' } } })
    const h = await listR0SingleMcHistory(deps(db).d)
    expect(h).toMatchObject({ status: 'ok', malformed: 1 })
    db.failReads = true
    expect(await listR0SingleMcHistory(deps(db).d)).toEqual({ status: 'unavailable' })
  })
})

describe('번들 경계', () => {
  it('서버 · 저장소 모듈은 server-only 를 import 한다(검토자 키가 클라이언트로 못 간다)', () => {
    for (const f of ['r0-single-mc-server.ts', 'r0-single-mc-store.ts']) {
      const src = fs.readFileSync(path.resolve(__dirname, '..', f), 'utf8')
      expect(src).toMatch(/^import 'server-only'$/m)
    }
  })
  it('selectWriter · directWriter 로 넘어가지 않는다', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../r0-single-mc-store.ts'), 'utf8')
    expect(src).toMatch(/g2Writer\(db, \{ atomic: true \}\)/)
    expect(src.replace(/\/\/.*$/gm, '')).not.toMatch(/selectWriter|directWriter/)
  })
})
