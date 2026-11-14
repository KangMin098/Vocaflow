// apps/web/src/lib/csat/attempts/__tests__/metrics.test.ts
import { describe, expect, it } from 'vitest'

import { computeItemAnswerMetrics, type MetricAttempt, type MetricSession } from '../metrics'

const SINCE = '2026-11-14T00:00:00Z'
const a = (o: Partial<MetricAttempt>): MetricAttempt => ({
  userId: 'u1', itemRef: '2026#34', phase: 'practice', isCorrect: false, independent: true, synthetic: false,
  choice: 2, origin: 'app', src: null, sec: 40, answeredAt: '2026-11-15T00:00:00Z', ...o,
})
const s = (o: Partial<MetricSession>): MetricSession => ({ userId: 'u1', itemRef: '2025#31', helpLevel: 'viewed_first', synthetic: false, startedAt: '2026-11-15T01:00:00Z', ...o })
const run = (attempts: MetricAttempt[], sessions: MetricSession[] = [], traps: [string, string][] = [], includeSynthetic = false) =>
  computeItemAnswerMetrics({ attempts, sessions, traps: new Map(traps), judgeable: (id) => !id.startsWith('H'), since: SINCE, includeSynthetic })

describe('computeItemAnswerMetrics', () => {
  it('기록이 없으면 비율은 null(0% 가 아니다) · 수는 0', () => {
    const m = run([])
    expect(m.transferAccuracy).toEqual({ rate: null, hits: 0, attempts: 0, items: 0, learners: 0 })
    expect(m.skip.rate).toBeNull()
    expect(m.secPerItem.median).toBeNull()
  })

  it('적용 정답률 — 원 문항에 독립 첫 판단이 있고 그 뒤에 한 적용만 센다', () => {
    const m = run([
      a({}),
      a({ itemRef: '2024#34', phase: 'transfer', src: '2026#34', isCorrect: true, answeredAt: '2026-11-15T00:10:00Z' }),
      // 원 문항 판단이 없는 적용(건너뛴 뒤 푼 것) — 세지 않는다
      a({ userId: 'u2', itemRef: '2024#34', phase: 'transfer', src: '2026#34', isCorrect: true }),
      // 원 문항 판단보다 앞선 적용 — 세지 않는다
      a({ itemRef: '2023#31', phase: 'transfer', src: '2026#34', isCorrect: false, answeredAt: '2026-11-14T12:00:00Z' }),
    ])
    expect(m.transferAccuracy).toEqual({ rate: 1, hits: 1, attempts: 1, items: 1, learners: 1 })
    expect(m.excluded.noSourceAttempt).toBe(2)
  })

  it('같은 오답 재선택률 — 둘 다 틀리고 두 선지의 계열을 다 알 때만 분모', () => {
    const src = a({ choice: 2 })
    const same = a({ itemRef: '2024#34', phase: 'transfer', src: '2026#34', choice: 5, answeredAt: '2026-11-15T00:10:00Z' })
    const other = a({ userId: 'u2', itemRef: '2024#34', phase: 'transfer', src: '2026#34', choice: 1, answeredAt: '2026-11-15T00:10:00Z' })
    const unknown = a({ userId: 'u3', itemRef: '2023#31', phase: 'transfer', src: '2026#34', choice: 4, answeredAt: '2026-11-15T00:10:00Z' })
    const m = run(
      [src, same, a({ userId: 'u2', choice: 2 }), other, a({ userId: 'u3', choice: 2 }), unknown],
      [],
      [['2026#34:2', '범위 과대'], ['2024#34:5', '범위 과대'], ['2024#34:1', '무관']],
    )
    expect(m.sameTrapReselect).toMatchObject({ rate: 0.5, hits: 1, attempts: 2, unknownTrap: 1 })
  })

  it('재확인 정답률', () => {
    const m = run([
      a({}),
      a({ itemRef: '2022#32', phase: 'delayed', src: '2026#34', isCorrect: true, answeredAt: '2026-11-16T01:00:00Z' }),
      a({ userId: 'u2' }),
      a({ userId: 'u2', itemRef: '2022#32', phase: 'delayed', src: '2026#34', isCorrect: false, answeredAt: '2026-11-16T01:00:00Z' }),
    ])
    expect(m.delayedAccuracy).toMatchObject({ rate: 0.5, hits: 1, attempts: 2, items: 1, learners: 2 })
  })

  it('건너뛰기 비율 — 해설 먼저 세션 중 처음 판단이 없는 (학습자, 문항). 도입 전 · 판단을 받지 않는 문항은 뺀다', () => {
    const m = run(
      [a({}), a({ itemRef: '2025#33' })],
      [
        s({}), s({}), // 같은 문항을 두 번 열어도 한 번
        s({ itemRef: '2026#34' }), // 판단을 남긴 문항 — 건너뜀 아님
        s({ itemRef: 'H2503G3#30' }), // 판단을 받지 않는 문항
        s({ itemRef: '2022#31', startedAt: '2026-11-01T00:00:00Z' }), // 도입 전
        s({ itemRef: '2021#31', helpLevel: 'independent' }),
      ],
    )
    expect(m.skip).toEqual({ rate: 1 / 3, skipped: 1, judged: 2, items: 3, learners: 1 })
  })

  it('합성 계정 · 독립이 아닌 시도는 빼고, 뺀 수를 알려 준다', () => {
    const rows = [a({}), a({ userId: 'syn', synthetic: true }), a({ userId: 'u9', independent: false, isCorrect: true })]
    const m = run(rows, [s({ userId: 'syn', synthetic: true })])
    expect(m.counted.practice).toBe(1)
    expect(m.excluded).toMatchObject({ synthetic: 1, notIndependent: 1 })
    expect(m.skip.skipped).toBe(0)
    const dev = run(rows, [s({ userId: 'syn', synthetic: true })], [], true)
    expect(dev.counted.practice).toBe(2)
    expect(dev.skip.skipped).toBe(1)
  })

  it('문항당 소요 시간 — 앱에서 고른 처음 판단의 중앙값(시험 기록 출처는 시간 없음)', () => {
    const m = run([a({ sec: 10 }), a({ userId: 'u2', sec: 50 }), a({ userId: 'u3', sec: 30 }), a({ userId: 'u4', origin: 'exam', sec: null })])
    expect(m.secPerItem).toEqual({ median: 30, attempts: 3 })
  })
})
