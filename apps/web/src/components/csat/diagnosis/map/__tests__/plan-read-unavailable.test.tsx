// apps/web/src/components/csat/diagnosis/map/__tests__/plan-read-unavailable.test.tsx
// J05 — 저장 계획 · 목표 일정 읽기 실패(saved.error): 일반 오류 페이지 대신 그 자리에서 「읽기 실패 안내 + 다시 불러오기」.
//   0건 · 목표 없음 · 미설치로 접지 않고, 저장(계획 확정) 은 열지 않는다. 지도의 나머지(진단 · 근거 · 수행)는 그대로.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh() {}, replace() {}, push() {} }), usePathname: () => '/csat/diagnosis', useSearchParams: () => new URLSearchParams() }))

import type { SavedPlans } from '@/lib/csat/map/v4/plan-store'
import { goalLearning } from '@/lib/csat/map/v62/goal-learning'
import type { GoalPlanSummaryData } from '@/lib/csat/map/v62/goal-plan'

import { GoalPlanSummary } from '../GoalPlanSummary'
import { GoalSchedule } from '../GoalSchedule'
import { PlanSection } from '../PlanSection'

const task = 'r.central_meaning', workspace = 'ws.central-meaning', at = '2026-10-20T00:00:00Z'
const failed: SavedPlans = { status: 'installed', byTemplate: {}, goalVersionId: null, goal: null, goalHistory: [], error: true }
const ok: SavedPlans = {
  status: 'installed', byTemplate: {}, goalVersionId: 10, goalHistory: [{ id: 10, score: 80, exam: 'kice6', grade: null, date: '2026-12-01', createdAt: at, budget: { weeklyMinutes: 300, minutesPerUnit: 5, priorities: [], dailyMinutes: null } }],
  goal: { id: 10, score: 80, exam: 'kice6', grade: null, date: '2026-12-01', createdAt: at, budget: { weeklyMinutes: 300, minutesPerUnit: 5, priorities: [], dailyMinutes: null } },
}
const row = (o: Partial<GoalPlanSummaryData['rows'][number]> = {}) => ({
  task, needRank: 1, need: 'REPAIR', evidence: 'verified_need', basis: 'direct_check', independentItems: 2, relevance: { items: 3, pointsPerExam: 6 },
  stage: 'repair', workspace, quantity: { unit: '문항', planned: 2, done: 0, remaining: 2, source: 'saved' }, criterion: 'c',
  achievement: 'need_confirmed', action: { rank: 1, href: '/csat/learn/x', label: '바로잡기' }, planGate: null, blocked: null, unresolved: [], ...o,
}) as GoalPlanSummaryData['rows'][number]
const summary = (rows: GoalPlanSummaryData['rows']): GoalPlanSummaryData => ({ rows, examSessions: 0, directTasks: 1, actionable: 1, required: 1, relevanceUnknown: 0 })
const planView = { workspace, core: [task], tasks: [{ task, name: '중심 의미', goal: 'g', criterion: 'c', basis: 'direct_check', evidence: 'verified_need', need: 'REPAIR', stage: 'repair', quantity: { unit: '문항', available: 2, planned: 2, done: 0, remaining: 2, rule: 'blocked_items' }, achievement: 'need_confirmed', unresolved: [], next: null }], progress: { planned: 2, done: 0 } } as never
const planHtml = (saved: SavedPlans) => renderToStaticMarkup(<PlanSection view={planView} saved={saved} viewer="fixture" goal={80} past={false} reason={null} />)
const learningOf = (saved: SavedPlans, rows: GoalPlanSummaryData['rows']) => goalLearning({ summary: summary(rows), saved, plans: { [workspace]: planView }, taskPlans: [], sessions: [], activity: [], asOf: '2026-10-21T00:00:00Z' })

describe('J05 — 저장 계획 읽기 실패는 그 자리에서 복구한다', () => {
  it('PlanSection: 읽기 실패 안내 + 다시 불러오기(44px ghost) · 저장 버튼 · 저장본 비교 없음 · 0건으로 말하지 않음', () => {
    const h = planHtml(failed)
    expect(h).toContain('data-store="not_installed"')
    expect(h).toContain('저장한 계획을 지금 읽지 못했어요')
    expect(h).toContain('계획이 없거나 지워졌다는 뜻은 아니에요')
    expect(h).toContain('data-testid="plan-read-retry"')
    expect(h).toContain('저장한 계획 다시 불러오기')
    expect(h).toContain('data-testid="plan-change-unavailable"')
    expect(h).not.toMatch(/data-testid="plan-save"|plan-change-none|plan-history|아직 저장한 계획이 없어/)
  })
  it('대조 — 정상 읽기(저장본 없음)면 다시 불러오기 없이 「저장본 없음」 안내', () => {
    const h = planHtml({ ...ok, byTemplate: {} })
    expect(h).toContain('data-testid="plan-change-none"')
    expect(h).not.toContain('plan-read-retry')
    expect(h).toContain('data-testid="plan-save"')
  })
  it('GoalSchedule: 읽기 실패 = 「저장 계획 조회 불가」 상태 + 다시 불러오기 · 배분 · 미배정 계산 없음 · 목표 없음으로 접지 않음', () => {
    const learning = learningOf(failed, [row({ quantity: { unit: '문항', planned: null, done: 0, remaining: null, source: 'unknown' } })])
    expect(learning.goal).toBeNull()
    expect(learning.schedule).toBeNull()
    const h = renderToStaticMarkup(<GoalSchedule learning={learning} past={false} onOpenWs={() => undefined} />)
    expect(h).toContain('data-testid="goal-schedule-unavailable"')
    expect(h).toContain('role="status"')
    expect(h).toContain('저장 계획 조회 불가')
    expect(h).toContain('계획이 없거나 목표가 지워졌다는 뜻은 아니에요')
    expect(h).toContain('data-testid="goal-schedule-retry"')
    expect(h).toContain('다시 불러오기')
    expect(h).not.toMatch(/목표 설정에서|schedule-empty|schedule-unassigned|목표일을 정해 주세요/)
  })
  it('대조 — 정상 읽기면 일정 본문(목표일 · 배분) · 과거 보기면 아무것도 없음', () => {
    const learning = learningOf(ok, [row()])
    const h = renderToStaticMarkup(<GoalSchedule learning={learning} past={false} onOpenWs={() => undefined} />)
    expect(h).toContain('data-testid="goal-schedule"')
    expect(h).toContain('목표일 2026-12-01')
    expect(h).not.toContain('goal-schedule-unavailable')
    expect(renderToStaticMarkup(<GoalSchedule learning={learningOf(failed, [row()])} past onOpenWs={() => undefined} />)).toBe('')
  })
  it('GoalPlanSummary: 수량 출처 unknown 행은 「불러오지 못했어요」 — 계획량 · 남음 수치를 만들지 않는다', () => {
    const h = renderToStaticMarkup(<GoalPlanSummary data={summary([row({ quantity: { unit: '문항', planned: null, done: 0, remaining: null, source: 'unknown' } })])} goalSet saved={failed} onSelect={() => undefined} onOpenWs={() => undefined} />)
    expect(h).toContain('저장한 계획을 불러오지 못했어요')
    expect(h).not.toMatch(/저장한 계획 \d|제안\(저장 전\) \d|남음 \d/)
  })
})
