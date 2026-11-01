// apps/web/src/lib/learner/__tests__/r0-single-mc-runtime.test.ts
//
// T-0375 개발 전용 런타임 조립 — 실제 목록 · 서버 · 저장소(createR0McStore → g2Writer atomic) · 봉투 · 사전 접촉 판독기를
//   가짜 Supabase 클라이언트 위에서 그대로 돌린다(대체 매퍼 없음). 가짜는 learning_attempt_submit 의 (user, mutation) 유일성 ·
//   payload 비교와 표 읽기 필터만 흉내 낸다. ⚠️ 실제 Auth · RLS · DB 는 실행하지 않는다.
import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'

import { lookupR0McManifest, r0McPublicDescriptor, type R0McManifestEntryShape } from '../r0-single-mc-material'
import {
  conservativeEligibility,
  loadR0SingleMc,
  readR0McStatusAction,
  submitR0McAction,
  type R0McRuntimeDeps,
  type R0McVerifiedUser,
} from '../r0-single-mc-runtime'
import { r0McMutationId } from '../r0-single-mc-server'

const A = '11111111-1111-4111-8111-111111111111'
const B = '22222222-2222-4222-8222-222222222222'
const ATT = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const MAT = 'r0-grass-main-01'
const ON = { R0_SINGLE_MC_DEV: '1', NODE_ENV: 'test' }

type Row = Record<string, unknown>
type Q = { table: string; eq: Array<[string, unknown]>; in: Array<[string, unknown]> }

class FakeDb {
  rows: Row[] = []
  rpc: Array<{ fn: string; args: Row }> = []
  queries: Q[] = []
  rpcMode: 'ok' | 'error' = 'ok'
  client(): SupabaseClient {
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const self = this
    return {
      async rpc(fn: string, args: Row) {
        self.rpc.push({ fn, args })
        if (fn !== 'learning_attempt_submit') return { data: null, error: { message: 'unexpected' } }
        if (self.rpcMode === 'error') return { data: null, error: { message: 'down' } }
        const prior = self.rows.find((r) => r.user_id === args.p_user && r.client_mutation_id === args.p_mutation)
        let outcome = 'inserted'
        if (prior) {
          outcome =
            JSON.stringify(prior.response) === JSON.stringify(args.p_response) && prior.answered_at === args.p_answered_at && prior.content_hash === args.p_content_hash
              ? 'duplicate'
              : 'conflict'
        } else {
          self.rows.push({
            user_id: args.p_user, client_mutation_id: args.p_mutation, item_ref: args.p_item_ref, task_key: args.p_task_key,
            content_hash: args.p_content_hash, phase: args.p_phase, help_level: args.p_help_level, is_correct: args.p_is_correct,
            answered_at: args.p_answered_at, synthetic: args.p_synthetic, application_id: args.p_application_id,
            response: structuredClone(args.p_response),
          })
        }
        return { data: [{ session_id: 's', attempt_id: 'a', outcome }], error: null }
      },
      from(table: string) {
        const q: Q = { table, eq: [], in: [] }
        self.queries.push(q)
        let limit = Infinity
        const pick = () => {
          const src = table === 'learning_task_attempts' ? self.rows : []
          const out = src.filter((r) => q.eq.every(([k, v]) => r[k] === v) && q.in.every(([k, v]) => (v as unknown[]).includes(r[k])))
          return out.slice(0, limit).map((r) => ({ ...r }))
        }
        const b = {
          select: () => b,
          eq: (k: string, v: unknown) => (q.eq.push([k, v]), b),
          in: (k: string, v: unknown) => (q.in.push([k, v]), b),
          order: () => b,
          limit: (n: number) => ((limit = n), Promise.resolve({ data: pick(), error: null })),
          maybeSingle: () => Promise.resolve({ data: pick()[0] ?? null, error: null }),
        }
        return b
      },
    } as unknown as SupabaseClient
  }
}

const qualified = async (id: string): Promise<R0McManifestEntryShape | null> => {
  const e = await lookupR0McManifest(id)
  // 테스트 전용 명시 덮어쓰기 — 런타임 목록은 HOLD 그대로
  return e ? { ...e, qualification: { ...e.qualification, status: 'qualified' } } : null
}

function mk(over: Partial<R0McRuntimeDeps> & { user?: R0McVerifiedUser | null | 'throw' } = {}) {
  const db = new FakeDb()
  const n = { getUser: 0, session: 0, service: 0, manifest: 0, eligibility: 0 }
  const user = over.user === undefined ? { id: A, email: 'learner@school.kr' } : over.user
  const deps: R0McRuntimeDeps = {
    env: ON,
    getUser: async () => {
      n.getUser++
      if (user === 'throw') throw new Error('auth')
      return user
    },
    sessionDb: () => (n.session++, db.client()),
    serviceDb: () => (n.service++, db.client()),
    lookupManifest: async (id) => (n.manifest++, lookupR0McManifest(id)),
    descriptor: r0McPublicDescriptor,
    eligibility: async (a) => (n.eligibility++, conservativeEligibility({ ...a, getUser: deps.getUser })),
    now: (() => {
      let t = Date.parse('2026-11-02T00:00:00.000Z')
      return () => new Date((t += 1000)).toISOString()
    })(),
    ...over,
  }
  return { deps, db, n }
}

async function revisionsOf(id = MAT) {
  return (await lookupR0McManifest(id))!.revisions
}

/** 테스트 전용: qualified + eligible 로 실제 경로를 한 번 저장해 둔다(런타임 기본값은 이 경로에 못 간다) */
async function seedStored(db: FakeDb, userId = A, choice = 2) {
  const d: R0McRuntimeDeps = {
    ...mk().deps,
    getUser: async () => ({ id: userId, email: 'learner@school.kr' }),
    sessionDb: () => db.client(),
    serviceDb: () => db.client(),
    lookupManifest: qualified,
    eligibility: async () => 'eligible',
  }
  return submitR0McAction(userId, { attemptSessionId: ATT, materialId: MAT, revisions: await revisionsOf(), choice }, d)
}

describe('관문 · 매개변수 — 의존성 0', () => {
  it.each([
    ['꺼짐(unset)', {}],
    ['0', { R0_SINGLE_MC_DEV: '0' }],
    ['production', { R0_SINGLE_MC_DEV: '1', NODE_ENV: 'production' }],
  ])('%s → off · 인증 · 저장소 · 목록 0', async (_n, env) => {
    const { deps, n } = mk({ env })
    expect(await loadR0SingleMc({ material: MAT, attempt: ATT }, deps)).toEqual({ state: 'off' })
    expect(await readR0McStatusAction(A, { attemptSessionId: ATT }, deps)).toEqual({ status: 'off' })
    expect(await submitR0McAction(A, {}, deps)).toEqual({ status: 'off' })
    expect(n).toEqual({ getUser: 0, session: 0, service: 0, manifest: 0, eligibility: 0 })
  })

  it.each([
    ['배열 material', { material: [MAT, MAT], attempt: ATT }],
    ['모르는 material', { material: 'nope', attempt: ATT }],
    ['대문자 uuid', { material: MAT, attempt: ATT.toUpperCase() }],
    ['배열 attempt', { material: MAT, attempt: [ATT] }],
    ['uuid 아님', { material: MAT, attempt: 'x' }],
  ])('%s → invalid · 의존성 0', async (_n, p) => {
    const { deps, n } = mk()
    expect(await loadR0SingleMc(p, deps)).toEqual({ state: 'invalid' })
    expect(n.getUser + n.session + n.service + n.manifest).toBe(0)
  })

  it('attempt 없음 → 준비 상태(uuid 를 만들지 않는다) · 현재 HOLD', async () => {
    const { deps, n } = mk()
    expect(await loadR0SingleMc({ material: MAT }, deps)).toEqual({ state: 'hold', ownerId: A, attemptId: null, materialId: MAT })
    expect(n.service).toBe(0)
  })
})

describe('인증', () => {
  it('비로그인 → signed_out · 인증 실패 → unavailable · 표 읽기 0', async () => {
    const a = mk({ user: null })
    expect(await loadR0SingleMc({ material: MAT, attempt: ATT }, a.deps)).toEqual({ state: 'signed_out' })
    expect(a.db.queries).toHaveLength(0)
    const b = mk({ user: 'throw' })
    expect((await loadR0SingleMc({ material: MAT, attempt: ATT }, b.deps)).state).toBe('unavailable')
    expect(await submitR0McAction(A, { attemptSessionId: ATT, materialId: MAT, revisions: await revisionsOf(), choice: 2 }, b.deps)).toEqual({ status: 'unavailable' })
    expect(b.db.queries).toHaveLength(0)
  })

  it('위조 기대 주인 A + 새 사용자 B → 읽기 · 쓰기 0', async () => {
    const { deps, db, n } = mk({ user: { id: B } })
    const dto = { attemptSessionId: ATT, materialId: MAT, revisions: await revisionsOf(), choice: 2 }
    expect(await readR0McStatusAction(A, { attemptSessionId: ATT }, deps)).toEqual({ status: 'signed_out' })
    expect(await submitR0McAction(A, dto, deps)).toEqual({ status: 'signed_out' })
    expect(db.queries).toHaveLength(0)
    expect(db.rpc).toHaveLength(0)
    expect(n.session + n.service + n.manifest).toBe(0)
  })

  it('유효한 기대 주인 + 잘못된 DTO → invalid · getUser 포함 의존성 0(읽기 · 제출 모두)', async () => {
    const rev = await revisionsOf()
    const good = { attemptSessionId: ATT, materialId: MAT, revisions: rev, choice: 2 }
    const reads: unknown[] = [null, [], [{ attemptSessionId: ATT }], { attemptSessionId: 'x' }, { attemptSessionId: ATT.toUpperCase() }, { attemptSessionId: ATT, extra: 1 }, {}]
    const submits: unknown[] = [
      null, [], [good], { ...good, attemptSessionId: 'x' }, { ...good, attemptSessionId: ATT.toUpperCase() },
      { ...good, userId: A }, { ...good, correct: true }, { ...good, choice: 6 }, { ...good, revisions: { ...rev, extra: 'x' } },
    ]
    for (const dto of reads) {
      const { deps, n, db } = mk()
      expect(await readR0McStatusAction(A, dto, deps)).toEqual({ status: 'invalid' })
      expect(n).toEqual({ getUser: 0, session: 0, service: 0, manifest: 0, eligibility: 0 })
      expect(db.queries.length + db.rpc.length).toBe(0)
    }
    for (const dto of submits) {
      const { deps, n, db } = mk()
      expect(await submitR0McAction(A, dto, deps)).toEqual({ status: 'invalid' })
      expect(n).toEqual({ getUser: 0, session: 0, service: 0, manifest: 0, eligibility: 0 })
      expect(db.queries.length + db.rpc.length).toBe(0)
    }
  })

  it('기대 주인이 uuid 가 아니면 invalid · 인증 전에 막힘', async () => {
    const { deps, n } = mk()
    expect(await readR0McStatusAction('A', { attemptSessionId: ATT }, deps)).toEqual({ status: 'invalid' })
    expect(n.getUser).toBe(0)
  })
})

describe('현재 HOLD · 보수 자격 — 쓰기 클라이언트 0', () => {
  it('현재 목록(HOLD) — 로드 hold · 제출 blocked · 서비스 클라이언트 0 · RPC 0', async () => {
    const { deps, db, n } = mk()
    expect((await loadR0SingleMc({ material: MAT, attempt: ATT }, deps)).state).toBe('hold')
    const r = await submitR0McAction(A, { attemptSessionId: ATT, materialId: MAT, revisions: await revisionsOf(), choice: 2 }, deps)
    expect(r).toEqual({ status: 'blocked' })
    expect(n.service).toBe(0)
    expect(db.rpc).toHaveLength(0)
  })

  it('자격만 qualified 로 덮어써도 사람 자격 unknown → 로드 unknown · 제출 blocked · 서비스 0', async () => {
    const { deps, db, n } = mk({ lookupManifest: qualified })
    expect((await loadR0SingleMc({ material: MAT, attempt: ATT }, deps)).state).toBe('unknown')
    expect(await submitR0McAction(A, { attemptSessionId: ATT, materialId: MAT, revisions: await revisionsOf(), choice: 2 }, deps)).toEqual({ status: 'blocked' })
    expect(n.service).toBe(0)
    expect(db.rpc).toHaveLength(0)
    // 사전 접촉 판독은 세션 클라이언트 · 본인 필터로만
    const contact = db.queries.filter((q) => ['texts', 'csat_item_attempts', 'learning_sessions'].includes(q.table))
    expect(contact.length).toBeGreaterThan(0)
    expect(contact.every((q) => q.eq.some(([k, v]) => k === 'user_id' && v === A))).toBe(true)
  })

  it('사전 접촉 근거(이전 R0 시도) → 로드 hold(ineligible)', async () => {
    const { deps, db } = mk({ lookupManifest: qualified })
    db.rows.push({ user_id: A, item_ref: `r0.single-mc:${MAT}`, client_mutation_id: null })
    expect((await loadR0SingleMc({ material: MAT }, deps)).state).toBe('hold')
  })
})

describe('실제 조립 — 상태 · 봉투 · 저장 영수증', () => {
  it('저장된 자기 행 → stored(최소 봉투 · 결속/해시) · 지문 · 선택지 · 서술 없음 · 쓰기 0', async () => {
    const { deps, db } = mk()
    expect((await seedStored(db)).status).toBe('stored')
    const rpcBefore = db.rpc.length
    const r = await loadR0SingleMc({ material: MAT, attempt: ATT }, deps)
    expect(r.state).toBe('stored')
    if (r.state !== 'stored') throw new Error()
    const m = (await lookupR0McManifest(MAT))!
    expect(r.binding).toEqual({
      materialId: MAT, draftId: m.revisions.draft, sourceId: m.revisions.source, excerptId: m.revisions.excerpt,
      promptVersion: m.revisions.prompt, rubricRevision: m.revisions.rubric, qualificationRevision: m.qualification.revision, contentHash: m.contentHash,
    })
    expect(r.envelope.receipt).toMatchObject({ choice: 2, attemptSessionId: ATT, phase: 'practice' })
    expect(r).not.toHaveProperty('descriptor')
    const s = JSON.stringify(r)
    const d = r0McPublicDescriptor(MAT)!
    for (const leak of [d.passage, d.choices[0], 'client_mutation_id', r0McMutationId(A, ATT), 'learner@school.kr', '"key"', 'response']) {
      expect(s).not.toContain(leak)
    }
    expect(db.rpc.length).toBe(rpcBefore)
    // 상태 읽기는 본인 user_id + 정확한 mutation id 필터
    const own = db.queries.filter((q) => q.table === 'learning_task_attempts' && q.eq.some(([k]) => k === 'client_mutation_id'))
    expect(own.every((q) => q.eq.some(([k, v]) => k === 'user_id' && v === A) && q.eq.some(([k, v]) => k === 'client_mutation_id' && v === r0McMutationId(A, ATT)))).toBe(true)
  })

  it('저장 행 + 재제출 · 새로고침 → 추가 제출 0', async () => {
    const { deps, db } = mk()
    await seedStored(db)
    const before = db.rpc.length
    await loadR0SingleMc({ material: MAT, attempt: ATT }, deps)
    await loadR0SingleMc({ material: MAT, attempt: ATT }, deps)
    const again = await submitR0McAction(A, { attemptSessionId: ATT, materialId: MAT, revisions: await revisionsOf(), choice: 2 }, deps)
    expect(again.status).toBe('blocked') // 현재 HOLD — 다시 쓰지 않는다
    expect(db.rpc.length).toBe(before)
    expect(await readR0McStatusAction(A, { attemptSessionId: ATT }, deps)).toMatchObject({ status: 'stored' })
    expect(db.rpc.length).toBe(before)
  })

  it.each([
    ['저장 해시 다름', (db: FakeDb) => void (db.rows[0].content_hash = 'f'.repeat(64)), {}],
    ['다른 자료로 같은 시도 요청', () => {}, { material: 'r0-spread-main-01' }],
    [
      '목록 개정이 바뀜',
      () => {},
      { lookupManifest: async (id: string) => { const e = (await lookupR0McManifest(id))!; return { ...e, revisions: { ...e.revisions, rubric: 'r9' } } } },
    ],
  ] as const)('%s → mismatched(닫힘) · 재채점 · 덮어쓰기 없음', async (_n, mutate, over) => {
    const base = mk()
    await seedStored(base.db)
    mutate(base.db)
    const { material, ...rest } = over as { material?: string } & Partial<R0McRuntimeDeps>
    const deps = { ...base.deps, ...rest }
    const r = await loadR0SingleMc({ material: material ?? MAT, attempt: ATT }, deps)
    expect(r.state).toBe('mismatched')
    expect(r).not.toHaveProperty('descriptor')
    expect(base.db.rows).toHaveLength(1)
  })

  it('불확실한 쓰기(RPC 오류) → unconfirmed · 재시도 없음 · 이후 상태 읽기만', async () => {
    const db = new FakeDb()
    db.rpcMode = 'error'
    const { deps } = mk({ sessionDb: () => db.client(), serviceDb: () => db.client(), lookupManifest: qualified, eligibility: async () => 'eligible' })
    const r = await submitR0McAction(A, { attemptSessionId: ATT, materialId: MAT, revisions: await revisionsOf(), choice: 2 }, deps)
    expect(r).toEqual({ status: 'unconfirmed' })
    expect(db.rpc).toHaveLength(1)
    expect(await readR0McStatusAction(A, { attemptSessionId: ATT }, deps)).toEqual({ status: 'empty' })
    expect(db.rpc).toHaveLength(1)
  })

  it('합성 계정 표시는 새로 확인한 계정에서만', async () => {
    for (const [email, expected] of [['bot@example.com', true], ['learner@school.kr', false]] as const) {
      const db = new FakeDb()
      const { deps } = mk({
        user: { id: A, email },
        sessionDb: () => db.client(),
        serviceDb: () => db.client(),
        lookupManifest: qualified,
        eligibility: async () => 'eligible',
      })
      await submitR0McAction(A, { attemptSessionId: ATT, materialId: MAT, revisions: await revisionsOf(), choice: 2, synthetic: false } as never, deps)
      expect(db.rpc).toHaveLength(0) // 닫힌 네 키 밖(synthetic) → invalid, 쓰기 0
      await submitR0McAction(A, { attemptSessionId: ATT, materialId: MAT, revisions: await revisionsOf(), choice: 2 }, deps)
      expect(db.rpc[0].args.p_synthetic).toBe(expected)
    }
  })

  it('준비된 ready 는 주입된 qualified + eligible 에서만 · 서술은 키 없음', async () => {
    const { deps } = mk({ lookupManifest: qualified, eligibility: async () => 'eligible' })
    const r = await loadR0SingleMc({ material: MAT }, deps)
    expect(r.state).toBe('ready')
    expect(JSON.stringify(r)).not.toMatch(/"key"|rubric_key|explanation/)
  })
})

describe('실제 액션 진입(기본 env) — OFF 이면 클라이언트 0', () => {
  it('R0_SINGLE_MC_DEV 미설정 → off · 세션/서비스 클라이언트 미생성', async () => {
    const { vi } = await import('vitest')
    const created = { session: 0 }
    vi.doMock('@/lib/supabase/server', () => ({ createClient: () => (created.session++, {}) }))
    const actions = await import('../r0-single-mc-actions')
    expect(process.env.R0_SINGLE_MC_DEV).toBeUndefined()
    expect(await actions.readR0McStatus(A, { attemptSessionId: ATT })).toEqual({ status: 'off' })
    expect(await actions.submitR0Mc(A, { attemptSessionId: ATT })).toEqual({ status: 'off' })
    expect(created.session).toBe(0)
    vi.doUnmock('@/lib/supabase/server')
  })
})
