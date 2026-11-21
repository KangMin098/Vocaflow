// apps/web/src/components/csat/goal/__tests__/goal-g1g2-reach-left.test.tsx
// B_G1G2_QUALITY 남은 것 1 — goal-bw26-reach-left 의 고1 · 고2(학평 등급표) 판. 목표 2등급(두 기준 모두 딱 맞춘 판에 R1-D2 가 있다).
// R1-D2 는 CELL_BOOK_PLAN 의 「교재 없는 칸」 — 문항이 적으면 judgeable3 가 도달 판단에서 빼고(reachSkipped) 그 말을 칸 이름으로 한다 · 정본(now)에선 도달을 막는다.
import { describe, expect, it } from 'vitest'

import { cellBookPlan } from '@/lib/csat/map/v5/bank'
import { composeGoalReach } from '@/lib/csat/map/v5/compose'
import { exactCells } from '@/lib/csat/map/v5/definition'
import { reachedCellsLeftSays, reachSkippedSays } from '@/lib/csat/map/v5/outlook-says'
import { base, sheetOf } from '@/lib/csat/map/v5/__tests__/bases.fixtures'

import { GoalReachScreen } from '../GoalReachScreen'
import { renderScreen } from './bank-golden.fixture'

const NOBOOK = 'R1-D2'
const days = ['2026-10-10', '2026-10-20', '2026-10-30']
const goal = { targetGrade: 2 as const, targetDate: '2026-12-27', weeklyMinutes: 300, versionId: 1 }

describe.each(['g1', 'g2'] as const)('학평 등급표 %s — judgeable3 도달 · 교재 없는 칸', (basis) => {
  const records = days.map((d, i) => sheetOf(basis, 2, `${basis}s${i}`, d, i === 0 ? [[NOBOOK, 1, 0]] : [[NOBOOK, 0, 0]]))
  const scores = days.map((d) => ({ takenAt: `${d}T03:00:00.000Z`, total: 85, grade: 2 as const, source: 'score_only' as const }))
  const view = composeGoalReach(base({ basis, goal, records, scores, reachRule: 'judgeable3' }))
  const now = composeGoalReach(base({ basis, goal, records, scores }))

  it('전제: 기준이 학평 · R1-D2 는 2등급 딱 맞춘 판의 교재 없는 칸', () => {
    expect(view.basis).toBe(basis)
    expect(exactCells(2, basis)).toContain(NOBOOK)
    expect(cellBookPlan(basis, NOBOOK)).toBe('none')
  })

  it('judgeable3 — 문항이 적은 교재 없는 칸을 빼고 도달 · 정본은 그 칸이 도달을 막는다', () => {
    expect(view.reached.cellsMet).toBe(true)
    expect(view.gap!.reachSkipped).toEqual([NOBOOK])
    expect(now.reached.cellsMet).toBe(false)
    expect(now.gap!).not.toHaveProperty('reachSkipped')
    expect(view.gap!.order.map((g) => g.cell)).toEqual(now.gap!.order.map((g) => g.cell))
  })

  it('말 — 뺀 칸을 이름으로 · 몇 칸으로 판단했는지', () => {
    expect(reachSkippedSays(view, (c) => c)).toBe(`「${NOBOOK}」 칸은 지금 응답지에 문항이 아직 적어(자료 부족) 목표 도달 판단에서 뺐어요 — 응답지를 더 넣어 문항이 모이면 다시 판단에 넣어요.`)
    const step = view.gap!.steps.find((s) => s.grade === 2)!
    expect(reachedCellsLeftSays(view)).toContain(`도달 판단은 2등급에 꼭 필요한 칸 ${step.exactTotal - 1}개(문항이 적어 뺀 1칸은 빼고)로 봐요.`)
    expect(reachSkippedSays(now, (c) => c)).toBeNull()
  })

  it('화면 — 도달 말 · 뺀 칸 줄 · 칸 표시', () => {
    const html = renderScreen(GoalReachScreen as never, { initial: view, goal: { versionId: 1, targetGrade: 2, targetScore: 80, targetDate: '2026-12-27', weeklyMinutes: 300 } })
    expect(html).toContain('data-testid="reached"')
    expect(html).toMatch(/data-testid="reach-skipped-cells">[^<]+ 칸은 지금 응답지에 문항이 아직 적어/)
    expect(html).toMatch(/data-testid="reached-cells-left">도달 판단은 2등급에 꼭 필요한 칸/)
    expect(html).toMatch(new RegExp(`data-testid="gap-reach-mark" data-cell="${NOBOOK}">도달 판단에서 뺀 칸`))
    const before = renderScreen(GoalReachScreen as never, { initial: now })
    expect(before).not.toContain('reached-cells-left')
    expect(before).not.toContain('reach-skipped-cells')
  })
})
