// apps/web/src/lib/csat/diagnosis/__tests__/synthetic-context.test.ts
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextResponse } from 'next/server'

const st = vi.hoisted(() => ({ user: { id: 'verified-user', email: 'qa@school.invalid', app_metadata: {} as Record<string, unknown>, user_metadata: {} as Record<string, unknown> } as null | { id: string; email: string; app_metadata: Record<string, unknown>; user_metadata: Record<string, unknown> }, calls: [] as Array<{ name: string; args: Record<string, unknown> }>, authReads: 0, adminCreates: 0, held: false, rpcError: false }))
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ auth: { getUser: async () => { st.authReads++; return { data: { user: st.user }, error: null } } } }) }))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => {
  st.adminCreates++
  return { rpc: async (name: string, args: Record<string, unknown>) => { st.calls.push({ name, args }); return { data: st.rpcError ? null : name === 'learning_session_apply' ? [{ outcome: 'applied' }] : 77, error: st.rpcError ? { code: '42501', message: 'controlled failure' } : null } } }
} }))
vi.mock('@/lib/csat/diagnosis/server', () => ({ SubmissionError: class extends Error {} }))
vi.mock('@/lib/csat/embargo-gate', () => ({ canRevealItem: async () => !st.held, revealHeldResponse: () => NextResponse.json({ held: 'exam_embargo' }, { status: 423, headers: { 'cache-control': 'no-store' } }) }))
vi.mock('@/lib/csat/learner', () => ({ loadCsatItemExplain: async () => ({ item: { id: '2023#30', analysis_version: 4, type_id: null }, error: null, held: false }) }))
vi.mock('@/lib/csat/judgment-reveal', () => ({ loadTheaterAnswer: async () => ({ reveal: { gate: { answer: 1 } } }) }))
vi.mock('@/lib/csat/judgment/server', () => ({ loadJudgmentReveal: async () => null }))

import { learnerContext } from '../route-helpers'
import { POST as reveal } from '@/app/api/csat/item/[slug]/reveal/route'
import { POST as judgment } from '@/app/api/csat/item/[slug]/judgment/route'

const params = { params: Promise.resolve({ slug: '2023-30' }) }
const ai = { vfc_actor: 'ai_development', vfc_dev_run: ' run ' }
const request = (route: string, body: Record<string, unknown>) => new Request(`https://local.test/api/csat/item/2023-30/${route}`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-vfc-actor': 'ai_development', 'x-synthetic': 'true' }, body: JSON.stringify(body) })
const revealBody = { sessionId: 'qa-session-bound', userId: 'verified-user', help: 'viewed_first', revealedAt: '2026-11-01T00:00:00Z', synthetic: true, app_metadata: ai }
const judgmentBody = { analysisVersion: 4, clientExposureId: '11111111-1111-4111-8111-111111111111', source: 'judgment_scene', tool: null, synthetic: true, app_metadata: ai }
beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date('2026-11-01T00:00:00Z')); st.user = { id: 'verified-user', email: 'qa@school.invalid', app_metadata: {}, user_metadata: ai }; st.calls = []; st.authReads = 0; st.adminCreates = 0; st.held = false; st.rpcError = false })
afterEach(() => { vi.useRealTimers() })

describe('verified context feeds existing two U02 writer RPCs', () => {
  it.each(['ai', 'ordinary', 'reserved'])('binds %s Auth account while ignoring body/header/user-metadata spoofing', async kind => {
    if (kind === 'ai') st.user!.app_metadata = ai
    if (kind === 'reserved') st.user!.email = 'qa@example.com'
    const expected = kind !== 'ordinary'
    const context = await learnerContext()
    expect(context).not.toBeInstanceOf(NextResponse)
    expect(context).toMatchObject({ userId: 'verified-user', synthetic: expected })
    const first = await reveal(request('reveal', revealBody), params)
    expect(first.status).toBe(200)
    expect(await first.json()).toEqual({ ok: true, outcome: 'applied' })
    const second = await judgment(request('judgment', judgmentBody), params)
    expect(second.status).toBe(200)
    expect(st.authReads).toBe(3)
    expect(st.calls.map(call => ({ name: call.name, user: call.args.p_user, synthetic: call.args.p_synthetic }))).toEqual([{ name: 'learning_session_apply', user: 'verified-user', synthetic: expected }, { name: 'learning_exposure_record', user: 'verified-user', synthetic: expected }])
    expect(await second.json()).not.toHaveProperty('synthetic')
  })
  it('does not create admin context or write when getUser has no authenticated user', async () => {
    st.user = null
    expect((await learnerContext()) instanceof NextResponse).toBe(true)
    expect((await reveal(request('reveal', revealBody), params)).status).toBe(401)
    expect((await judgment(request('judgment', judgmentBody), params)).status).toBe(401)
    expect(st.calls).toEqual([])
    expect(st.adminCreates).toBe(0)
  })
  it('keeps reveal owner binding and invalid help checks before recording', async () => {
    expect((await reveal(request('reveal', { ...revealBody, userId: 'other-user' }), params)).status).toBe(409)
    expect((await reveal(request('reveal', { ...revealBody, help: 'forged' }), params)).status).toBe(400)
    expect(st.calls).toEqual([])
  })
  it('keeps judgment version and embargo fail-closed before recording', async () => {
    expect((await judgment(request('judgment', { ...judgmentBody, analysisVersion: 3 }), params)).status).toBe(409)
    st.held = true
    expect((await judgment(request('judgment', judgmentBody), params)).status).toBe(423)
    expect(st.calls).toEqual([])
  })
  it('recording failure still withholds judgment payload and retains server-derived flag', async () => {
    st.user!.app_metadata = ai
    st.rpcError = true
    const result = await judgment(request('judgment', judgmentBody), params)
    expect(result.status).toBe(503)
    expect(await result.json()).not.toHaveProperty('reveal')
    expect(st.calls).toHaveLength(1)
    expect(st.calls[0]?.args.p_synthetic).toBe(true)
  })
})
