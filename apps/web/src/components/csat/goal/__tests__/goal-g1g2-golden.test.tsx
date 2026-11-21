// apps/web/src/components/csat/goal/__tests__/goal-g1g2-golden.test.tsx
// B_G1G2_QUALITY 남은 것 2 — 계획 · 교재 화면 고정본의 고1 · 고2(학평 등급표) 판. 고3 판은 bank-screen.test(goal-screen-no-bank.golden.html)가 지킨다.
// 한 장에: 계획 · 주차 · 한 것 표시 · 교재 한 줄(R3-D2) · 교재 없는 칸(R1-D2 · CELL_BOOK_PLAN none) · 이웃 품목만 칸(R4-D2).
// 고정본을 다시 만들 때만: UPDATE_GOLDEN=1 npx vitest run src/components/csat/goal/__tests__/goal-g1g2-golden.test.tsx
import fs from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { noOfferSays, offerOf, offersForCell } from '@/lib/csat/map/v5/bank'
import type { BankView } from '@/lib/csat/map/v5/bank-server'
import { basisInfo } from '@/lib/csat/map/v5/basis'
import { composeGoalReach, type FrozenPlan } from '@/lib/csat/map/v5/compose'
import { base, items, rec } from '@/lib/csat/map/v5/__tests__/bases.fixtures'

import { GoalReachScreen } from '../GoalReachScreen'
import { renderScreen } from './bank-golden.fixture'

const P = '11111111-2222-4333-8444-555555555555'

describe.each(['g1', 'g2'] as const)('고정본 — 학평 등급표 %s 계획 · 교재 화면', (basis) => {
  const file = path.resolve(__dirname, `goal-screen-${basis}.golden.html`)
  const sheet = rec(`${basis}e1`, '2026-10-30', basis, [items('R3-D2', 1, 3), items('R1-D2', 1, 3), items('R4-D2', 1, 3)])
  const first = composeGoalReach(base({ basis, records: [sheet] }))
  const frozen: FrozenPlan = { savedAt: '2026-11-01T03:00:00.000Z', goalVersionId: 1, lines: first.lines, alloc: first.alloc! }
  const view = composeGoalReach(base({ basis, records: [sheet], planAsOf: '2026-11-01T03:00:00.000Z', frozen, asOf: '2026-11-03T03:00:00.000Z', done: [{ cell: 'R1-D2', week: 1, done: true }] }))
  const offer = offersForCell([offerOf({ id: P, title: '주제 · 요지 연습 1', basis, map_task: 'R3', item_types: ['topic', 'main_point'], units: 2, lessons_per_unit: 4, items_per_lesson: 2, lesson_minutes: 9, passage_band: 'in', passage_vl_avg: 3.1, edition: 1 })!], basis, 'R3-D2')[0]!
  const html = renderScreen(GoalReachScreen as never, {
    initial: view, bank: { offers: { 'R3-D2': [offer] }, week: null, lessons: {} } satisfies BankView,
    basis: basisInfo([], [{ track: basis, takenAt: '2026-10-30T03:00:00.000Z' }]),
  })

  it('전제: 기준이 학평 · 세 칸이 계획에 들어 있다', () => {
    expect(view.basis).toBe(basis)
    for (const c of ['R3-D2', 'R1-D2', 'R4-D2']) expect(view.lines.some((l) => l.cell === c)).toBe(true)
    expect(html).toContain('data-testid="plan-material-R3-D2"')
    expect(html).toContain(noOfferSays('R1-D2', view.lines.find((l) => l.cell === 'R1-D2')!.itemsPerWeek, null, basis).slice(0, 30))
  })

  it('글자까지 고정본과 같다', () => {
    if (process.env.UPDATE_GOLDEN) fs.writeFileSync(file, html)
    expect(html).toBe(fs.readFileSync(file, 'utf8'))
  })
})
