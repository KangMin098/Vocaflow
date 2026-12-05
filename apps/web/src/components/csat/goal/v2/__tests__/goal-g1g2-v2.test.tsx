// apps/web/src/components/csat/goal/v2/__tests__/goal-g1g2-v2.test.tsx
// 검수 16:15 ② — 「고3 · 수능만」 을 끈 상태에서 고1 · 고2 기준으로도 같은 학습지도(V2)가 그려진다: 머리 · 지도 · 주 카드 · 막다른 말 없음
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { basisInfo } from '@/lib/csat/map/v5/basis'
import { shortChecksView } from '@/lib/csat/map/v5/check-view'
import { composeGoalReach, type FrozenPlan } from '@/lib/csat/map/v5/compose'
import type { Basis } from '@/lib/csat/map/v5/definition'
import { base, items, rec } from '@/lib/csat/map/v5/__tests__/bases.fixtures'

import { GoalReachScreen } from '../../GoalReachScreen'

function screenOf(basis: Exclude<Basis, 'kice3'>): string {
  const sheet = rec('h1', '2026-10-13', basis, [items('R3-D2', 1, 4), items('R2-D2', 0, 4), items('R4-D3', 1, 4)])
  const first = composeGoalReach(base({ basis, records: [sheet] }))
  const frozen: FrozenPlan = { savedAt: '2026-11-01T03:00:00.000Z', goalVersionId: 1, lines: first.lines, alloc: first.alloc! }
  const view = composeGoalReach(base({ basis, records: [sheet], planAsOf: '2026-11-01T03:00:00.000Z', frozen, asOf: '2026-11-03T03:00:00.000Z' }))
  const props = {
    initial: view, goal: { versionId: 1, targetGrade: 3, targetScore: null, targetDate: '2026-12-27', weeklyMinutes: 300 }, sessions: [{ id: 's1', examId: `hak-${basis}-2026-10`, kind: basis === 'g1' ? 'hak_g1' : 'hak_g2', counts: false, track: basis, noLevel: 0, scope: 'full', takenAt: '2026-10-13T03:00:00.000Z', enteredAt: '2026-10-13T12:00:00.000Z', rawScore: 70, readingScore: null, grade: 3, marksAsked: true, reportRawScore: null, reportGrade: null, solvedThrough: null, answered: 45, unanswered: 0, guessed: 0, timedOut: 0, seenBefore: 0, wrong: [] }], scoreRecords: [], exams: [], hasPlan: true,
    checks: shortChecksView([], view.asOf, { vocab_check: [], speed_check: [] }), basicsImpact: null,
    basis: basisInfo([], [{ track: basis, takenAt: '2026-10-13T03:00:00.000Z' }]), held: { sheets: 0, failed: false }, screenV2: true, kice3Only: false,
  }
  return renderToStaticMarkup(<GoalReachScreen {...(props as unknown as Parameters<typeof GoalReachScreen>[0])} />)
}

describe.each(['g1', 'g2'] as const)('%s 기준 · V2', (basis) => {
  const html = screenOf(basis)
  it('머리 · 지도 · 주 카드가 그려진다', () => {
    // 기준이 있으면 머리는 길 보드(GoalEvidencePathV2)다 — GoalHeroV2 는 기준 전 · 도달 뒤에만(2026-11-22 머리 교체)
    expect(html).toContain('data-testid="goal-evidence-path"')
    expect(html).toMatch(/data-testid="map-v2-cell"/)
    expect(html).toContain('data-testid="plan-v2-cards"')
    expect(html).toMatch(/data-testid="plan-v2-card" data-cell=/)
  })
  it('「고3 · 수능만」 말이 없다', () => {
    expect(html).not.toContain('basis-kice3-only')
    expect(html).not.toContain('준비가 끝나면 열어요')
  })
})
