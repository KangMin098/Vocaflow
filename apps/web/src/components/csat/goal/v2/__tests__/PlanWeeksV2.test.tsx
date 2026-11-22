// apps/web/src/components/csat/goal/v2/__tests__/PlanWeeksV2.test.tsx
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { PlanWeeksV2 } from '../PlanWeeksV2'
import { viewOf } from './fixture'

const bank = { offers: { 'R3-D2': [{ id: 'p1', title: '빈칸 연습 1', units: 2, lessonsPerUnit: 4 }] }, week: null, lessons: {} } as never

describe('PlanWeeksV2', () => {
  it('계획 없으면 한 줄', () => {
    const html = renderToString(<PlanWeeksV2 view={viewOf({ planFrozen: false })} bank={null} />)
    expect(html).toContain('아래 계획을 확인하고 시작')
    expect(html).toMatch(/href="#plan-h"[^>]*data-testid="plan-v2-none-cta"/)
    expect(html).not.toContain('plan-v2-strip')
  })
  it('주차 띠 — 지난 · 이번 · 다음', () => {
    const html = renderToString(<PlanWeeksV2 view={viewOf()} bank={bank} />)
    expect(html).toMatch(/data-week="1" data-state="past"/)
    expect(html).toMatch(/aria-current="step" data-testid="plan-v2-week" data-week="2" data-state="now"/)
    expect(html).toMatch(/data-week="3" data-state="next"/)
  })
  it('이번 주 카드 — 교재 · 꼭지 · 까닭 · 바꾸기', () => {
    const html = renderToString(<PlanWeeksV2 view={viewOf()} bank={bank} onChange={() => {}} />)
    expect((html.match(/data-testid="plan-v2-card"/g) ?? []).length).toBe(2)
    expect(html).toContain('교재 「빈칸 연습 1」 · 이번 주 4꼭지 (전체 8꼭지)')
    expect(html).toContain('같은 유형을 두 번 틀렸어요')
    expect(html).toContain('주 6문항')
    expect((html.match(/data-testid="plan-v2-change"/g) ?? []).length).toBe(2)
  })
  it('계획은 있는데 이번 주 자리가 없으면 한 줄', () => {
    const v = viewOf({ progress: { week: 9, cells: [], planned: 0, done: 0, rate: null } })
    expect(renderToString(<PlanWeeksV2 view={v} bank={null} />)).toContain('이번 주에 나눠 둔 자리가 없어요')
  })
  it('onChange 없으면 바꾸기 단추 없음', () => {
    expect(renderToString(<PlanWeeksV2 view={viewOf()} bank={bank} />)).not.toContain('plan-v2-change')
  })
})
