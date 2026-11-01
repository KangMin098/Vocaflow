// apps/web/src/lib/learner/reading-goals/__tests__/reading-goals.test.ts
// T-0379 — 템플릿 판본 · 모양 검증 · 컨트롤러(결정적 포트 대역). 실제 Auth · DB 0.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

import { CREATE_OP, ReadingGoalController } from '../controller'
import { CURRENT_READING_GOAL_TEMPLATE, READING_GOAL_MEANING, readingGoalTemplate } from '../template'
import type { ReadingGoalPort, ReadingGoalRevision } from '../types'
import { checkAppend, checkKeyStatus, isRevision, parseLoad, revisionAnswers } from '../validation'

const A = 'aaaaaaaa-0000-4000-8000-00000000000a'
const G = '99999999-0000-4000-8000-000000000001'
const key = (n: number) => '00000000-0000-4000-8000-' + String(n).padStart(12, '0')
const rev = (revision: number, action: 'create' | 'pause' | 'resume', requestKey: string): ReadingGoalRevision => ({
  goalId: G, revision, previousRevision: revision === 1 ? null : revision - 1, templateId: 'C-RD1', templateVersion: 1, action,
  lifecycle: action === 'pause' ? 'paused' : 'active', recordedAt: '2026-11-02T00:00:00.000Z', requestKey,
})
const createReq = { requestKey: key(1), action: 'create' as const, goalId: null, expectedPreviousRevision: null, templateId: 'C-RD1' as const, templateVersion: 1 }

function deferredPort() {
  const calls: Array<{ kind: string; arg: unknown; resolve: (v: unknown) => void; reject: (e: unknown) => void }> = []
  const rec = (kind: string, arg?: unknown) => new Promise<never>((resolve, reject) => calls.push({ kind, arg, resolve: resolve as (v: unknown) => void, reject }))
  const port: ReadingGoalPort = { load: (o) => rec('load', o), append: (o, r) => rec('append', { o, r }), statusByRequestKey: (o, k) => rec('status', { o, k }) }
  let n = 0
  return { port, calls, newKey: () => key(++n) }
}
const flush = () => new Promise((r) => setTimeout(r, 0))

describe('template', () => {
  it('C-RD1 v1 문구 · 의미 표지 · 모르는 판본 null', () => {
    expect(CURRENT_READING_GOAL_TEMPLATE).toMatchObject({ templateId: 'C-RD1', templateVersion: 1 })
    expect(readingGoalTemplate('C-RD1', 1)?.wording).toContain('요지')
    expect(readingGoalTemplate('C-RD1', 2)).toBeNull()
    expect(READING_GOAL_MEANING).toBe('학습자가 고른 목표 · 수준은 측정하지 않았어요')
  })
})

describe('validation', () => {
  it('개정 행 모양 · 행위↔생애 · 이전 개정 연속', () => {
    expect(isRevision(rev(1, 'create', key(1)))).toBe(true)
    expect(isRevision({ ...rev(1, 'create', key(1)), lifecycle: 'paused' })).toBe(false)
    expect(isRevision({ ...rev(2, 'pause', key(1)), previousRevision: 0 })).toBe(false)
    expect(isRevision({ ...rev(1, 'create', key(1)), goalId: 'G' })).toBe(false)
    expect(isRevision({ ...rev(1, 'create', key(1)), templateId: 'X' })).toBe(false)
  })
  it('load: 실패 모양은 null(빈 목록으로 접지 않음)', () => {
    expect(parseLoad({ state: 'unavailable' }, A)).toEqual({ state: 'unavailable' })
    expect(parseLoad({ state: 'own', ownerId: A, goals: [], history: [] }, A)).toMatchObject({ state: 'own', goals: [] })
    expect(parseLoad({ state: 'own', ownerId: 'x', goals: [], history: [] }, A)).toBeNull()
    expect(parseLoad({ state: 'own', ownerId: A, goals: [{}], history: [] }, A)).toBeNull()
    expect(parseLoad(null, A)).toBeNull()
  })
  it('append: 이 요청의 개정만 저장, 다른 키 · 기준이면 unconfirmed', () => {
    expect(checkAppend({ status: 'appended', ownerId: A, revision: rev(1, 'create', key(1)) }, createReq, A)).toMatchObject({ kind: 'saved' })
    expect(checkAppend({ status: 'appended', ownerId: A, revision: rev(1, 'create', key(2)) }, createReq, A)).toEqual({ kind: 'unconfirmed' })
    expect(revisionAnswers(rev(2, 'pause', key(5)), { ...createReq, requestKey: key(5), action: 'pause', goalId: G, expectedPreviousRevision: 2 })).toBe(false)
    expect(checkAppend('x', createReq, A)).toEqual({ kind: 'unconfirmed' })
    expect(checkAppend({ status: 'invalid' }, createReq, A)).toEqual({ kind: 'invalid' })
  })
  it('key status: 같은 키 다른 본문 → conflict, 다른 키 → unavailable', () => {
    expect(checkKeyStatus({ status: 'found', ownerId: A, revision: rev(1, 'create', key(1)) }, createReq, A)).toMatchObject({ kind: 'saved' })
    expect(checkKeyStatus({ status: 'found', ownerId: A, revision: { ...rev(1, 'create', key(1)), templateVersion: 2 } }, createReq, A)).toMatchObject({ kind: 'conflict' })
    expect(checkKeyStatus({ status: 'found', ownerId: A, revision: rev(1, 'create', key(9)) }, createReq, A)).toEqual({ kind: 'unavailable' })
    expect(checkKeyStatus({ status: 'absent', ownerId: A }, createReq, A)).toEqual({ kind: 'absent' })
  })
})

describe('controller', () => {
  it('동기 상태 전이 — 같은 틱 두 번 confirm 은 append 1회 · 키 유지', async () => {
    const p = deferredPort()
    const c = new ReadingGoalController(p.port, p.newKey, A, () => true)
    void c.load()
    p.calls[0].resolve({ state: 'own', ownerId: A, goals: [], history: [] })
    await flush()
    c.draftCreate()
    c.draftCreate()
    c.confirm(CREATE_OP)
    c.confirm(CREATE_OP)
    expect(p.calls.filter((x) => x.kind === 'append')).toHaveLength(1)
    expect(c.getSnapshot().ops[CREATE_OP].req.requestKey).toBe(key(1))
  })

  it('unconfirmed 에서는 confirm(재전송) 불가 — 상태 읽기 먼저', async () => {
    const p = deferredPort()
    const c = new ReadingGoalController(p.port, p.newKey, A, () => true)
    void c.load()
    p.calls[0].resolve({ state: 'own', ownerId: A, goals: [], history: [] })
    await flush()
    c.draftCreate()
    c.confirm(CREATE_OP)
    p.calls[1].reject(new Error('x'))
    await flush()
    expect(c.getSnapshot().ops[CREATE_OP].phase).toBe('unconfirmed')
    c.confirm(CREATE_OP)
    c.cancel(CREATE_OP)
    expect(p.calls).toHaveLength(2)
    expect(c.getSnapshot().ops[CREATE_OP]).toBeDefined()
  })

  it('동기 throw 하는 포트도 unconfirmed / unavailable 로', async () => {
    const thrower: ReadingGoalPort = {
      load: () => { throw new Error('x') },
      append: () => { throw new Error('x') },
      statusByRequestKey: () => { throw new Error('x') },
    }
    const c = new ReadingGoalController(thrower, () => key(1), A, () => true)
    await c.load()
    expect(c.getSnapshot().view).toBe('unavailable')
  })

  it('dispose 뒤 응답은 버린다', async () => {
    const p = deferredPort()
    const c = new ReadingGoalController(p.port, p.newKey, A, () => true)
    void c.load()
    c.dispose()
    p.calls[0].resolve({ state: 'own', ownerId: A, goals: [rev(1, 'create', key(1))], history: [] })
    await flush()
    expect(c.getSnapshot().view).toBe('loading')
  })
})

describe('주인 결속 · 관문(Root F)', () => {
  it('응답 ownerId 가 다르거나 없으면 거부(owner_mismatch) — load · append · status', () => {
    expect(parseLoad({ state: 'own', ownerId: 'bbbbbbbb-0000-4000-8000-00000000000b', goals: [], history: [] }, A)).toBe('owner_mismatch')
    expect(checkAppend({ status: 'appended', ownerId: 'bbbbbbbb-0000-4000-8000-00000000000b', revision: rev(1, 'create', key(1)) }, createReq, A)).toEqual({ kind: 'owner_mismatch' })
    expect(checkAppend({ status: 'replayed', revision: rev(1, 'create', key(1)) }, createReq, A)).toEqual({ kind: 'owner_mismatch' })
    expect(checkAppend({ status: 'conflict', current: rev(1, 'create', key(9)) }, createReq, A)).toEqual({ kind: 'owner_mismatch' })
    expect(checkKeyStatus({ status: 'absent' }, createReq, A)).toEqual({ kind: 'owner_mismatch' })
    expect(checkKeyStatus({ status: 'found', ownerId: 'x', revision: rev(1, 'create', key(1)) }, createReq, A)).toEqual({ kind: 'owner_mismatch' })
  })

  it('두 번째 create 의 conflict(기존 목표 최신 개정)는 같은 템플릿일 때만 충돌로 인정', () => {
    const existing = rev(2, 'pause', key(50))
    expect(checkAppend({ status: 'conflict', ownerId: A, current: existing }, createReq, A)).toEqual({ kind: 'conflict', current: existing })
  })

  it('관문이 닫히면 load · append · status 모두 포트 0, 포트에는 expectedOwnerId 를 넘긴다', async () => {
    const p = deferredPort()
    let open = true
    const c = new ReadingGoalController(p.port, p.newKey, A, () => open)
    void c.load()
    expect(p.calls[0]).toMatchObject({ kind: 'load', arg: A })
    p.calls[0].resolve({ state: 'own', ownerId: A, goals: [rev(1, 'create', key(1))], history: [] })
    await flush()
    open = false
    c.change(G, 'pause')
    c.draftCreate()
    c.confirm(CREATE_OP)
    void c.load()
    expect(p.calls).toHaveLength(1)
    open = true
    c.change(G, 'pause')
    expect(p.calls[1]).toMatchObject({ kind: 'append', arg: { o: A } })
  })

  it('dispose 된 컨트롤러는 붙잡힌 핸들러로도 포트 0', async () => {
    const p = deferredPort()
    const c = new ReadingGoalController(p.port, p.newKey, A, () => true)
    void c.load()
    p.calls[0].resolve({ state: 'own', ownerId: A, goals: [rev(1, 'create', key(1))], history: [] })
    await flush()
    const retained = () => c.change(G, 'pause')
    c.dispose()
    retained()
    expect(p.calls).toHaveLength(1)
  })
})

describe('경계', () => {
  it('lib 은 supabase · fetch · 저장소 · 분석을 부르지 않는다', () => {
    for (const f of ['controller.ts', 'template.ts', 'validation.ts', 'types.ts']) {
      const src = readFileSync(resolve(__dirname, '..', f), 'utf8')
      expect(src).not.toMatch(/supabase|fetch\(|localStorage|trackEvent|userId:/)
    }
  })
})
