// apps/web/src/app/api/admin/csat/j07-human-decision/route.test.ts
import { NextRequest, NextResponse } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { createJ07HumanDecisionPost, deniedHumanAccount, loadJ07Pack, type J07Db } from '@/lib/admin/j07-human-decision'

const mocks = vi.hoisted(() => ({ guard: vi.fn(), session: vi.fn() }))
vi.mock('@/lib/auth/require-admin-api', () => ({ requireAdminApi: mocks.guard }))
vi.mock('@/lib/supabase/server', () => ({ createClient: mocks.session }))
import { POST as ROUTE_POST } from './route'

const pack = loadJ07Pack()
if (!pack.ok) throw new Error(`pack: ${pack.reason}`)
const items = pack.items
const refs = items.map((s) => s.ref)

/** 테이블별 고정 행을 돌려주는 체인 목 + rpc 목 */
function fakeDb(o: { registered?: string[]; decisions?: Array<Record<string, string>>; rpc?: ReturnType<typeof vi.fn> } = {}) {
  const tables: Record<string, unknown[]> = {
    authored_item: (o.registered ?? refs).map((ref) => ({ ref })),
    content_human_decision: o.decisions ?? [],
    content_human_decision_revocation: [],
  }
  const rpc = o.rpc ?? vi.fn(async () => ({ data: 'dec-new', error: null }))
  const db = {
    from(t: string) {
      const q = { select: () => q, eq: () => q, in: () => q, then: (res: (v: unknown) => unknown) => res({ data: tables[t], error: null }) }
      return q
    },
    rpc,
  }
  return { db: db as unknown as J07Db, rpc }
}

const post = (b: unknown = { confirm: true }) =>
  new NextRequest('http://localhost/api/admin/csat/j07-human-decision', {
    method: 'POST',
    headers: { origin: 'http://localhost', 'content-type': 'application/json' },
    body: typeof b === 'string' ? b : JSON.stringify(b),
  })

const HUMAN = { id: 'human-1', email: 'owner@vocaflow.kr', role: 'admin' as const }
let current: ReturnType<typeof fakeDb>
const handler = (env: Record<string, string | undefined> = {}) =>
  createJ07HumanDecisionPost({ guard: mocks.guard, session: async () => current.db, env })

beforeEach(() => {
  vi.clearAllMocks()
  mocks.guard.mockResolvedValue(HUMAN)
  current = fakeDb()
})

describe('j07-human-decision route', () => {
  it('비관리자는 가드의 403 을 그대로 돌려주고 RPC 를 부르지 않는다', async () => {
    mocks.guard.mockResolvedValue(NextResponse.json({ error: 'Forbidden' }, { status: 403 }))
    mocks.session.mockResolvedValue(current.db)
    const r = await ROUTE_POST(post())
    expect(r.status).toBe(403)
    expect(current.rpc).not.toHaveBeenCalled()
  })

  it('거부 목록 uid · 개발 이메일 · 이메일 없음은 403 not_human_account', async () => {
    mocks.guard.mockResolvedValue({ ...HUMAN, id: 'DEV-UID' })
    const r1 = await handler({ J07_HUMAN_DENY_UIDS: 'x, dev-uid' })(post())
    expect(r1.status).toBe(403)
    expect((await r1.json()).reason).toBe('deny_listed_uid')
    mocks.guard.mockResolvedValue({ ...HUMAN, email: 'vfc-lcp-story-dev-reviewer@example.com' })
    expect((await handler()(post())).status).toBe(403)
    expect(deniedHumanAccount({ id: 'a', email: 'Reviewer@X.dev' }, { J07_HUMAN_DENY_EMAILS: 'reviewer@x.dev' })).toBe('deny_listed_email')
    expect(deniedHumanAccount({ id: 'a', email: null })).toBe('email_unknown')
    expect(current.rpc).not.toHaveBeenCalled()
  })

  it('실제 개발 계정 명명(vfc-story-*) · 예약 도메인도 dev_account_email — 사람 계정은 통과', () => {
    for (const email of ['vfc-story-reviewer@example.net', 'VFC-Story-Producer@Example.Org', 'someone@example.com', 'a@b.test', 'a@b.invalid', 'a@host.example']) {
      expect(deniedHumanAccount({ id: 'a', email }, {})).toBe('dev_account_email')
    }
    for (const email of ['owner@gmail.com', 'teacher@school.ac.kr', 'story@vocaflow.kr']) {
      expect(deniedHumanAccount({ id: 'a', email }, {})).toBeNull()
    }
  })

  it('확인 플래그가 없거나 다른 키가 있으면 400', async () => {
    for (const b of [{}, { confirm: false }, { confirm: 'true' }, { confirm: true, actor: 'x' }, [true], 'nope']) {
      expect((await handler()(post(b))).status).toBe(400)
    }
    expect(current.rpc).not.toHaveBeenCalled()
  })

  it('14건을 CLI 와 같은 인자(human-reviewed)로 기록하고, 이미 기록된 결정은 건너뛴다(재실행 안전)', async () => {
    const r = await handler()(post())
    expect(r.status).toBe(200)
    const body = await r.json()
    expect(body).toMatchObject({ status: 'ok', recorded: 14, skipped: 0, failed: 0 })
    expect(current.rpc).toHaveBeenCalledTimes(14)
    for (const [fn, args] of current.rpc.mock.calls) {
      expect(fn).toBe('content_human_decision_record')
      expect(args.p_attest).toBe('human-reviewed')
    }

    const s = items[0]
    current = fakeDb({ decisions: [{ id: 'dec-old', kind: 'rights', artifact_ref: s.ref, artifact_revision: s.revision, subject_hash: s.revision }] })
    const again = await (await handler()(post())).json()
    expect(again).toMatchObject({ recorded: 13, skipped: 1 })
    expect(again.results.find((x: { key: string }) => x.key === `rights:${s.ref}`)).toMatchObject({ status: 'skipped', id: 'dec-old' })
    expect(current.rpc).toHaveBeenCalledTimes(13)
  })

  it('RPC 오류는 502 partial 로 드러내고 뒤 결정은 시도하지 않는다', async () => {
    const rpc = vi.fn()
      .mockResolvedValueOnce({ data: 'd1', error: null })
      .mockResolvedValueOnce({ data: null, error: { message: 'revision mismatch' } })
    current = fakeDb({ rpc })
    const r = await handler()(post())
    expect(r.status).toBe(502)
    const body = await r.json()
    expect(body).toMatchObject({ status: 'partial', recorded: 1, failed: 13 })
    expect(body.results[1]).toMatchObject({ status: 'failed', error: 'revision mismatch' })
    expect(rpc).toHaveBeenCalledTimes(2)
  })

  it('미등록 문항 · 팩 SHA 불일치는 409, RPC 없음', async () => {
    current = fakeDb({ registered: refs.slice(1) })
    expect((await handler()(post())).status).toBe(409)
    const bad = createJ07HumanDecisionPost({ guard: mocks.guard, session: async () => current.db, env: {}, pack: () => loadJ07Pack(() => Buffer.from('{}')) })
    const r = await bad(post())
    expect(r.status).toBe(409)
    expect((await r.json()).error).toBe('pack_sha_mismatch')
    expect(current.rpc).not.toHaveBeenCalled()
  })
})
