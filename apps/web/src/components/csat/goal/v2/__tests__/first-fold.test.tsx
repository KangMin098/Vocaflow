// apps/web/src/components/csat/goal/v2/__tests__/first-fold.test.tsx
// 처음 온 학습자 — 지금 걸음 하나만 펼치고 기준 · 시험 기록은 접는다(검수 15:45 ②)
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { firstSetupStep, FirstFold } from '../../GoalReachScreen'

describe('처음 온 학습자 접기', () => {
  it('지금 걸음 — 목표 → 기간 → 시험 결과 · 다 넣으면 null', () => {
    expect(firstSetupStep({ hasGoal: false, hasDate: false, hasSheet: false })).toBe('goal')
    expect(firstSetupStep({ hasGoal: true, hasDate: false, hasSheet: false })).toBe('date')
    expect(firstSetupStep({ hasGoal: true, hasDate: true, hasSheet: false })).toBe('sheet')
    expect(firstSetupStep({ hasGoal: true, hasDate: true, hasSheet: true })).toBeNull()
  })
  it('접으면 닫힌 details · 아니면 그대로', () => {
    const folded = renderToStaticMarkup(<FirstFold on title="지도의 기준" testid="fold-basis"><p>긴 설명</p></FirstFold>)
    expect(folded).toMatch(/^<details[^>]*data-testid="fold-basis"><summary[^>]*min-h-\[44px\][^>]*>지도의 기준<\/summary>/)
    expect(folded).not.toContain(' open')
    expect(renderToStaticMarkup(<FirstFold on={false} title="x" testid="y"><p>긴 설명</p></FirstFold>)).toBe('<p>긴 설명</p>')
  })
})
