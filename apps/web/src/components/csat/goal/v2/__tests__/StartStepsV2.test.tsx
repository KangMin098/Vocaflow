// apps/web/src/components/csat/goal/v2/__tests__/StartStepsV2.test.tsx
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { StartStepsV2 } from '../StartStepsV2'

const draw = (hasSheet: boolean, hasGoal: boolean, hasDate: boolean) =>
  renderToStaticMarkup(<StartStepsV2 stage="need_goal" hasGoal={hasGoal} hasSheet={hasSheet} hasDate={hasDate} />)
const statuses = (html: string) => [...html.matchAll(/data-step="(\w+)" data-status="(\w+)"/g)].map((m) => `${m[1]}:${m[2]}`)
const ctas = (html: string) => [...html.matchAll(/<a\b[^>]*data-testid="start-steps-cta"[^>]*>/g)].map((m) => m[0])
const text = (html: string) => html.replace(/<[^>]+>/g, '')

describe('StartStepsV2 — 시작 세 걸음 띠', () => {
  it('아무것도 없으면 ① 목표가 지금 · 단추는 #goal-h 하나(머리의 오늘 할 일과 같은 첫 행동)', () => {
    const html = draw(false, false, false)
    expect(html).toContain('data-testid="start-steps"')
    expect(statuses(html)).toEqual(['goal:now', 'date:todo', 'sheet:todo'])
    expect(ctas(html)).toHaveLength(1)
    expect(ctas(html)[0]).toContain('href="#goal-h"')
    expect(text(html)).toContain('지금')
    expect(text(html)).toContain('남음')
  })

  it('응답지만 있으면 ③ 끝남 ✓ · ① 목표가 지금(#goal-h)', () => {
    const html = draw(true, false, false)
    expect(statuses(html)).toEqual(['goal:now', 'date:todo', 'sheet:done'])
    expect(text(html)).toContain('끝남 ✓')
    expect(ctas(html)[0]).toContain('href="#goal-h"')
    expect(html).toMatch(/data-step="goal" data-status="now" aria-current="step"/)
  })

  it('응답지 · 목표가 있으면 ② 기간이 지금', () => {
    const html = draw(true, true, false)
    expect(statuses(html)).toEqual(['goal:done', 'date:now', 'sheet:done'])
    expect(ctas(html)[0]).toContain('href="#goal-h"')
  })

  it('목표·기간이 있고 응답지가 없으면 ③ 시험 결과가 지금(#rec-h)', () => {
    const h = draw(false, true, true)
    expect(statuses(h)).toEqual(['goal:done', 'date:done', 'sheet:now'])
    expect(ctas(h)[0]).toContain('href="#rec-h"')
  })

  it('모두 끝나면 그리지 않는다', () => {
    expect(renderToStaticMarkup(<StartStepsV2 stage="ready" hasGoal hasSheet hasDate />)).toBe('')
  })

  it('단추는 44px · focus-visible · 한글 break-keep', () => {
    const html = draw(false, false, false)
    expect(ctas(html)[0]).toContain('min-h-[44px]')
    expect(ctas(html)[0]).toContain('focus-visible:')
    expect(html).toContain('break-keep')
  })
})
