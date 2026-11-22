// apps/web/src/components/csat/goal/v2/__tests__/plainTree.test.tsx
// 새 화면(screenV2)에서 옛 컴포넌트 글자를 쉬운 말로 — 꺼짐이면 글자 그대로
import { describe, expect, it } from 'vitest'

import { plainText } from '@/lib/csat/map/v5/plain-words'

import { GoalReachScreen } from '../../GoalReachScreen'
import { renderScreen } from '../../__tests__/bank-golden.fixture'

const text = (html: string) => html.replace(/<[^>]+>/g, ' ')

describe('plainText', () => {
  it('옛말과 「칸」 뒤 조사를 맞춘다', () => {
    expect(plainText('채울 칸은 아직 안정이 아닌 칸이에요')).toBe('채울 자리는 아직 안정이 아닌 자리예요')
    expect(plainText('필요 칸을 응답지로 봐요')).toBe('필요한 자리를 시험 결과로 봐요')
    expect(plainText('안정(문항 적음) · 모으는 중')).toBe('맞히는 중 · 문항이 더 필요 · 문항 모으는 중')
    expect(plainText('기준표')).toBe('등급별 필요 자리 표')
    expect(plainText('빈칸 · 함축 추론 칸')).toBe('빈칸 · 함축 추론 자리')
  })
})

describe('GoalReachScreen 옛 컴포넌트 글자', () => {
  const off = renderScreen(GoalReachScreen as never)
  const on = renderScreen(GoalReachScreen as never, { screenV2: true })
  it('꺼짐은 옛말 그대로', () => {
    expect(text(off)).toContain('채울 칸')
  })
  it('켜짐은 계획 · 채울 자리 목록에 옛말 「칸」 · 「응답지」 가 없다', () => {
    const plan = text(on.slice(on.indexOf('data-testid="plan"')))
    const gap = text(on.slice(on.indexOf('data-testid="gap"'), on.indexOf('data-testid="plan"')))
    expect(gap).toContain('채울 자리')
    expect(gap).not.toMatch(/채울 칸|필요 칸/)
    expect(plan).not.toContain('응답지')
    expect(plan).not.toMatch(/이 칸에 맞는 교재/)
  })
})

describe('기준 고르기 · 짧은 확인 · 다른 기준 지도', () => {
  it('켜짐 — 기준 고르기 화면에 「응답지」 가 없다', () => {
    const on = renderScreen(GoalReachScreen as never, { screenV2: true, basis: { current: null, suggested: null, tracks: [] } })
    const off = renderScreen(GoalReachScreen as never, { basis: { current: null, suggested: null, tracks: [] } })
    expect(text(on)).not.toMatch(/응답지|(?<!빈)칸/)
    expect(text(off)).not.toBe(text(on))
  })
})

describe('물음 5 — 긴 목록 접기', () => {
  it('켜짐 — 채울 자리 목록은 접힘 · 주 카드가 그 위 · 계획 표는 굳은 계획이면 접힘', () => {
    const on = renderScreen(GoalReachScreen as never, { screenV2: true })
    expect(on).toMatch(/<details[^>]*data-testid="gap-details"/)
    const gap = on.indexOf('data-testid="gap-details"')
    const weeks = Math.max(on.indexOf('data-testid="plan-v2"'), on.indexOf('data-testid="plan-v2-none"'))
    expect(weeks).toBeGreaterThan(-1)
    expect(weeks).toBeLessThan(gap)
  })
  it('꺼짐 — 접지 않는다', () => {
    const off = renderScreen(GoalReachScreen as never)
    expect(off).not.toContain('gap-details')
    expect(off).not.toContain('plan-details')
  })
})
