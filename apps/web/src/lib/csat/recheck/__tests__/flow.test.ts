// apps/web/src/lib/csat/recheck/__tests__/flow.test.ts
import { describe, expect, it } from 'vitest'

import type { ItemAnswer } from '../../attempts/item-answer'
import { recheckFlowOf, withRecheckResult } from '../flow'

const a = (p: Partial<ItemAnswer>): ItemAnswer => ({ attemptId: 'x', itemRef: '2025#31', phase: 'practice', isCorrect: true, choice: 1, evidenceSentence: null, evidenceMatch: null, origin: 'app', src: null, answeredAt: '2026-11-01T00:00:00Z', ...p })

describe('recheckFlowOf', () => {
  it('처음 · 적용 · 재확인을 원 문항 기준으로 묶는다(단계마다 가장 이른 시도)', () => {
    const xs = [
      a({ isCorrect: false }),
      a({ itemRef: '2024#30', phase: 'transfer', src: '2025#31', isCorrect: true, answeredAt: '2026-11-03T00:00:00Z' }),
      a({ itemRef: '2024#29', phase: 'transfer', src: '2025#31', isCorrect: false, answeredAt: '2026-11-02T00:00:00Z' }),
      a({ itemRef: '2023#33', phase: 'delayed', src: '2025#31', isCorrect: false, answeredAt: '2026-11-05T00:00:00Z' }),
      a({ itemRef: '2022#31', phase: 'practice', isCorrect: true }),
    ]
    expect(recheckFlowOf('2025#31', xs)).toEqual({ first: false, apply: false, recheck: false })
  })
  it('기록이 없으면 모두 null', () => {
    expect(recheckFlowOf('2025#31', [])).toEqual({ first: null, apply: null, recheck: null })
  })
  it('제출 응답이 재확인을 덮는다 · 흐름이 없어도 빈 상태에서 시작', () => {
    expect(withRecheckResult(null, true)).toEqual({ first: null, apply: null, recheck: true })
    expect(withRecheckResult({ first: true, apply: null, recheck: false }, null)).toEqual({ first: true, apply: null, recheck: false })
  })
})
