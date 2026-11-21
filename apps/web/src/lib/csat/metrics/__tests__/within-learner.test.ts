// apps/web/src/lib/csat/metrics/__tests__/within-learner.test.ts
import { describe, expect, it } from 'vitest'

import type { MetricAttempt } from '../../attempts/metrics'
import { compareWithinLearner } from '../within-learner'

const a = (o: Partial<MetricAttempt>): MetricAttempt => ({
  userId: 'u1', itemRef: 'P1', phase: 'practice', isCorrect: false, independent: true, synthetic: false,
  choice: 2, origin: 'app', src: null, sec: 40, answeredAt: '2026-11-15T00:00:00Z', ...o,
})
const TYPES: Record<string, string> = { P1: 'T-A', P2: 'T-A', X1: 'T-A', P3: 'T-B', X3: 'T-B' }
const run = (attempts: MetricAttempt[], includeSynthetic = false) =>
  compareWithinLearner({ attempts, typeOf: (id) => TYPES[id], includeSynthetic })

describe('compareWithinLearner', () => {
  it('기록이 없으면 null · 0', () => {
    const r = run([])
    expect(r.firstEncounter).toEqual({ rate: null, hits: 0, units: 0 })
    expect(r.transfer.rate).toBeNull()
    expect(r.delta).toBeNull()
  })

  it('첫 만남은 그 유형의 가장 이른 처음 판단 · 적용과 견준다', () => {
    const r = run([
      a({ itemRef: 'P2', isCorrect: true, answeredAt: '2026-11-16T00:00:00Z' }),
      a({ itemRef: 'P1', isCorrect: false, answeredAt: '2026-11-15T00:00:00Z' }),
      a({ itemRef: 'X1', phase: 'transfer', src: 'P1', isCorrect: true, answeredAt: '2026-11-17T00:00:00Z' }),
    ])
    expect(r.firstEncounter).toEqual({ rate: 0, hits: 0, units: 1 })
    expect(r.transfer).toEqual({ rate: 1, hits: 1, attempts: 1 })
    expect(r.delta).toBe(1)
    expect(r.units).toEqual({ better: 1, same: 0, worse: 0 })
    expect(r.learners).toBe(1)
    expect(r.types).toBe(1)
  })

  it('원 문항 판단이 없거나 그보다 앞선 적용 · 독립 아님 · 합성은 뺀다', () => {
    const r = run([
      a({ itemRef: 'P3', isCorrect: true }),
      a({ itemRef: 'X3', phase: 'transfer', src: 'P3', answeredAt: '2026-11-14T00:00:00Z' }),
      a({ itemRef: 'X1', phase: 'transfer', src: 'P1', answeredAt: '2026-11-17T00:00:00Z' }),
      a({ userId: 'u2', itemRef: 'P1', independent: false }),
      a({ userId: 's', itemRef: 'P1', synthetic: true }),
      a({ userId: 's', itemRef: 'X1', phase: 'transfer', src: 'P1', synthetic: true, answeredAt: '2026-11-17T00:00:00Z' }),
    ])
    expect(r.firstEncounter.units).toBe(0)
    expect(run([
      a({ userId: 's', itemRef: 'P1', synthetic: true }),
      a({ userId: 's', itemRef: 'X1', phase: 'transfer', src: 'P1', synthetic: true, answeredAt: '2026-11-17T00:00:00Z' }),
    ], true).firstEncounter.units).toBe(1)
  })

  it('학습자 · 유형 단위로 나눠 센다 · 유형 모름은 따로 센다', () => {
    const r = run([
      a({ itemRef: 'P1', isCorrect: true }),
      a({ itemRef: 'X1', phase: 'transfer', src: 'P1', isCorrect: false, answeredAt: '2026-11-17T00:00:00Z' }),
      a({ userId: 'u2', itemRef: 'P3', isCorrect: true }),
      a({ userId: 'u2', itemRef: 'X3', phase: 'transfer', src: 'P3', isCorrect: true, answeredAt: '2026-11-17T00:00:00Z' }),
      a({ itemRef: 'ZZ' }),
    ])
    expect(r.firstEncounter).toEqual({ rate: 1, hits: 2, units: 2 })
    expect(r.transfer).toEqual({ rate: 0.5, hits: 1, attempts: 2 })
    expect(r.units).toEqual({ better: 0, same: 1, worse: 1 })
    expect(r.learners).toBe(2)
    expect(r.unknownType).toBe(1)
  })
})
