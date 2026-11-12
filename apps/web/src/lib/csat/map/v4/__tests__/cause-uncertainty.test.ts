// apps/web/src/lib/csat/map/v4/__tests__/cause-uncertainty.test.ts
// R0 갭 #2(VG-L2-A1 · VG-L3-A1-01) — 목표 계획의 「원인 불확실」 상태: 직접 확인 확정(verified_need · resolved)만 confirmed,
// 나머지 근거 상태는 이유와 함께 uncertain. 판정은 근거 상태에서만 나오고 계획 조정 · 수행량으로 바뀌지 않는다. 무근거 확률 수치는 만들지 않는다.

import { describe, expect, it } from 'vitest'

import type { FindAttemptRow } from '@/lib/knowledge/find-outcome'
import type { RefItem } from '../../target'

import { asIsMap, type AsIsInput, type AxisProxyState, type TaskEvidence } from '../as-is'
import { DOMAINS, type Domain } from '../definition'
import { CAUSE_CONFIRMED_LABEL, CAUSE_LABEL, applyDraft, causeOf, workspacePlan } from '../plan'
import { toBeMap, type ConfirmLink } from '../to-be'
import { planWorkspaces } from '../workspace'
import { goalPlanRows } from '../../v62/goal-plan'

const NOW = '2026-10-11T09:00:00.000Z'
const KEY = 'claim-support'
const ITEMS = ['i1', 'i2', 'i3', 'i4', 'i5']
const links: Record<string, ConfirmLink[]> = { [KEY]: ITEMS.map((t) => ({ target: t, href: `/csat/item/${t}`, label: t })) }
const proxy = (s: AxisProxyState) => ({ state: Object.fromEntries(DOMAINS.map((d) => [d, s])) as Record<Domain, AxisProxyState>, contributions: Object.fromEntries(DOMAINS.map((d) => [d, 3])) as Record<Domain, number> })
const attempt = (itemRef: string, ok: boolean, at: string): FindAttemptRow => ({ userId: 'u', itemRef, taskKey: KEY, phase: 'practice', isCorrect: ok, synthetic: false, helpLevel: 'independent', afterViewedFirst: false, afterExplanation: false, timingUncertain: false, answeredAt: at, activity: 'theater', sessionId: 'fixture-session', contentHash: 'current', expectedContentHash: 'current' })
const asIs = (o: Partial<AsIsInput> = {}) => asIsMap({ asOf: NOW, sessions: [{ id: 's1', examId: 'E', examLabel: 'E', takenAt: '2026-09-01', enteredAt: '2026-09-02T00:00:00Z', raw: 70, grade: 3, diagnosable: true, examReady: true }], axisProxy: proxy('check_first'), checks: [{ taskKey: KEY, items: ITEMS }], attempts: [], ...o })
const REF: RefItem[] = Array.from({ length: 45 }, (_, i) => ({ examId: 'REF', no: i + 1, points: i < 10 ? 3 : 2, errorRate: 0.1 + i / 100 }))
const lineRefItems = { B6: REF.slice(17, 24), A5: REF.slice(28, 34) }
const build = (a: ReturnType<typeof asIs>) => {
  const toBe = toBeMap({ asIs: a, goal: { score: 80, set: true }, refItems: REF, lineRefItems, confirmLinks: links })
  const plan = planWorkspaces({ asIs: a, toBe, confirmLinks: links, transferItems: { [KEY]: 0 } })
  const cm = [plan.primary, ...plan.others].find((w) => w?.id === 'ws.central-meaning')!
  return workspacePlan(cm, a, toBe, plan, [])
}

const ALL: TaskEvidence[] = ['unmeasurable', 'unmeasured', 'analysis_pending', 'insufficient', 'observed', 'check_first', 'checking', 'verified_need', 'resolved', 'expired']

describe('causeOf — 원인 확실성(정성 표지)', () => {
  it('직접 확인 확정 두 상태만 confirmed', () => {
    const confirmed = ALL.filter((e) => causeOf(e).state === 'confirmed')
    expect(confirmed.sort()).toEqual(['resolved', 'verified_need'])
  })
  it('나머지는 모두 uncertain + 이유(빈 이유 없음)', () => {
    expect(Object.fromEntries(ALL.filter((e) => causeOf(e).state === 'uncertain').map((e) => [e, causeOf(e).reason]))).toEqual({
      unmeasurable: 'unmeasurable', unmeasured: 'no_evidence', analysis_pending: 'no_evidence', insufficient: 'insufficient',
      observed: 'indirect_only', check_first: 'indirect_only', checking: 'checking', expired: 'stale',
    })
  })
  it('표시 문구는 글로 「원인 불확실」을 말하고 숫자 · 확률을 만들지 않는다', () => {
    for (const l of Object.values(CAUSE_LABEL)) {
      expect(l.startsWith('원인 불확실')).toBe(true)
      expect(l).not.toMatch(/\d|%/)
    }
    expect(CAUSE_CONFIRMED_LABEL).not.toContain('불확실')
  })
})

describe('TaskPlan · 목표 요약 행이 원인 확실성을 기록한다', () => {
  it('간접 관찰(check_first)뿐인 목표 TASK — 계획은 만들어도 원인은 uncertain(indirect_only)', () => {
    const p = build(asIs()).tasks.find((t) => t.task === 'r.central_meaning')!
    expect(p.need).toBe('CONFIRM')
    expect(p.cause).toEqual({ state: 'uncertain', reason: 'indirect_only' })
  })
  it('직접 확인으로 확정된 TASK — confirmed', () => {
    const p = build(asIs({ attempts: [attempt('i1', false, '2026-09-10T00:00:00Z'), attempt('i2', false, '2026-09-11T00:00:00Z')] })).tasks.find((t) => t.task === 'r.central_meaning')!
    expect(p.achievement).toBe('need_confirmed')
    expect(p.cause).toEqual({ state: 'confirmed', reason: null })
  })
  it('학습자 조정(계획량 · 순서)은 원인 확실성을 바꾸지 않는다', () => {
    const v = build(asIs())
    const p = v.tasks.find((t) => t.task === 'r.central_meaning')!
    const adj = applyDraft(v, { order: [p.task], planned: { [p.task]: 1 } as never }).tasks.find((t) => t.task === p.task)!
    expect(adj.quantity.planned).toBe(1)
    expect(adj.cause).toEqual(p.cause)
  })
  it('goalPlanRows — 행마다 근거 상태에서 같은 규칙으로 cause 를 싣는다', () => {
    const tasks = [{ task: 'a.one', evidence: 'observed', basis: 'axis_proxy' }, { task: 'b.two', evidence: 'verified_need', basis: 'direct_check' }].map((t) => ({ ...t, name: t.task, goal: 'g', criterion: 'c', relevance: null, need: 'CONFIRM', priority: 1, stage: 'check', workspaces: ['ws.a'], next: null, quantity: { unit: '문항', available: 2, planned: 2, done: 0, remaining: 2 }, achievement: 'not_checked', unresolved: [] }))
    const view = { asIs: { sessions: [], tasks: Object.fromEntries(tasks.map((t) => [t.task, { basis: t.basis, status: t.evidence, check: null }])) }, toBe: { needs: [], relevanceUnknown: [] }, taskPlans: tasks, plans: { 'ws.a': { workspace: 'ws.a', core: ['a.one'], tasks, progress: null } } } as never
    const ranks = { needRank: tasks.map((t, i) => ({ rank: i + 1, task: t.task, need: 'CONFIRM', evidence: t.evidence, confirmed: false })), actionRank: [], notActionable: [] } as never
    const rows = goalPlanRows(view, ranks, null).rows
    expect(rows.map((r) => [r.task, r.cause.state, r.cause.reason])).toEqual([['a.one', 'uncertain', 'indirect_only'], ['b.two', 'confirmed', null]])
  })
})
