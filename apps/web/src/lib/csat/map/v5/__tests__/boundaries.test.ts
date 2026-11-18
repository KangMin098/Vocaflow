// apps/web/src/lib/csat/map/v5/__tests__/boundaries.test.ts
//
// LONG_B 「그 뒤」 — 엔진 경계 값: 창(응답지 3장 · 56일)의 같음 · 끝 날짜 · 긴 창(도달 최소선용 6장) · 관리 고리 말의 날짜 문턱.
import { describe, expect, it } from 'vitest'

import { cellMap, windowOf } from '../cells'
import type { GoalReachView } from '../compose'
import { REACH_WINDOW_EXAMS, WINDOW_DAYS, WINDOW_EXAMS } from '../definition'
import { careOf, CHECK_WAIT_DAYS, LONG_BREAK_DAYS } from '../outlook-says'
import { items, rec } from './bases.fixtures'

const AS_OF = '2026-11-01T03:00:00.000Z'
const DAY = 86_400_000
const dayOf = (back: number) => new Date(Date.parse(AS_OF) - back * DAY).toISOString().slice(0, 10)
const sheet = (id: string, back: number, n = 2) => rec(id, dayOf(back), 'kice3', [items('R4-D3', n, 0, id)])

describe('창 — 응답지 3장과 56일', () => {
  it('두 창의 문항 수가 같으면 「최근 3장」 이다', () => {
    // 3장 모두 56일 안 — 두 창이 같은 기록을 잡는다
    const w = windowOf([sheet('a', 40), sheet('b', 20), sheet('c', 5)], AS_OF)
    expect(w.rule).toBe('exams')
    expect(w.inWindow).toHaveLength(WINDOW_EXAMS)
  })
  it('56일 창의 끝 — 그 날 0시 이후에 본 응답지는 안에 · 하루 더 지난 것은 밖(rule 은 더 많이 잡는 쪽)', () => {
    // 응답지는 그날 03:00 에 본 것으로 적힌다(fixture) — asOf 03:00 에서 정확히 56일 전 03:00 은 창 안
    const recs = [sheet('old', WINDOW_DAYS + 1), sheet('edge', WINDOW_DAYS), sheet('a', 30), sheet('b', 20), sheet('c', 10)]
    const w = windowOf(recs, AS_OF)
    expect(w.rule).toBe('days')
    expect(w.inWindow.map((r) => r.id)).toEqual(['edge', 'a', 'b', 'c'])
    expect(w.history.map((r) => r.id)).toEqual(['old'])
  })
  it('도달 최소선의 긴 창(6장) — 같은 기록에서 칸 문항이 두 배 · 기본 창은 그대로', () => {
    // 20일 간격 — 56일 창에도 3장만 들어가 기본 창은 3장이다
    const recs = Array.from({ length: 7 }, (_, i) => sheet(`s${i}`, 10 + 20 * i, 1))
    expect(REACH_WINDOW_EXAMS).toBe(6)
    expect(cellMap(recs, AS_OF).cells['R4-D3']?.n).toBe(WINDOW_EXAMS)
    expect(cellMap(recs, AS_OF, REACH_WINDOW_EXAMS).cells['R4-D3']?.n).toBe(REACH_WINDOW_EXAMS)
  })
})

describe('관리 고리 말의 날짜 문턱', () => {
  const view = (waitDays: number, exec = { weeks: 2, done: 2 }) => ({ stage: 'ready', asOf: AS_OF, checkpoints: [{ dueOn: dayOf(waitDays), execution: exec }] }) as unknown as GoalReachView
  it('점검을 기다린 날: 13일 = 말 없음 · 14일 = 기다림 · 27일 = 기다림 · 28일 = 오래 쉼', () => {
    expect(CHECK_WAIT_DAYS).toBe(14); expect(LONG_BREAK_DAYS).toBe(28)
    expect(careOf(view(13))).toEqual([])
    expect(careOf(view(14)).map((c) => c.why)).toEqual(['checks_waiting'])
    expect(careOf(view(27)).map((c) => c.why)).toEqual(['checks_waiting'])
    expect(careOf(view(28)).map((c) => c.why)).toEqual(['long_break'])
  })
  it('지난 주기 절반 — 정확히 절반은 말하지 않고 절반 아래만', () => {
    expect(careOf(view(0, { weeks: 2, done: 1 }))).toEqual([])
    expect(careOf(view(0, { weeks: 4, done: 1 })).map((c) => c.why)).toEqual(['plan_behind'])
    expect(careOf(view(0, { weeks: 0, done: 0 }))).toEqual([])
  })
})
