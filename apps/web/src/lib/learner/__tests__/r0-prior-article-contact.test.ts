// apps/web/src/lib/learner/__tests__/r0-prior-article-contact.test.ts
//
// T-0369 사전 기사 접촉 판독기 — 순수 · 좁은 통합 픽스처. 가짜 Supabase 쿼리 빌더가 표 · 필터 · 호출을 기록해
//   인증 먼저 · 본인 필터 · 기사 UUID(개인 texts.id 아님) · 정확한 ref 대응 · 빈 목록 무조회 · RPC 미사용을 단언한다.
//   ⚠️ 실제 Auth · RLS · DB 커버리지는 증명하지 않는다.
import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'

import { resolvePriorArticleContact, validatePriorContactInput, type PriorContactInput } from '../r0-prior-article-contact'

const U = '11111111-1111-4111-8111-111111111111'
const ART = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const IT1 = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const IT2 = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'
const MUT = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd'
const SES = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'
const R0 = 'r0.single-mc:fixture-mc-1'

type Q = { table: string; select: string; eq: Array<[string, unknown]>; in: Array<[string, unknown[]]>; limit: number | null }
type Answer = { data: unknown; error: unknown } | 'throw'

class FakeClient {
  queries: Q[] = []
  rpcCalls = 0
  log: string[] = []
  constructor(private answer: (q: Q) => Answer) {}
  client(): SupabaseClient {
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const self = this
    return {
      rpc() {
        self.rpcCalls += 1
        return Promise.resolve({ data: null, error: { message: 'no rpc' } })
      },
      from(table: string) {
        self.log.push(`from:${table}`)
        const q: Q = { table, select: '', eq: [], in: [], limit: null }
        self.queries.push(q)
        const b = {
          select: (s: string) => ((q.select = s), b),
          eq: (k: string, v: unknown) => (q.eq.push([k, v]), b),
          in: (k: string, v: unknown[]) => (q.in.push([k, v]), b),
          limit: (n: number) => {
            q.limit = n
            const a = self.answer(q)
            return a === 'throw' ? Promise.reject(new Error('net')) : Promise.resolve(a)
          },
        }
        return b
      },
    } as unknown as SupabaseClient
  }
}

const none = { data: [], error: null }
const ROW = '12121212-1212-4121-8121-121212121212'
const one = (row: Record<string, unknown> = { id: ROW }) => ({ data: [row], error: null })
/** 표에 맞는 유효 id 행 — 노출 원장 id 는 bigint */
const idRow = (q: Q) => one({ id: q.table === 'learning_exposures' ? 42 : ROW })

function run(input: PriorContactInput, answer: (q: Q) => Answer, user: () => Promise<string | null> = async () => U) {
  const fc = new FakeClient(answer)
  const order: string[] = []
  const verifiedUserId = async () => {
    order.push('auth')
    return user()
  }
  const p = resolvePriorArticleContact(input, {
    verifiedUserId,
    client: new Proxy(fc.client(), {
      get(t, k) {
        if (k === 'from') order.push('read')
        return Reflect.get(t, k)
      },
    }),
  })
  return p.then((r) => ({ r, fc, order }))
}

const FULL: PriorContactInput = { articleId: ART, linkedItemIds: [IT1, IT2], exposureRefs: ['csat-x-1'], r0TaskRefs: [R0] }
const BARE: PriorContactInput = { articleId: ART, linkedItemIds: [], exposureRefs: [], r0TaskRefs: [] }

describe('입력 검증 — 신뢰 목록만 · 별칭 없음', () => {
  it.each([
    ['기사 uuid 아님', { ...BARE, articleId: 'article:x' }],
    ['문항 uuid 아님', { ...BARE, linkedItemIds: ['x'] }],
    ['R0 ref 이름공간 밖', { ...BARE, r0TaskRefs: ['fixture-mc-1'] }],
    ['R0 ref 다른 접두', { ...BARE, r0TaskRefs: ['r0.mc:fixture'] }],
    ['노출 ref 공백', { ...BARE, exposureRefs: ['a b'] }],
    ['노출 ref 120 초과', { ...BARE, exposureRefs: ['x'.repeat(121)] }],
    ['목록 50 초과', { ...BARE, exposureRefs: Array.from({ length: 51 }, (_, i) => `r${i}`) }],
    ['현재 시도 id 깨짐', { ...BARE, current: { clientMutationId: 'x', clientSessionId: SES } }],
  ])('%s → unknown(invalid_input) · 인증 · 조회 0', async (_n, input) => {
    const { r, fc, order } = await run(input as PriorContactInput, () => none)
    expect(r).toEqual({ status: 'unknown', causes: ['invalid_input'] })
    expect(order).toEqual([])
    expect(fc.queries).toHaveLength(0)
  })
  it('호출자 userId 를 받을 자리가 없다 · 중복은 접는다', () => {
    const v = validatePriorContactInput({ ...BARE, linkedItemIds: [IT1, IT1] })
    expect(v?.items).toEqual([IT1])
    expect(Object.keys(v!)).not.toContain('userId')
  })
})

describe('인증 · 본인 필터 · 정확한 대응', () => {
  it('비로그인 → signed_out · 인증 오류 → unavailable · 표 읽기 0', async () => {
    const a = await run(FULL, () => one(), async () => null)
    expect(a.r).toEqual({ status: 'signed_out' })
    expect(a.fc.queries).toHaveLength(0)
    const b = await run(FULL, () => one(), async () => {
      throw new Error('x')
    })
    expect(b.r).toEqual({ status: 'unavailable' })
    expect(b.fc.queries).toHaveLength(0)
  })

  it('인증이 모든 읽기보다 먼저 · 모든 조회에 본인 user_id · 정답 RPC 없음 · 채널당 한 번', async () => {
    const { fc, order } = await run(FULL, () => none)
    expect(order[0]).toBe('auth')
    expect(order.slice(1).every((o) => o === 'read')).toBe(true)
    expect(fc.rpcCalls).toBe(0)
    expect(fc.queries).toHaveLength(6)
    for (const q of fc.queries) {
      expect(q.eq).toContainEqual(['user_id', U])
      expect(q.limit).not.toBeNull()
      expect(q.select).not.toMatch(/answer|key|body|content|response|\*/)
    }
  })

  it('기사 UUID 는 texts 마커와 csat_item_attempts.text_id 로 — 개인 texts.id 로 쓰지 않는다', async () => {
    const { fc } = await run(FULL, () => none)
    const texts = fc.queries.find((q) => q.table === 'texts')!
    expect(texts.eq).toContainEqual(['source_url', `article:${ART}`])
    expect(texts.eq.map(([k]) => k)).not.toContain('id')
    const byArticle = fc.queries.find((q) => q.table === 'csat_item_attempts' && q.eq.some(([k]) => k === 'text_id'))!
    expect(byArticle.eq).toContainEqual(['text_id', ART])
    const byItems = fc.queries.find((q) => q.table === 'csat_item_attempts' && q.in.length > 0)!
    expect(byItems.in).toEqual([['dcp_item_id', [IT1, IT2]]])
    expect(fc.queries.find((q) => q.table === 'learning_exposures')!.in).toEqual([['item_ref', ['csat-x-1']]])
    expect(fc.queries.find((q) => q.table === 'learning_task_attempts')!.in).toEqual([['item_ref', [R0]]])
    expect(fc.queries.find((q) => q.table === 'learning_sessions')!.in).toEqual([['item_ref', [R0]]])
  })

  it('빈 ref 목록은 넓은 조회를 만들지 않는다(문항 · 노출 · R0 표 무조회)', async () => {
    const { fc } = await run(BARE, () => none)
    expect(fc.queries.map((q) => q.table).sort()).toEqual(['csat_item_attempts', 'texts'])
    expect(fc.queries.every((q) => q.in.length === 0)).toBe(true)
  })
})

describe('판정 — 근거는 not_cleared, 근거 없음 · 오류는 unknown', () => {
  it('본인 사본만 있음 → not_cleared(prior_material_available) — 읽었다는 주장 아님', async () => {
    const { r } = await run(BARE, (q) => (q.table === 'texts' ? one() : none))
    expect(r).toEqual({ status: 'not_cleared', reasons: ['prior_material_available'], coverage: 'complete' })
    expect(JSON.stringify(r)).not.toMatch(/read|complete[d]?_reading|seen/)
  })

  it.each([
    ['기사 시도(text_id)', (q: Q) => q.table === 'csat_item_attempts' && q.eq.some(([k]) => k === 'text_id'), 'prior_article_item_attempt'],
    ['연결 문항 시도', (q: Q) => q.table === 'csat_item_attempts' && q.in.length > 0, 'prior_article_item_attempt'],
    ['노출(정답 · 힌트)', (q: Q) => q.table === 'learning_exposures', 'prior_exposure_record'],
  ] as const)('%s → not_cleared', async (_n, hit, reason) => {
    const { r } = await run(FULL, (q) => (hit(q) ? idRow(q) : none))
    expect(r).toEqual({ status: 'not_cleared', reasons: [reason], coverage: 'complete' })
  })

  it('근거 없음(모든 조회 완료) → unknown(no_positive_evidence) — eligible/unseen 아님', async () => {
    const { r } = await run(FULL, () => none)
    expect(r).toEqual({ status: 'unknown', causes: ['no_positive_evidence'] })
    expect(JSON.stringify(r)).not.toMatch(/eligible|unseen|none_verified/)
  })

  it.each([
    ['오류', { data: null, error: { message: 'x' } }, 'query_error'],
    ['예외', 'throw' as const, 'query_error'],
    ['data null(수 없음 → 0 으로 보지 않음)', { data: null, error: null }, 'malformed_response'],
    ['배열 아님', { data: { count: 0 }, error: null }, 'malformed_response'],
  ] as const)('근거 없음 + 한 채널 %s → unknown', async (_n, bad, cause) => {
    const { r } = await run(FULL, (q) => (q.table === 'learning_exposures' ? (bad as Answer) : none))
    expect(r).toEqual({ status: 'unknown', causes: [cause] })
  })

  it('근거 + 다른 조회 오류 → not_cleared · coverage partial', async () => {
    const { r } = await run(FULL, (q) => (q.table === 'texts' ? one() : q.table === 'learning_exposures' ? 'throw' : none))
    expect(r).toEqual({ status: 'not_cleared', reasons: ['prior_material_available'], coverage: 'partial' })
  })
})

describe('현재 시도 제외 · NULL 옛 행 · 삭제 세션', () => {
  const CUR = { ...FULL, current: { clientMutationId: MUT, clientSessionId: SES } }

  it('현재 시도 · 현재 세션 행만 있으면 근거가 아니다', async () => {
    const { r } = await run(CUR, (q) =>
      q.table === 'learning_task_attempts' ? one({ client_mutation_id: MUT }) : q.table === 'learning_sessions' ? one({ client_session_id: SES }) : none,
    )
    expect(r).toEqual({ status: 'unknown', causes: ['no_positive_evidence'] })
  })

  it('client_mutation_id NULL 옛 행은 현재 시도가 있어도 접촉으로 남는다', async () => {
    const { r } = await run(CUR, (q) =>
      q.table === 'learning_task_attempts' ? { data: [{ client_mutation_id: MUT }, { client_mutation_id: null }], error: null } : none,
    )
    expect(r).toEqual({ status: 'not_cleared', reasons: ['prior_r0_attempt'], coverage: 'complete' })
  })

  it('다른 이전 시도 · 다른 세션(삭제 표시 포함 — deleted_at 으로 거르지 않음)은 숨기지 않는다', async () => {
    const { r, fc } = await run(CUR, (q) =>
      q.table === 'learning_task_attempts'
        ? one({ client_mutation_id: 'ffffffff-ffff-4fff-8fff-ffffffffffff' })
        : q.table === 'learning_sessions'
          ? one({ client_session_id: '99999999-9999-4999-8999-999999999999' })
          : none,
    )
    expect(r).toEqual({ status: 'not_cleared', reasons: ['prior_r0_attempt', 'prior_r0_session'], coverage: 'complete' })
    expect(fc.queries.find((q) => q.table === 'learning_sessions')!.eq.map(([k]) => k)).not.toContain('deleted_at')
  })

  it('첫 제출 전(current 없음) → R0 행은 모두 접촉', async () => {
    const { r } = await run(FULL, (q) => (q.table === 'learning_task_attempts' ? one({ client_mutation_id: MUT }) : none))
    expect(r).toEqual({ status: 'not_cleared', reasons: ['prior_r0_attempt'], coverage: 'complete' })
  })

  it('창이 현재 행으로만 가득 참 → 잘림 → unknown(truncated)', async () => {
    const { r } = await run(CUR, (q) =>
      q.table === 'learning_sessions' ? { data: Array.from({ length: 5 }, () => ({ client_session_id: SES })), error: null } : none,
    )
    expect(r).toEqual({ status: 'unknown', causes: ['truncated'] })
  })

  it('제외 필드가 없는 행 → malformed(unknown) · 추측하지 않는다', async () => {
    const { r } = await run(CUR, (q) => (q.table === 'learning_task_attempts' ? one({ id: 1 }) : none))
    expect(r).toEqual({ status: 'unknown', causes: ['malformed_response'] })
  })
})

describe('잘못된 원소는 근거가 아니다(unknown) · 다른 채널의 유효 근거는 유지(partial)', () => {
  it('존재 채널 [null] · [{}] · 잘못된 id → unknown(malformed)', async () => {
    for (const bad of [{ data: [null], error: null }, { data: [{}], error: null }, { data: [{ id: 'x' }], error: null }]) {
      const { r } = await run(BARE, (q) => (q.table === 'texts' ? bad : none))
      expect(r).toEqual({ status: 'unknown', causes: ['malformed_response'] })
    }
    const { r } = await run(FULL, (q) => (q.table === 'learning_exposures' ? one({ id: ROW }) : none))
    expect(r).toEqual({ status: 'unknown', causes: ['malformed_response'] })
  })

  it('제외 채널 undefined · 객체 · 세션 NULL → unknown(malformed) — 접촉으로 세지 않는다', async () => {
    const CUR = { ...FULL, current: { clientMutationId: MUT, clientSessionId: SES } }
    for (const [table, row] of [
      ['learning_task_attempts', { client_mutation_id: undefined }],
      ['learning_task_attempts', { client_mutation_id: { id: MUT } }],
      ['learning_sessions', { client_session_id: null }],
    ] as const) {
      const { r } = await run(CUR, (q) => (q.table === table ? one(row) : none))
      expect(r, `${table} ${JSON.stringify(row)}`).toEqual({ status: 'unknown', causes: ['malformed_response'] })
    }
  })

  it('같은 채널 안 유효 NULL 옛 행 + undefined 행 → 근거 유지 · not_cleared · partial', async () => {
    const CUR = { ...FULL, current: { clientMutationId: MUT, clientSessionId: SES } }
    const { r } = await run(CUR, (q) =>
      q.table === 'learning_task_attempts' ? { data: [{ client_mutation_id: null }, { client_mutation_id: undefined }], error: null } : none,
    )
    expect(r).toEqual({ status: 'not_cleared', reasons: ['prior_r0_attempt'], coverage: 'partial' })
  })

  it('한 채널이 잘못된 원소여도 다른 채널의 유효 근거는 not_cleared · partial', async () => {
    const { r } = await run(FULL, (q) =>
      q.table === 'texts' ? one({ id: ROW }) : q.table === 'learning_sessions' ? { data: [{}], error: null } : none,
    )
    expect(r).toEqual({ status: 'not_cleared', reasons: ['prior_material_available'], coverage: 'partial' })
  })
})

describe('최소 출력', () => {
  it('결과에 user id · 기사 id · 문항 id · ref · 시도 id 가 없다', async () => {
    const OTHER = '99999999-9999-4999-8999-999999999999'
    const { r } = await run({ ...FULL, current: { clientMutationId: MUT, clientSessionId: SES } }, (q) =>
      q.table === 'learning_task_attempts'
        ? one({ client_mutation_id: null })
        : q.table === 'learning_sessions'
          ? one({ client_session_id: OTHER })
          : idRow(q),
    )
    expect(r.status).toBe('not_cleared')
    const s = JSON.stringify(r)
    for (const raw of [U, ART, IT1, IT2, MUT, SES, R0, 'csat-x-1', ROW, OTHER, '42']) expect(s).not.toContain(raw)
  })
})
