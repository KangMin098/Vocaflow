// apps/web/src/lib/csat/diagnosis/__tests__/starter-set.test.ts
import { describe, expect, it } from 'vitest'

import { pickStarterSet, starterBandOf, type StarterCandidate } from '../starter-set'

const TYPES = ['R-PURPOSE', 'R-CLAIM', 'R-GIST', 'R-TOPIC', 'R-TITLE', 'R-FACT', 'R-GRAMMAR', 'R-VOCAB', 'R-BLANK', 'R-ORDER', 'R-INSERT', 'R-SUMMARY']
const RATES = [0.95, 0.9, 0.88, 0.85, 0.82, 0.78, 0.6, 0.58, 0.4, 0.5, 0.45, 0.62]
function exam(id: string, held: number): StarterCandidate[] {
  return TYPES.map((typeId, i) => ({ itemRef: `${id}#${18 + i}`, examId: id, no: 18 + i, typeId, held, correctRate: RATES[i] }))
}
const none = { reservedExamIds: new Set<string>(), seenItemRefs: new Set<string>() }

describe('시작 묶음', () => {
  it('구간 경계', () => {
    expect([0.8, 0.79, 0.55, 0.54].map(starterBandOf)).toEqual(['easy', 'mid', 'mid', 'hard'])
  })
  it('쉬움 3 · 중간 3 · 어려움 2 — 유형은 한 번씩, 한 회차에서 2문항까지', () => {
    const pool = [...exam('2024', 202311), ...exam('2023', 202211), ...exam('M2309', 202309), ...exam('M2306', 202306)]
    const r = pickStarterSet(pool, none)
    expect(r.short).toBe(false)
    expect(r.items).toHaveLength(8)
    expect(new Set(r.items.map((i) => i.typeId)).size).toBe(8)
    const perExam = new Map<string, number>()
    for (const i of r.items) perExam.set(i.itemRef.split('#')[0], (perExam.get(i.itemRef.split('#')[0]) ?? 0) + 1)
    expect(Math.max(...perExam.values())).toBeLessThanOrEqual(2)
    const rateOf = new Map(pool.map((c) => [c.itemRef, c.correctRate]))
    expect(r.items.map((i) => starterBandOf(rateOf.get(i.itemRef) as number))).toEqual(['easy', 'easy', 'easy', 'mid', 'mid', 'mid', 'hard', 'hard'])
  })
  it('남겨 둘 회차 · 이미 본 문항 · 장문 · 듣기는 고르지 않는다', () => {
    const pool = [
      ...exam('2026', 202511), ...exam('2024', 202311), ...exam('2023', 202211), ...exam('2022', 202111), ...exam('2021', 202011),
      { itemRef: '2024#43', examId: '2024', no: 43, typeId: 'X-ORDER', held: 202311, correctRate: 0.3 },
      { itemRef: '2024#5', examId: '2024', no: 5, typeId: 'R-TOPIC', held: 202311, correctRate: 0.9 },
    ]
    const r = pickStarterSet(pool, { reservedExamIds: new Set(['2026']), seenItemRefs: new Set(['2024#26']) })
    const refs = r.items.map((i) => i.itemRef)
    expect(refs.some((x) => x.startsWith('2026#'))).toBe(false)
    expect(refs).not.toContain('2024#26')
    expect(refs).not.toContain('2024#43')
    expect(refs).not.toContain('2024#5')
  })
  it('같은 입력이면 같은 묶음, 결과에 정답률이 없다', () => {
    const pool = [...exam('2024', 202311), ...exam('2023', 202211), ...exam('2022', 202111), ...exam('2021', 202011)]
    const a = pickStarterSet(pool, none)
    expect(pickStarterSet([...pool].reverse(), none)).toEqual(a)
    expect(Object.keys(a.items[0]).sort()).toEqual(['itemRef', 'typeId'])
  })
  it('6문항을 못 채우면 short — 억지로 채우지 않는다', () => {
    const r = pickStarterSet(exam('2024', 202311), none)
    expect(r.items.length).toBeLessThanOrEqual(2)
    expect(r.short).toBe(true)
  })
})
