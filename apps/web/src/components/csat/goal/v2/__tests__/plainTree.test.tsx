// apps/web/src/components/csat/goal/v2/__tests__/plainTree.test.tsx
// 새 화면(screenV2)에서 옛 컴포넌트 글자를 쉬운 말로 — 꺼짐이면 글자 그대로
import { describe, expect, it } from 'vitest'

import { offerOf, offersForCell } from '@/lib/csat/map/v5/bank'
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
    // 처음 화면(06 묶음 4)의 주 단추 「응답지 넣기」와 강의 글자 단추 「왜 응답지예요?」(묶음 6 L1)만 예외 — 그 밖에는 「응답지」 · 「칸」이 없다
    expect(on).toContain('data-testid="first-entry"')
    expect(text(on).replace('응답지 넣기', '').replace('왜 응답지예요?', '')).not.toMatch(/응답지|(?<!빈)칸/)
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

describe('검수 15:45 — 계획 표 안 주 문단 · 교재 줄', () => {
  const on = renderScreen(GoalReachScreen as never, { screenV2: true })
  const off = renderScreen(GoalReachScreen as never)
  it('켜짐 — 주 문단(data-testid="week") 대신 띠 · 교재는 한 줄 + 자세히 접힘', () => {
    expect(on).not.toContain('data-testid="week"')
    if (on.includes('data-testid="bank-offer"')) {
      expect(on).toContain('data-testid="bank-offer-line"')
      expect(on).toMatch(/<details[^>]*data-testid="bank-offer-more"/)
    }
  })
  it('꺼짐 — 주 문단 · 교재 설명 그대로', () => {
    expect(off).toContain('data-testid="week"')
    expect(off).not.toContain('bank-offer-line')
  })
})

describe('검수 15:45 나 — 교재 줄(교재가 있을 때)', () => {
  const o = offerOf({ id: '11111111-2222-4333-8444-000000000901', title: '순서 연습 A', basis: 'kice3', map_task: 'R2', item_types: ['order', 'insert'], units: 2, lessons_per_unit: 4, items_per_lesson: 2, lesson_minutes: 9, passage_band: 'in', passage_vl_avg: 3, edition: 1 })!
  const bank = { offers: { 'R2-D2': offersForCell([o], 'kice3', 'R2-D2') }, week: null, lessons: {} }
  it('켜짐 — 교재 선택 팝업 진입 · 꺼짐 — 옛 설명', () => {
    const on = renderScreen(GoalReachScreen as never, { screenV2: true, bank }).replace(/<!-- -->/g, '')
    const off = renderScreen(GoalReachScreen as never, { bank })
    expect(on).toContain('data-testid="plan-book-choose-R2-D2"')
    expect(on).not.toContain('data-testid="bank-offer-line"')
    expect(off).not.toContain('plan-book-choose-R2-D2')
  })
})
