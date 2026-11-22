// apps/web/src/lib/csat/map/v5/__tests__/eval-loop.test.ts
// 평가 고리(S45 §1) — e2e(csat-goal-eval-loop.spec.ts)에서 확인한 것을 엔진 수준에서 고정한다.
//   ① 교재 줄의 실행 점검은 그 주의 꼭지를 다 마친 주를 센다(마친 시각 = 그 꼭지의 마지막 풀이 시각)
//   ④ 그 칸의 교재를 다 풀었고 다음 교재(이웃)도 없을 때 다음 길을 말한다 — 「다 풀었다」 는 「채워졌다」 가 아니다
import { describe, expect, it } from 'vitest'

import { allDoneOf, allDoneSays, type CellOffer } from '../bank'
import { composeGoalReach, type FrozenPlan } from '../compose'
import { base, items, rec } from './bases.fixtures'

const DAY = 86_400_000
const PLAN_AT = '2026-10-19T03:00:00.000Z'
const at = (d: number) => new Date(Date.parse(PLAN_AT) + d * DAY).toISOString()
const P = '31466d25-9ab1-4a5b-b23a-4b86886f722d'
const sheet = rec('a', '2026-10-13', 'kice3', [items('R3-D2', 1, 3), items('R2-D2', 1, 3)])
const choices = [{ cell: 'R3-D2' as const, product: { id: P, title: '중심 의미 교재', lessonsPerWeek: 4 } }]
const first = composeGoalReach(base({ records: [sheet], asOf: PLAN_AT, choices }))
const frozen: FrozenPlan = { savedAt: PLAN_AT, goalVersionId: 1, lines: first.lines, alloc: first.alloc! }
const later = (lessonsDone: { cell: 'R3-D2'; at: string }[]) => composeGoalReach(base({ records: [sheet], asOf: at(15), planAsOf: PLAN_AT, frozen, choices, lessonsDone }))

describe('① 실행 점검 — 교재 줄은 꼭지 완료로 센다', () => {
  it('계획한 두 주에 주 4꼭지씩 마치면 「2주 가운데 2주」 · 한 주만 마치면 1주 · 안 하면 0', () => {
    const line = first.lines.find((l) => l.cell === 'R3-D2')!
    expect(line).toMatchObject({ material: 'bank_product', product: { id: P, lessonsPerWeek: 4 } })
    const both = [...Array(4).fill(at(2)), ...Array(4).fill(at(9))].map((a) => ({ cell: 'R3-D2' as const, at: a }))
    const cp = (v: ReturnType<typeof later>) => v.checkpoints.find((c) => c.cell === 'R3-D2')!
    expect(cp(later(both)).execution).toEqual({ weeks: 2, done: 2 })
    expect(cp(later(both.slice(0, 4))).execution).toEqual({ weeks: 2, done: 1 })
    expect(cp(later([])).execution).toEqual({ weeks: 2, done: 0 })
  })
  it('주 4꼭지에 3꼭지만 마친 주는 한 것으로 세지 않는다 · 교재를 다 풀어도 칸 상태는 그대로(규칙 7)', () => {
    const three = Array(3).fill(at(2)).map((a) => ({ cell: 'R3-D2' as const, at: a }))
    const v = later(three)
    expect(v.checkpoints.find((c) => c.cell === 'R3-D2')!.execution).toEqual({ weeks: 2, done: 0 })
    expect(v.map.cells['R3-D2']).toMatchObject(later([]).map.cells['R3-D2'])
  })
})

describe('① 회귀 — 주기 중간에 교재를 놓아도 앞 주의 「한 것 표시」 를 센다', () => {
  it('교재 없이 1주차를 한 것으로 표시 → 2주차부터 교재 · 꼭지 0 → 실행 1주 · 지난주 비율이 0% 가 아니다', () => {
    const plain = composeGoalReach(base({ records: [sheet], asOf: PLAN_AT }))
    const fz: FrozenPlan = { savedAt: PLAN_AT, goalVersionId: 1, lines: plain.lines.map((l) => (l.cell === 'R3-D2' ? { ...l, material: 'bank_product' as const, product: choices[0].product } : l)), alloc: plain.alloc! }
    const marks = plain.alloc!.weeks.filter((w) => w.week === 1).flatMap((w) => w.cells.map((cell) => ({ cell, week: 1, done: true })))
    const v = composeGoalReach(base({ records: [sheet], asOf: at(15), planAsOf: PLAN_AT, frozen: fz, choices, done: marks, lessonsDone: [] }))
    expect(v.checkpoints.find((c) => c.cell === 'R3-D2')!.execution).toEqual({ weeks: 2, done: 1 })
    const v2 = composeGoalReach(base({ records: [sheet], asOf: at(8), planAsOf: PLAN_AT, frozen: fz, choices, done: marks, lessonsDone: [] }))
    expect(v2.outlook?.reasons ?? []).not.toContain('지난주 계획한 칸의 0%를 마쳤어요')
  })
})

describe('① 회귀 — 꼭지를 마친 날은 서울 날짜로', () => {
  it('2주차 첫날 한국 시각 오전 8시(UTC 앞날 23시)에 마친 꼭지는 2주차로 센다', () => {
    const wk2 = Date.parse('2026-10-26T00:00:00+09:00') + 8 * 3_600_000
    const four = Array(4).fill(new Date(wk2).toISOString()).map((a: string) => ({ cell: 'R3-D2' as const, at: a }))
    const v = composeGoalReach(base({ records: [sheet], asOf: at(9), planAsOf: PLAN_AT, frozen, choices, lessonsDone: four }))
    expect(v.progress!.cells.find((c) => c.cell === 'R3-D2')).toMatchObject({ done: true, lessons: { done: 4, planned: 4 } })
  })
})

describe('④ 다음에 줄 교재가 없을 때', () => {
  const o = (finished: boolean, next: boolean) => ({ finished, next }) as Pick<CellOffer, 'finished' | 'next'>
  it('그 칸의 교재가 모두 끝났고 다음 교재가 없을 때만', () => {
    expect(allDoneOf([o(true, false)])).toBe(true)
    expect(allDoneOf([o(true, false), o(false, true)])).toBe(false) // 다음 교재(이웃)가 있다
    expect(allDoneOf([o(false, false)])).toBe(false)
    expect(allDoneOf([])).toBe(false) // 교재가 없는 칸은 noOfferSays 가 말한다
  })
  it('다음 길(교재 빼기 → 앱 밖 연습)과 「다 풀었다 ≠ 채워졌다」 를 말한다', () => {
    const said = allDoneSays('R3-D2', 8)
    expect(said).toContain('이 칸의 교재를 다 풀었어요. 다음 교재는 아직 없어요')
    expect(said).toContain('「교재 빼기」 를 누르면 이 줄은 앱 밖에서')
    expect(said).toContain('주 8문항')
    expect(said).toContain('칸이 채워졌는지는 다음 응답지로 봐요')
    expect(said).not.toMatch(/판정/)
  })
})
