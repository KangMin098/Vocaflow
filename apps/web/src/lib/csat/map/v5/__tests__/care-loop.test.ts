// apps/web/src/lib/csat/map/v5/__tests__/care-loop.test.ts
//
// LONG_B 5단계 — 관리 고리: 2주 점검을 놓친 학습자 · 계획을 안 지킨 학습자 · 오래 쉬다 돌아온 학습자.
// 전망 규칙(check.outlook)은 그대로 — 셋 다 「순조 · 진행이 계획을 따라가고 있어요」 로 나오던 것을 화면 말(outlook-says.careOf)이 사실로 고친다.
import { describe, expect, it } from 'vitest'

import { composeGoalReach, type FrozenPlan } from '../compose'
import { careOf, ON_TRACK_REASON, outlookSays } from '../outlook-says'
import { base, EXAMS, sheetOf } from './bases.fixtures'

const e1 = sheetOf('kice3', 3, 'e1', '2026-10-13', [['R3-D2', 1, 3], ['R2-D2', 1, 3]])
const e2 = sheetOf('kice3', 3, 'e2', '2026-10-20', [['R3-D2', 2, 2], ['V2-D2', 0, 4]])
const P = '2026-10-22T03:00:00.000Z'
const goal = { targetGrade: 3 as const, targetDate: '2027-03-20', weeklyMinutes: 300, versionId: 1 }
const first = composeGoalReach(base({ records: [e1, e2], exams: EXAMS, goal, asOf: P }))
const frozen: FrozenPlan = { savedAt: P, goalVersionId: 1, lines: first.lines, alloc: first.alloc! }
const at = (w: number) => new Date(Date.parse(P) + w * 7 * 86_400_000).toISOString()
const cells = first.lines.filter((l) => l.included).map((l) => l.cell)
const doneWeeks = (weeks: number) => Array.from({ length: weeks }, (_, i) => cells.map((cell) => ({ cell, week: i + 1, done: true }))).flat()
const view = (asOf: string, done: ReturnType<typeof doneWeeks>) => composeGoalReach(base({ records: [e1, e2], exams: EXAMS, goal, planAsOf: P, frozen, asOf, done }))

describe('관리 고리(careOf · outlookSays)', () => {
  it('전망 규칙은 셋 다 「순조」 그대로다(계산값을 바꾸지 않는다)', () => {
    for (const v of [view(at(5), doneWeeks(5)), view(at(3), []), view(at(10), [])]) expect(v.outlook?.level).toBe('on_track')
  })
  it('2주 점검을 놓침(다 했고 2주 넘게 안 고름) — 「…주째 기다리고 있어요」 · 점검 고르기', () => {
    const v = view(at(5), doneWeeks(5))
    expect(careOf(v).map((c) => c.why)).toEqual(['checks_waiting'])
    const s = outlookSays(v, 3)!
    expect(s.reasons[0]).toMatch(/^2주 점검을 \d주째 기다리고 있어요 — 점검을 고르면 다음 주기의 「이번 주에 할 것」 이 나와요$/)
    expect(s.levers[0]).toBe('2주 점검 고르기')
    expect(s.reasons).not.toContain(ON_TRACK_REASON)
  })
  it('계획을 안 지킴 — 실행 점검의 칸 × 주 가운데 한 것을 사실대로 · 분량 줄이기', () => {
    const v = view(at(3), [])
    const care = careOf(v)
    expect(care.map((c) => c.why)).toEqual(['plan_behind'])
    expect(care[0].say).toMatch(/^지난 주기에 계획한 칸 × 주 \d+개 가운데 0개를 했다고 표시했어요/)
    expect(outlookSays(v, 3)!.reasons).not.toContain(ON_TRACK_REASON)
  })
  it('오래 쉬다 돌아옴(4주 넘게) — 응답지 한 장 · 점검 · 다시 세우기 순으로 · 쉰 것과 안 한 것을 함께', () => {
    const v = view(at(10), [])
    expect(careOf(v).map((c) => c.why)).toEqual(['long_break', 'plan_behind'])
    const s = outlookSays(v, 3)!
    expect(s.reasons[0]).toMatch(/^2주 점검이 \d+주째 그대로예요 — 오래 쉬었다면 응답지 한 장을 넣고/)
    expect(s.levers.slice(0, 3)).toEqual(['응답지 한 장 넣기', '2주 점검 고르기', '계획 다시 세우기(분량 줄이기)'])
  })
  it('점검이 막 열렸고(2주 안) 계획대로 했으면 말하지 않는다', () => {
    expect(careOf(view(at(2.5), doneWeeks(3)))).toEqual([])
  })
})
