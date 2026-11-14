// apps/web/src/lib/csat/diagnosis/engine/__tests__/exam-summary.test.ts
import { describe, expect, it } from 'vitest'

import { buildRecordSummary, compareByGroup, groupOf, listeningRows, lostByGroup, orderWrongs, type SummaryAnswer } from '../exam-summary'

const TYPES: Record<number, string> = { 18: 'R-PURPOSE', 20: 'R-CLAIM', 29: 'R-GRAMMAR', 31: 'R-BLANK', 33: 'R-BLANK', 36: 'R-ORDER', 40: 'R-SUMMARY', 45: 'X-FACT' }
/** 45문항 · 배점 합 100(3점 10문항: 31~40) */
function sheet(wrong: number[], over: Partial<Record<number, Partial<SummaryAnswer>>> = {}): SummaryAnswer[] {
  return Array.from({ length: 45 }, (_, i) => {
    const no = i + 1
    return { no, correct: !wrong.includes(no), chosen: wrong.includes(no) ? 2 : 1, typeId: no <= 17 ? null : TYPES[no] ?? 'R-TOPIC', points: no >= 31 && no <= 40 ? 3 : 2, ...over[no] }
  })
}

describe('유형군', () => {
  it('듣기는 번호로, 독해는 유형으로, 모르는 유형은 섞지 않는다', () => {
    expect(groupOf(3, null)).toBe('listening')
    expect(groupOf(31, 'R-BLANK')).toBe('inference')
    expect(groupOf(43, 'X-ORDER')).toBe('flow')
    expect(groupOf(22, null)).toBe('unknown')
    expect(groupOf(22, 'R-NEW')).toBe('unknown')
  })
})

describe('잃은 점수', () => {
  it('유형군별 배점 합 — 듣기와 독해를 나눠 센다', () => {
    const r = lostByGroup(sheet([3, 31, 33, 36, 45]))
    expect(r.listeningLost).toBe(2)
    expect(r.readingLost).toBe(3 + 3 + 3 + 2)
    expect(r.groups.find((g) => g.group === 'inference')).toMatchObject({ wrong: 2, lost: 6 })
    expect(r.groups.find((g) => g.group === 'flow')).toMatchObject({ wrong: 1, lost: 3 })
    expect(r.groups.reduce((s, g) => s + g.points, 0)).toBe(100)
    expect(r.wrongWithoutPoints).toBe(0)
  })
  it('배점을 모르는 틀린 문항은 0점으로 더하지 않고 따로 센다', () => {
    const r = lostByGroup(sheet([31, 33], { 33: { points: null } }))
    expect(r.readingLost).toBe(3)
    expect(r.wrongWithoutPoints).toBe(1)
  })
})

describe('틀린 문항 순서', () => {
  const rate = new Map<number, number>([[18, 0.95], [31, 0.3], [33, 0.6], [36, 0.8]])
  it('목표가 없으면 응시자 정답률 높은 순, 자료 없는 문항은 뒤 · 번호 순', () => {
    const r = orderWrongs(sheet([45, 31, 18, 36, 20]), rate, null, 'E')
    expect(r.order).toEqual([18, 36, 31, 20, 45])
    expect(r.must).toBeNull()
    expect(r.rated).toBe(3)
  })
  it('목표가 있으면 「맞혀야 했던 문항」이 먼저 — 놓쳐도 되는 문항은 오답률 높은 순으로 예산만큼', () => {
    // 목표 94 → 예산 6점: 오답률 높은 31(3점) · 33(3점)이 놓쳐도 됨
    const r = orderWrongs(sheet([31, 33, 36, 18]), rate, 94, 'E')
    expect(r.must).toEqual([18, 36])
    expect(r.order).toEqual([18, 36, 33, 31])
  })
  it('정답표가 45문항 · 100점이 아니면 목표 기준을 쓰지 않는다', () => {
    const r = orderWrongs(sheet([31, 36], { 40: { points: null } }), rate, 94, 'E')
    expect(r.must).toBeNull()
    expect(r.order).toEqual([36, 31])
  })
})

describe('듣기 표 · 묶음', () => {
  it('1~17 번호 순', () => {
    const rows = listeningRows(sheet([5]))
    expect(rows).toHaveLength(17)
    expect(rows[4]).toEqual({ no: 5, points: 2, chosen: 2, correct: false })
  })
  it('화면으로 가는 요약에 정답률 숫자가 없다', () => {
    const s = buildRecordSummary(sheet([31, 18]), new Map([[31, 0.3123], [18, 0.9517]]), 90, 'E')
    const text = JSON.stringify(s)
    expect(text).not.toContain('0.3123')
    expect(text).not.toContain('0.9517')
    expect(s.goal).toBe(90)
  })
})

describe('재평가 — 이전 기록과 나란히', () => {
  it('유형군별 맞힌 수와 문항 수 — 비율 · 점수 예측 없음', () => {
    const g = compareByGroup(sheet([3, 5, 31, 33, 36]), sheet([3, 31]))
    expect(g.find((x) => x.group === 'listening')).toEqual({ group: 'listening', before: { items: 17, correct: 15 }, after: { items: 17, correct: 16 }, early: false })
    expect(g.find((x) => x.group === 'inference')).toMatchObject({ before: { correct: 0 }, after: { correct: 1 } })
    expect(JSON.stringify(g)).not.toMatch(/%|rate/)
  })
  it('어느 한쪽 문항 수가 5 보다 적으면 아직 판단하기 이르다', () => {
    const g = compareByGroup(sheet([31, 33]), sheet([]))
    // 이 픽스처의 추론 유형군은 2문항(31 · 33)
    expect(g.find((x) => x.group === 'inference')).toMatchObject({ before: { items: 2, correct: 0 }, after: { items: 2, correct: 2 }, early: true })
    expect(g.find((x) => x.group === 'listening')?.early).toBe(false)
  })
  it('한쪽에만 있는 유형군도 빠뜨리지 않는다', () => {
    const g = compareByGroup(sheet([]).filter((a) => a.no > 17), sheet([]))
    expect(g.find((x) => x.group === 'listening')).toMatchObject({ before: { items: 0, correct: 0 }, after: { items: 17, correct: 17 }, early: true })
  })
})
