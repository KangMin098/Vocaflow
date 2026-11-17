// apps/web/src/lib/csat/goal-sim/__tests__/policy.test.ts
// S38 — 2주 점검 칸 판정 안(가상 학습자 도구 전용 감싸기). 판정 규칙(3문항 · 0.75)은 정본 그대로 · 안마다 쓰는 응답지 묶음만 다르다.
import { describe, expect, it } from 'vitest'

import type { LearnerRecord } from '@/lib/csat/map/v5/cells'
import type { CheckResult } from '@/lib/csat/map/v5/check'
import type { CellId } from '@/lib/csat/map/v5/definition'

import { judgeByPolicy, newPolicyState, policyOf, POLICIES } from '../policy'

const CELL: CellId = 'R3-D2'
/** 그 칸 문항 k 개(앞에서 c 개 맞힘)가 든 응답지 */
const sheet = (day: number, k: number, c: number): LearnerRecord => ({
  id: `s${day}`, kind: 'exam', takenAt: new Date(Date.UTC(2026, 9, 1 + day, 3)).toISOString(), enteredAt: new Date(Date.UTC(2026, 9, 1 + day, 4)).toISOString(), marksAsked: true,
  items: Array.from({ length: k }, (_, i) => ({ itemId: `x${day}-${i}`, task: 'R3' as const, level: 2 as const, correct: i < c, mark: 'none' as const, seenBefore: false })),
})
const at = (day: number) => new Date(Date.UTC(2026, 9, 1 + day, 12)).toISOString()
const product = (outcome: CheckResult['outcome']): CheckResult => ({ cell: CELL, outcome, message: '', proposals: [{ kind: 'keep_basic', method: 'basic', label: '같은 방법 유지' }], before: { state: 'insufficient', count: [0, 0] }, after: { state: 'insufficient', count: [0, 0] } } as CheckResult)
const judge = (id: string, st: ReturnType<typeof newPolicyState>, records: LearnerRecord[], since: number, asOf: number, out: CheckResult['outcome'] = 'insufficient') =>
  judgeByPolicy(policyOf(id), st, { cell: CELL, since: at(since), asOf: at(asOf), records, method: 'basic', methodHistory: [], product: product(out) })

describe('안 0 — 지금은 제품 판정 그대로', () => {
  it('제품이 낸 결과를 바꾸지 않는다', () => {
    expect(judge('now', newPolicyState(), [], 0, 14, 'insufficient').outcome).toBe('insufficient')
    expect(judge('now', newPolicyState(), [], 0, 14, 'filled').outcome).toBe('filled')
  })
})

describe('안 1 — 누적 창', () => {
  const recs = [sheet(0, 2, 2), sheet(14, 1, 0), sheet(28, 1, 1)]
  it('최근 K 회를 합쳐 3문항이 모이면 판정한다 · 주기 시작과 무관', () => {
    expect(judge('window2', newPolicyState(), recs, 27, 29).outcome).toBe('insufficient') // 최근 2회 = 2문항
    const j = judge('window3', newPolicyState(), recs, 27, 29)
    expect(j.n).toBe(4)
    expect(j.outcome).toBe('filled') // 무게: 28일 1(1/1) · 14일 0.5(0/1) · 0일 0.25(2/2) → (1+0+0.5)/(1+0.5+0.5)=0.75
  })
  it('새 것에 무게 — 같은 문항 수라도 최근이 틀리면 안 채워짐', () => {
    expect(judge('window3', newPolicyState(), [sheet(0, 2, 2), sheet(14, 1, 1), sheet(28, 1, 0)], 27, 29).outcome).toBe('not_filled')
  })
})

describe('안 2 — 칸 판정 4주 간격', () => {
  it('그 칸 점검 두 번에 한 번만 판정하고(그 사이는 미룸) 4주 치 응답지를 본다', () => {
    const st = newPolicyState(), recs = [sheet(15, 2, 2), sheet(29, 1, 1)]
    expect(judge('every4', st, recs, 14, 28).outcome).toBe('deferred')
    const j = judge('every4', st, recs, 28, 42)
    expect(j.n).toBe(3)
    expect(j.outcome).toBe('filled')
  })
})

describe('안 3 — 두 층', () => {
  it('3문항 미만은 「모으는 중」(막다른 「자료 부족」 이 아니다) · 주기를 넘어 이어 모아 판정한다', () => {
    const st = newPolicyState()
    expect(judge('twoLayer', st, [sheet(13, 1, 1)], 1, 15).outcome).toBe('collecting')
    expect(judge('twoLayer', st, [sheet(13, 1, 1), sheet(27, 1, 1)], 15, 29).outcome).toBe('collecting')
    const j = judge('twoLayer', st, [sheet(13, 1, 1), sheet(27, 1, 1), sheet(41, 1, 0)], 29, 43)
    expect([j.outcome, j.n]).toEqual(['not_filled', 3])
    // 판정한 뒤로는 다시 모은다
    expect(judge('twoLayer', st, [sheet(13, 1, 1), sheet(27, 1, 1), sheet(41, 1, 0), sheet(55, 1, 1)], 43, 57).outcome).toBe('collecting')
  })
  it('안 1 + 3 — 마지막 판정 뒤 응답지 ∪ 최근 3회', () => {
    expect(judge('twoLayerWindow3', newPolicyState(), [sheet(0, 2, 2), sheet(14, 1, 1)], 13, 15).outcome).toBe('filled')
  })
  it('안 목록 — 여섯(지금 · 누적 2 · 3 · 4주 · 두 층 · 두 층 + 누적 3)', () => {
    expect(POLICIES.map((p) => p.id)).toEqual(['now', 'window2', 'window3', 'every4', 'twoLayer', 'twoLayerWindow3'])
  })
})
