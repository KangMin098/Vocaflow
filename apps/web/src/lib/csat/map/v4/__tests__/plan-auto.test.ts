// apps/web/src/lib/csat/map/v4/__tests__/plan-auto.test.ts
// 계획 자동 확정(지시 #7) — 제안이 마지막 확정본과 다를 때만 한 번 · 학습자가 직접 확정한 계획은 덮지 않음 · 실패는 화면을 막지 않음.

import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
const composed = vi.hoisted(() => ({ view: null as unknown }))
vi.mock('../compose', () => ({ composeV4: () => composed.view }))
// 화면에 보이는 묶음(지시 #8-4) — 기본은 계획 보기의 묶음 전부가 보이는 것으로, 시험마다 바꾼다
const rows = vi.hoisted(() => ({ hidden: [] as string[] }))
vi.mock('../../v62/workspace-list', () => ({
  workspaceRows: (v: { plans: Record<string, unknown> }) => Object.keys(v.plans).map((id) => ({ id, kind: rows.hidden.includes(id) ? 'preparing' : 'other' })),
}))

import { CANON_VERSION } from '../definition'
import type { MapPageData } from '../../load'
import type { WorkspacePlanView } from '../plan'
import { AUTO_PLAN_NOTE, autoPlanDecision, isAutoPlan } from '../plan-auto'
import { autoClientKey, autoConfirmPlans, type AutoConfirmDeps } from '../plan-auto-server'
import { buildCommitPayload, parseCommitRequest, type SavedPlanVersion } from '../plan-commit'
import type { SavedPlans } from '../plan-store'

const WS = 'ws.central-meaning'
const TPL = ['r.central_meaning', 'r.discourse_function', 'r.discourse_structure']
const view = (available: number | null = 9, stage: string | null = 'check'): WorkspacePlanView => ({
  workspace: WS,
  core: ['r.central_meaning'],
  tasks: TPL.map((task, i) => ({
    task, name: task, goal: 'g', criterion: 'c', evidence: 'observed', basis: 'axis_proxy', relevance: null, need: i ? null : 'CONFIRM', priority: i ? null : 1,
    stage: i ? null : stage, workspaces: [], next: null,
    quantity: i ? { unit: '문항', available: null, planned: null, done: 0, remaining: null, rule: null, source: 'none', adjustable: false }
      : { unit: '문항', available, planned: available, done: 0, remaining: available, rule: available === null ? null : 'unseen_check_items', source: available === null ? 'none' : 'available_content', adjustable: available !== null },
    achievement: 'not_checked', cause: { state: 'uncertain', reason: 'indirect_only' }, unresolved: [],
  })) as WorkspacePlanView['tasks'],
  progress: null,
})

/** 그 보기를 그대로 확정했을 때의 저장본 */
const savedOf = (v: WorkspacePlanView, o: Partial<SavedPlanVersion> = {}): SavedPlanVersion => ({
  version: 1, reason: 'initial', note: AUTO_PLAN_NOTE, restoredFrom: null, canon: CANON_VERSION, asOf: '2026-11-14T00:00:00.000Z', createdAt: '2026-11-14T00:00:00.000Z', goalVersionId: 7,
  plan: { order: v.tasks.map((p) => p.task), tasks: v.tasks.map((p) => ({ task: p.task, stage: p.stage ?? null, planned: p.quantity.planned, available: p.quantity.available, rule: p.quantity.rule ?? null })) },
  ...o,
})

describe('autoPlanDecision — 언제 자동 확정하나', () => {
  it('확정본이 없으면 제안 그대로 처음 확정(사유 initial · 메모 auto · 기대 버전 0)', () => {
    const d = autoPlanDecision(view(9), null, 7)
    expect(d).toMatchObject({ commit: true, request: { template: WS, order: TPL, reason: 'initial', note: AUTO_PLAN_NOTE, expectedVersion: 0, expectedGoalVersion: 7 } })
    if (d.commit) expect(d.request.planned).toEqual({ 'r.central_meaning': 9, 'r.discourse_function': null, 'r.discourse_structure': null })
  })
  it('요청은 학습자 요청과 같은 검사를 지난다(모양 · 페이로드)', () => {
    const d = autoPlanDecision(view(9), null, 7)
    if (!d.commit) throw new Error('commit expected')
    const body = { ...d.request, clientKey: autoClientKey('u1', 'sig') }
    // 학습자 저장 API 는 예약 메모를 거절한다(학습자 계획이 자동 확정본으로 읽히지 않게) — 메모만 빼면 같은 모양
    expect(parseCommitRequest(body)).toEqual({ ok: false, code: 'note_reserved' })
    expect(parseCommitRequest({ ...body, note: null }).ok).toBe(true)
    expect(buildCommitPayload(body, view(9), '2026-11-14T00:00:00.000Z')).toMatchObject({ ok: true })
  })
  it('마지막 자동 확정본과 내용이 같으면 다시 확정하지 않는다(버전이 늘지 않는다)', () => {
    expect(autoPlanDecision(view(9), savedOf(view(9)), 7)).toEqual({ commit: false, why: 'same' })
  })
  it('쓸 수 있는 문항 수가 바뀌면 한 번 더(content_change · 기대 버전 = 마지막 버전)', () => {
    expect(autoPlanDecision(view(6), savedOf(view(9), { version: 3 }), 7)).toMatchObject({ commit: true, request: { reason: 'content_change', expectedVersion: 3 } })
  })
  it('단계가 바뀌면 check_result · 목표가 바뀌면 goal_change · 학습 기준이 바뀌면 definition_change', () => {
    expect(autoPlanDecision(view(9, 'repair'), savedOf(view(9)), 7)).toMatchObject({ commit: true, request: { reason: 'check_result' } })
    expect(autoPlanDecision(view(9), savedOf(view(9)), 8)).toMatchObject({ commit: true, request: { reason: 'goal_change', expectedGoalVersion: 8 } })
    expect(autoPlanDecision(view(9), savedOf(view(9), { canon: 'old' }), 7)).toMatchObject({ commit: true, request: { reason: 'definition_change' } })
  })
  it('학습자가 직접 확정한 계획이 마지막이면 제안이 달라도 덮지 않는다', () => {
    for (const note of [null, '이번 주는 5문항만']) {
      expect(autoPlanDecision(view(6), savedOf(view(9), { reason: 'learner_adjust', note }), 8)).toEqual({ commit: false, why: 'learner_plan' })
    }
    // 처음 확정을 학습자가 직접 눌렀던 옛 저장본(메모 없음)도 학습자의 계획이다
    expect(autoPlanDecision(view(6), savedOf(view(9), { note: null }), 7)).toEqual({ commit: false, why: 'learner_plan' })
  })
  it('되돌린 버전은 메모가 같아도 학습자의 계획이다', () => {
    expect(isAutoPlan({ reason: 'restore', note: AUTO_PLAN_NOTE })).toBe(false)
    expect(isAutoPlan({ reason: 'content_change', note: ` ${AUTO_PLAN_NOTE} ` })).toBe(true)
  })
  it('보조 항목의 적용 단계 수량은 싣지 않는다(중심 묶음의 것)', () => {
    const v = view(9)
    v.tasks[1] = { ...v.tasks[1], stage: 'transfer', quantity: { ...v.tasks[1].quantity, available: 3, planned: 2 } } as WorkspacePlanView['tasks'][number]
    const d = autoPlanDecision(v, null, null)
    if (!d.commit) throw new Error('commit expected')
    expect(d.request.planned['r.discourse_function']).toBeNull()
  })
  it('모르는 묶음은 확정하지 않는다', () => {
    expect(autoPlanDecision({ ...view(9), workspace: 'ws.unknown' }, null, 7)).toEqual({ commit: false, why: 'template' })
  })
})

describe('autoClientKey — 같은 제안은 같은 키', () => {
  it('UUID 모양 · 결정적 · 내용이 다르면 다른 키', () => {
    const a = autoClientKey('u1', 'sig-a')
    expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-a[0-9a-f]{3}-[0-9a-f]{12}$/)
    expect(autoClientKey('u1', 'sig-a')).toBe(a)
    expect(autoClientKey('u1', 'sig-b')).not.toBe(a)
    expect(autoClientKey('u2', 'sig-a')).not.toBe(a)
  })
})

describe('autoConfirmPlans — 서버 실행', () => {
  const saved = (byTemplate: SavedPlans['byTemplate'] = {}, o: Partial<SavedPlans> = {}): SavedPlans => ({ status: 'installed', byTemplate, goalVersionId: 7, goal: null, goalHistory: [], ...o })
  const dataOf = (s: SavedPlans) => ({ now: '2026-11-14T00:00:00.000Z', findAttempts: [], lifecycleActivity: [], model: { goal: 85, goalSet: true }, v4: { saved: s } }) as unknown as MapPageData
  const wsOf = (latest: SavedPlanVersion) => ({ workspaceId: 'w1', template: WS, latest, history: [latest] })
  const db = {} as never
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let deps: { commit: any; reload: any; log: any }
  const run = (data: MapPageData | null) => autoConfirmPlans(db, 'u1', data, deps as AutoConfirmDeps)
  beforeEach(() => {
    composed.view = { plans: { [WS]: view(9) }, asIs: { asOf: '2026-11-14T00:00:00.000Z' } }
    rows.hidden = []
    deps = { commit: vi.fn(async () => ({ ok: true, workspaceId: 'w1', version: 1, reused: false })), reload: vi.fn(async () => saved({ [WS]: wsOf(savedOf(view(9))) })), log: vi.fn() }
  })

  it('확정본이 없으면 한 번 확정하고 저장본을 새로 읽어 싣는다', async () => {
    const data = dataOf(saved())
    expect(await run(data)).toEqual({ committed: [WS], failed: [] })
    expect(deps.commit).toHaveBeenCalledTimes(1)
    expect(deps.commit.mock.calls[0][1]).toMatchObject({ userId: 'u1', template: WS, reason: 'initial', note: AUTO_PLAN_NOTE, expectedVersion: 0, goalVersionId: 7, restoreOf: null })
    expect(data.v4!.saved.byTemplate[WS].latest.version).toBe(1)
  })
  it('화면에서 「자료 준비 중」으로 접힌 묶음은 확정하지 않는다', async () => {
    rows.hidden = [WS]
    expect(await run(dataOf(saved()))).toEqual({ committed: [], failed: [] })
    expect(deps.commit).not.toHaveBeenCalled()
  })
  it('두 번째 진입(같은 제안)은 저장을 부르지 않는다 — 멱등', async () => {
    const data = dataOf(saved())
    await run(data)
    expect(await run(data)).toEqual({ committed: [], failed: [] })
    expect(deps.commit).toHaveBeenCalledTimes(1)
  })
  it('같은 제안의 동시 요청은 같은 키를 쓴다(저장 함수가 한 번만 저장)', async () => {
    await Promise.all([run(dataOf(saved())), run(dataOf(saved()))])
    expect(deps.commit.mock.calls[0][1].clientKey).toBe(deps.commit.mock.calls[1][1].clientKey)
  })
  it('학습자가 직접 확정한 계획은 부르지 않는다', async () => {
    const data = dataOf(saved({ [WS]: wsOf(savedOf(view(4), { reason: 'learner_adjust', note: null })) }))
    expect(await run(data)).toEqual({ committed: [], failed: [] })
    expect(deps.commit).not.toHaveBeenCalled()
  })
  it('저장이 던져도 화면을 막지 않는다(던지지 않고 실패로만 센다)', async () => {
    deps.commit.mockRejectedValueOnce(new Error('boom'))
    const before = saved()
    const data = dataOf(before)
    deps.reload.mockResolvedValueOnce(saved())
    await expect(run(data)).resolves.toEqual({ committed: [], failed: [WS] })
    expect(deps.log).toHaveBeenCalled()
  })
  it('버전 충돌(409)은 조용히 넘긴다 — 먼저 저장된 것을 따른다', async () => {
    deps.commit.mockResolvedValueOnce({ ok: false, status: 409, code: 'conflict' })
    expect(await run(dataOf(saved()))).toEqual({ committed: [], failed: [WS] })
    expect(deps.log).not.toHaveBeenCalled()
  })
  it('다시 읽기에 실패하면 읽어 둔 저장본을 그대로 둔다', async () => {
    const before = saved()
    const data = dataOf(before)
    deps.reload.mockResolvedValueOnce(saved({}, { error: true }))
    await run(data)
    expect(data.v4!.saved).toBe(before)
  })
  it('저장 구조 없음 · 저장본 읽기 실패 · 수행 기록 읽기 실패 · 지도 계산 불가면 아무것도 하지 않는다', async () => {
    await run(dataOf(saved({}, { status: 'not_installed' })))
    await run(dataOf(saved({}, { error: true })))
    await run({ ...dataOf(saved()), findAttempts: undefined } as unknown as MapPageData)
    composed.view = null
    await run(dataOf(saved()))
    await run(null)
    expect(deps.commit).not.toHaveBeenCalled()
  })
})
