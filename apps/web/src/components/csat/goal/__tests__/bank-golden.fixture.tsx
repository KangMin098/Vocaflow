// apps/web/src/components/csat/goal/__tests__/bank-golden.fixture.tsx
// 「품목이 없을 때 계획 화면이 지금과 글자까지 같다」(S25 §2) 의 고정본을 만들고 견주는 데 쓰는 화면 한 벌 — 계획 · 주차 · 한 것 표시가 다 보이는 판.
import type { ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { basisInfo } from '@/lib/csat/map/v5/basis'
import { shortChecksView } from '@/lib/csat/map/v5/check-view'
import { composeGoalReach, type FrozenPlan } from '@/lib/csat/map/v5/compose'
import { base, items, rec } from '@/lib/csat/map/v5/__tests__/bases.fixtures'

const sheet = rec('e1', '2026-10-30', 'kice3', [items('R3-D2', 1, 3), items('R2-D2', 1, 3), items('R4-D3', 1, 3)])
const first = composeGoalReach(base({ records: [sheet] }))
const frozen: FrozenPlan = { savedAt: '2026-11-01T03:00:00.000Z', goalVersionId: 1, lines: first.lines, alloc: first.alloc! }
export const VIEW = composeGoalReach(base({ records: [sheet], planAsOf: '2026-11-01T03:00:00.000Z', frozen, asOf: '2026-11-03T03:00:00.000Z', done: [{ cell: 'R2-D2', week: 1, done: true }] }))

export function renderScreen(Screen: ComponentType<Record<string, unknown>>, extra: Record<string, unknown> = {}): string {
  const props = {
    initial: VIEW, goal: { versionId: 1, targetGrade: 3, targetScore: 70, targetDate: '2026-12-27', weeklyMinutes: 300 }, sessions: [], scoreRecords: [], exams: [], hasPlan: true,
    checks: shortChecksView([], VIEW.asOf, { vocab_check: [], speed_check: [] }), basicsImpact: null,
    basis: basisInfo([], [{ track: 'kice3', takenAt: '2026-10-30T03:00:00.000Z' }]), held: { sheets: 0, failed: false }, ...extra,
  }
  return renderToStaticMarkup(<Screen {...props} />)
}
