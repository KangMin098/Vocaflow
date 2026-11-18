// apps/web/src/lib/csat/map/v5/__tests__/check-window.test.ts
// 2주 점검 두 층 + 누적 창(v5-canon-1.13 · S39). 시각은 전부 주입.
//   · 응답지 점검 = 마지막 칸 판정 뒤 응답지 ∪ 최근 3회 · 새 것에 무게(× 0.5) · 3문항 · 0.75 그대로
//   · 이번 주기에 새 응답지가 없거나 3문항 미만이면 「모으는 중」(막다른 「자료 부족」 없음) — 같은 방법으로 이어 가기가 첫 제안
//   · 마지막 칸 판정 뒤로 이어 모은다(decided 의 outcome · at)
//   · 실행 점검 = 이 주기에 계획한 주 가운데 한 것으로 표시된 주 — 칸 상태 · 응답지 점검과 무관
import { describe, expect, it } from 'vitest'

import type { LearnerRecord, RecordItem } from '../cells'
import { cellMap, statusOf } from '../cells'
import { composeGoalReach } from '../compose'
import type { CellId } from '../definition'
import { CHECK_WINDOW, judgeCheckWindow } from '../input-only'
import { base, items } from './bases.fixtures'

const CELL: CellId = 'R3-D2'
const exam = (id: string, day: string, parts: RecordItem[][]): LearnerRecord => ({ id, kind: 'exam', takenAt: `${day}T03:00:00.000Z`, enteredAt: `${day}T12:00:00.000Z`, marksAsked: true, items: parts.flat() })
const st = statusOf(cellMap([], '2026-11-01T00:00:00.000Z'), CELL)
const judge = (records: LearnerRecord[], since: string, asOf: string, lastJudgedAt: string | null = null) =>
  judgeCheckWindow({ cell: CELL, since, lastJudgedAt, asOf, records, before: st, after: st, method: 'basic', methodHistory: [] })

describe('응답지 점검(누적 창)', () => {
  it('창 = 최근 3회 · 한 회 앞마다 × 0.5', () => {
    expect(CHECK_WINDOW).toEqual({ sheets: 3, decay: 0.5 })
  })
  it('이번 주기 응답지가 없으면 모으는 중 · 첫 제안은 같은 방법으로 이어 가기', () => {
    const r = judge([exam('a', '2026-10-01', [items(CELL, 3, 0, 'a')])], '2026-10-16T00:00:00.000Z', '2026-10-30T12:00:00.000Z')
    expect(r).toMatchObject({ outcome: 'collecting', window: { fresh: 0 } })
    expect(r.proposals[0]).toMatchObject({ kind: 'keep_basic', label: '같은 방법으로 이어 가기' })
    expect(r.message).not.toMatch(/판정|자료가 부족/)
  })
  it('새 응답지가 있어도 창 안의 그 칸 문항이 3개 미만이면 모으는 중', () => {
    const r = judge([exam('a', '2026-10-20', [items(CELL, 1, 0, 'a')]), exam('b', '2026-10-27', [items(CELL, 1, 0, 'b')])], '2026-10-16T00:00:00.000Z', '2026-10-30T12:00:00.000Z')
    expect(r).toMatchObject({ outcome: 'collecting', newItems: [2, 2], window: { sheets: 2, fresh: 2 } })
    expect(r.message).toContain('이 칸 문항이 2개 모였어요')
  })
  it('최근 3회만 · 그보다 앞의 응답지는 창 밖', () => {
    const recs = [exam('a', '2026-09-01', [items(CELL, 0, 5, 'a')]), exam('b', '2026-10-01', [items(CELL, 2, 0, 'b')]), exam('c', '2026-10-10', [items(CELL, 2, 0, 'c')]), exam('d', '2026-10-20', [items(CELL, 2, 0, 'd')])]
    expect(judge(recs, '2026-10-16T00:00:00.000Z', '2026-10-30T12:00:00.000Z')).toMatchObject({ outcome: 'filled', newItems: [6, 6], window: { sheets: 3, fresh: 1 } })
  })
  it('S-7 — 3~4문항에서 맞히고 있으면 채워짐이 아니라 모으는 중(5문항부터) · 못 미치면 바로 아직 안정 아님', () => {
    const few = judge([exam('a', '2026-10-20', [items(CELL, 2, 0, 'a')]), exam('b', '2026-10-27', [items(CELL, 2, 0, 'b')])], '2026-10-16T00:00:00.000Z', '2026-10-30T12:00:00.000Z')
    expect(few).toMatchObject({ outcome: 'collecting', newItems: [4, 4] })
    expect(few.message).toContain('맞히고 있지만 문항이 4개뿐이에요. 5문항이 되면 채워졌는지 봐요')
    expect(few.proposals[0]).toMatchObject({ kind: 'keep_basic', label: '같은 방법으로 이어 가기' })
    const low = judge([exam('a', '2026-10-20', [items(CELL, 1, 2, 'a')])], '2026-10-16T00:00:00.000Z', '2026-10-30T12:00:00.000Z')
    expect(low).toMatchObject({ outcome: 'not_filled', newItems: [1, 3] })
  })
  it('마지막 칸 판정 뒤로는 3회를 넘어도 이어 모은다', () => {
    const recs = ['10-01', '10-05', '10-09', '10-13'].map((d, i) => exam(`s${i}`, `2026-${d}`, [items(CELL, 1, 0, `s${i}`)]))
    // 마지막 판정 09-30 → 그 뒤 네 회 모두 묶음에 든다
    expect(judge(recs, '2026-10-01T00:00:00.000Z', '2026-10-14T12:00:00.000Z', '2026-09-30T12:00:00.000Z')).toMatchObject({ newItems: [4, 4], window: { sheets: 4, fresh: 4 } })
  })
  it('마지막 판정 뒤에 넣은 응답지가 없으면 앞 응답지만으로 다시 판정하지 않는다', () => {
    const recs = [exam('a', '2026-10-01', [items(CELL, 3, 0, 'a')])]
    expect(judge(recs, '2026-09-20T00:00:00.000Z', '2026-10-14T12:00:00.000Z', '2026-10-02T12:00:00.000Z')).toMatchObject({ outcome: 'collecting', window: { fresh: 0 } })
  })
})

describe('compose — 마지막 칸 판정(decided 의 outcome · at)과 실행 점검', () => {
  const first = exam('e1', '2026-10-13', [items(CELL, 1, 3, 'e1')])
  const planAsOf = '2026-10-15T03:00:00.000Z'
  const a = exam('n1', '2026-10-20', [items(CELL, 2, 0, 'n1')]), b = exam('n2', '2026-10-27', [items(CELL, 2, 0, 'n2')])
  it('실행 점검은 계획한 주와 한 것 표시만 센다', () => {
    const v = composeGoalReach(base({ records: [first, a, b], planAsOf, done: [{ cell: CELL, week: 1, done: true }, { cell: CELL, week: 2, done: true }] }))
    const c = v.checkpoints.find((x) => x.cell === CELL)!
    expect(c.execution).toEqual({ weeks: 2, done: 2 })
    expect(c.result.outcome).toBe('filled')
  })
  it('앞선 칸 판정(채워짐 · 안 채워짐)이 있으면 그 뒤에 넣은 응답지만 「이번 주기 새 응답지」 로 센다 — 「모으는 중」 은 마지막 판정이 아니다', () => {
    const at = (outcome: string) => [{ cell: CELL, dueOn: '2026-10-08', outcome, at: '2026-10-21T00:00:00.000Z' }]
    const fresh = (decided: { cell: CellId; dueOn: string; outcome: string; at: string }[]) => composeGoalReach(base({ records: [first, a, b], planAsOf, decided })).checkpoints.find((x) => x.cell === CELL)!.result.window!.fresh
    expect(fresh([])).toBe(2)
    expect(fresh(at('collecting'))).toBe(2)
    expect(fresh(at('not_filled'))).toBe(1)
  })
})
