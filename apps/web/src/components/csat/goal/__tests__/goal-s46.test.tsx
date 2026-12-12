// apps/web/src/components/csat/goal/__tests__/goal-s46.test.tsx
// S46 — 「점수로는 도달 · 칸으로는 아직」 을 한 문장에 함께(목표 줄 · 2주 점검) · 같은 칸 새 판 준비 중(작업 A 가 만드는 칸에서만).
// 정본의 판정 규칙(도달 = 점수 + 최소선)은 그대로 — 말만.
import { describe, expect, it } from 'vitest'

import { NEW_EDITION_CELLS, newEditionSays, offerOf, offersForCell } from '@/lib/csat/map/v5/bank'
import type { BankView } from '@/lib/csat/map/v5/bank-server'
import { composeGoalReach } from '@/lib/csat/map/v5/compose'
import { scoreMetCellsLeftSays } from '@/lib/csat/map/v5/outlook-says'
import { base, items, rec } from '@/lib/csat/map/v5/__tests__/bases.fixtures'

import { GoalReachScreen } from '../GoalReachScreen'
import { renderScreen } from './bank-golden.fixture'

const sheet = rec('a', '2026-10-30', 'kice3', [items('R3-D2', 1, 3), items('R2-D2', 2, 2)])
const score = (grade: 1 | 2 | 3 | 4) => [{ takenAt: '2026-10-30T03:00:00.000Z', total: 70, grade, source: 'score_only' as const }]

describe('점수로는 도달 · 칸으로는 아직(S46 §1-1)', () => {
  const met = composeGoalReach(base({ records: [sheet], scores: score(3) }))
  it('점수 등급 = 목표 · 칸 남음 → 두 사실을 한 문장에', () => {
    expect(met.reached).toEqual({ cellsMet: false, scoreMet: true })
    const said = scoreMetCellsLeftSays(met, 3)!
    expect(said).toBe(`최근 실제 시험 점수는 목표 등급(3등급) 조건을 채웠어요. 다만 그 등급을 안정적으로 받으려면 채울 칸이 ${met.gap!.order.length}개 남았어요 — 칸은 다음 응답지로 하나씩 확인해요.`)
    expect(said).not.toMatch(/판정|도달했/)
  })
  it('점수가 아직이면 · 점수가 없으면 말하지 않는다', () => {
    expect(scoreMetCellsLeftSays(composeGoalReach(base({ records: [sheet], scores: score(4) })), 3)).toBeNull()
    expect(scoreMetCellsLeftSays(composeGoalReach(base({ records: [sheet] })), 3)).toBeNull()
  })
  it('화면 — 목표 줄에 그 한 문장(「지금과 목표」 안)', () => {
    const html = renderScreen(GoalReachScreen as never, { initial: met, goal: { versionId: 1, targetGrade: 3, targetScore: 70, targetDate: '2026-12-27', weeklyMinutes: 300 } })
    expect(html).toMatch(/data-testid="current"[\s\S]*data-testid="score-met-cells-left">최근 실제 시험 점수는 목표 등급\(3등급\) 조건을 채웠어요\. 다만 그 등급을 안정적으로 받으려면 채울 칸이 \d+개 남았어요/)
  })
})

describe('같은 칸 새 판 준비 중(S46 §1-4)', () => {
  const P = '11111111-2222-4333-8444-555555555555'
  const raw = offerOf({ id: P, title: '목적 · 심경 연습 1', basis: 'kice3', map_task: 'R5', item_types: ['purpose', 'mood'], units: 2, lessons_per_unit: 4, items_per_lesson: 2, lesson_minutes: 9, passage_band: 'in', passage_vl_avg: 3.1, edition: 1 })!
  it('작업 A 가 만드는 칸에서 그 칸 교재를 다 풀었을 때만', () => {
    expect(NEW_EDITION_CELLS.kice3).toContain('R5-D1')
    expect(NEW_EDITION_CELLS.kice3).not.toContain('R3-D2') // S49 — 2권째가 열려 목록에서 뺐다
    expect(NEW_EDITION_CELLS.g2).not.toContain('E2-D1') // LONG_B 후속 — 내용 일치 6a6d18f9 가 열렸다
    expect(newEditionSays('kice3', 'R5-D1', [{ finished: true }])).toBe('이 칸의 새 교재를 만들고 있어요 — 나오면 이 줄에 보여요. 그동안은 위처럼 이어 가요.')
    expect(newEditionSays('kice3', 'R5-D1', [{ finished: false }])).toBeNull() // 아직 안 푼 교재가 있다
    expect(newEditionSays('kice3', 'R5-D1', [])).toBeNull()
    expect(newEditionSays('kice3', 'R6-D2', [{ finished: true }])).toBeNull() // 만들지 않는 칸 — 약속하지 않는다
  })
  it('화면 — 다 푼 교재 칸에 「다음 교재 없음」 과 함께 · 아직 안 풀었으면 없음', () => {
    const view = composeGoalReach(base({ records: [sheet] }))
    const render = (finished: boolean) => renderScreen(GoalReachScreen as never, { initial: view, bank: { offers: { 'R5-D1': offersForCell([raw], 'kice3', 'R5-D1', finished ? new Set([P]) : new Set()) }, week: null, lessons: {} } satisfies BankView })
    const done = render(true)
    expect(done).toContain('data-testid="bank-all-done-R5-D1"')
    expect(done).toContain('data-testid="bank-new-edition-R5-D1">이 칸의 새 교재를 만들고 있어요')
    expect(render(false)).not.toContain('bank-new-edition')
  })
})

describe('2주 점검 「다음에 할 것」(S46 §1-2)', () => {
  const P = '31466d25-9ab1-4a5b-b23a-4b86886f722d'
  const PLAN_AT = '2026-10-19T03:00:00.000Z'
  const at = (d: number) => new Date(Date.parse(PLAN_AT) + d * 86_400_000).toISOString()
  const s1 = rec('s1', '2026-10-13', 'kice3', [items('R3-D2', 1, 3), items('R2-D2', 1, 3), items('V2-D2', 1, 1)])
  const choices = [{ cell: 'R3-D2' as const, product: { id: P, title: '중심 의미 교재', lessonsPerWeek: 4 } }]
  const first = composeGoalReach(base({ records: [s1], asOf: PLAN_AT, choices }))
  const view = composeGoalReach(base({ records: [s1], asOf: at(15), planAsOf: PLAN_AT, frozen: { savedAt: PLAN_AT, goalVersionId: 1, lines: first.lines, alloc: first.alloc! }, choices }))
  it('점검 칸이 여럿이면 셈을 모아 순서대로 · 모으는 중 칸을 한 번에 이어 가는 단추', () => {
    const collecting = view.checkpoints.filter((c) => c.result.outcome === 'collecting').length
    expect(view.checkpoints.length).toBeGreaterThan(1)
    expect(collecting).toBeGreaterThan(1)
    const html = renderScreen(GoalReachScreen as never, { initial: view })
    expect(html).toContain(`다음에 할 것 — 점검할 칸 ${view.checkpoints.length}개`)
    expect(html).toContain(`data-testid="next-sheet">응답지를 한 장 더 넣어요 — 아래 「풀 회차 추천」 가운데 하나를 풀고 「응답지 넣기」. 모으는 중인 ${collecting}칸이 그 응답지로 이어서 확인돼요.`)
    expect(html).toContain('칸을 모두 고르면 「이번 주에 할 것」 이 다시 나와요.')
    expect(html).toMatch(new RegExp(`data-testid="keep-all-collecting">모으는 중인 ${collecting}칸은 모두 같은 방법으로 이어 가기`))
    expect(html).not.toMatch(/판정/)
  })
})

describe('실행 점검 0주 · 교재는 앞 주기에 다 마침(S46 §1-2)', () => {
  const P = '31466d25-9ab1-4a5b-b23a-4b86886f722d'
  const PLAN_AT = '2026-10-19T03:00:00.000Z'
  const at = (d: number) => new Date(Date.parse(PLAN_AT) + d * 86_400_000).toISOString()
  const s1 = rec('s1', '2026-10-13', 'kice3', [items('R3-D2', 1, 3), items('R2-D2', 1, 3)])
  const choices = [{ cell: 'R3-D2' as const, product: { id: P, title: '중심 의미 교재', lessonsPerWeek: 4 } }]
  const first = composeGoalReach(base({ records: [s1], asOf: PLAN_AT, choices }))
  const view = composeGoalReach(base({ records: [s1], asOf: at(15), planAsOf: PLAN_AT, frozen: { savedAt: PLAN_AT, goalVersionId: 1, lines: first.lines, alloc: first.alloc! }, choices }))
  const row = (n: number, lastAt: string) => ({ lessonId: `aaaaaaaa-bbbb-4ccc-8ddd-${String(n).padStart(12, '0')}`, unitNo: 1, lessonNo: n, itemType: 'topic', estMinutes: 8, items: 2, done: true, correct: 2, attempted: 2, lastAt })
  const render = (lastAt: string) => renderScreen(GoalReachScreen as never, { initial: view, bank: { offers: {}, week: null, lessons: { [P]: [row(1, lastAt), row(2, lastAt)] } } satisfies BankView })
  it('이 주기 전에 다 마쳤으면 「0주」 의 까닭을 말한다 · 이 주기에 마쳤으면 말하지 않는다', () => {
    const cp = view.checkpoints.find((c) => c.cell === 'R3-D2')!
    expect(render(new Date(Date.parse(cp.since) - 86_400_000).toISOString())).toContain('data-testid="checkpoint-bank-done-before">이 교재는 이 주기 전에 다 마쳐서 이번 주기에 할 꼭지가 없었어요')
    expect(render(at(3))).not.toContain('checkpoint-bank-done-before')
  })
})
