// apps/web/src/components/csat/diagnosis/map/__tests__/plan-past-open.test.tsx
// 지시 #8-3 — 계획량(plan.ts · 확인 과제 자료)이 없어도 기출 문항으로 여는 다음 행동이 있으면 계획 탭이 「계획할 수 있는 문항이 없어요」라고 하지 않고
//   「이번에 열 수 있는 문항 n개」를 따로 보인다(계획 진행 수에는 넣지 않는다).
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh() {}, replace() {}, push() {} }), usePathname: () => '/csat/diagnosis', useSearchParams: () => new URLSearchParams() }))

import type { SavedPlans } from '@/lib/csat/map/v4/plan-store'

import { PlanSection } from '../PlanSection'

const task = 'r.central_meaning', workspace = 'ws.central-meaning'
const saved: SavedPlans = { status: 'installed', byTemplate: {}, goalVersionId: null, goal: null, goalHistory: [] }
const viewOf = (progress: { planned: number; done: number } | null) => ({
  workspace, core: [task],
  tasks: [{ task, name: '중심 의미', goal: 'g', criterion: 'c', basis: 'direct_check', evidence: 'verified_need', need: 'REPAIR', stage: null, quantity: { unit: '문항', available: 0, planned: 0, done: 0, remaining: 0, rule: 'none' }, achievement: 'need_confirmed', unresolved: [], next: null }],
  progress,
}) as never
const html = (progress: { planned: number; done: number } | null, pastOpen?: number) =>
  renderToStaticMarkup(<PlanSection view={viewOf(progress)} saved={saved} viewer="fixture" goal={80} past={false} reason={null} {...(pastOpen === undefined ? {} : { pastOpen })} />)

describe('계획 탭 — 이번에 열 수 있는 문항', () => {
  it('계획량 없음 + 기출 문항 있음: 「없어요」를 말하지 않고 수를 따로 보인다', () => {
    const h = html(null, 3)
    expect(h).not.toContain('계획할 수 있는 문항이 없어요')
    expect(h).toContain('data-testid="plan-past-open"')
    expect(h).toContain('이번에 열 수 있는 문항 <strong>3개</strong>')
  })
  it('계획량 없음 + 기출 문항 없음: 예전 문구 그대로', () => {
    const h = html(null)
    expect(h).toContain('계획할 수 있는 문항이 없어요')
    expect(h).not.toContain('plan-past-open')
  })
  it('계획량 있음: 계획 진행은 그대로, 기출 문항은 따로(진행 분모에 넣지 않는다)', () => {
    const h = html({ planned: 2, done: 0 }, 1)
    expect(h).toContain('0 / 2')
    expect(h).toContain('이번에 열 수 있는 문항 <strong>1개</strong>')
  })
})
