// apps/web/src/components/csat/goal/v2/__tests__/noBook.test.tsx
// 교재 0권 자리의 다음 행동 하나(검수 16:45 ②)
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { cellTypeMix } from '@/lib/csat/map/v5/bank'

import { DiagnosisMapV2 } from '../DiagnosisMapV2'
import { noBookNext, noExactBook } from '../noBook'
import { PlanWeeksV2 } from '../PlanWeeksV2'
import { viewOf } from './fixture'

const flat = (h: string) => h.replace(/<!-- -->/g, '')
const neighbor = { id: 'n1', title: '순서 연습(원장 구간)', units: 1, lessonsPerUnit: 6, fit: 'harder', tier: 'neighbor', finished: false }

describe('noBookNext', () => {
  it('이웃 교재가 있으면 그 교재로 먼저(꼬리 뗀 이름)', () => {
    const nb = noBookNext('kice3', 'R2-D2', [neighbor as never])
    expect(nb.kind).toBe('neighbor')
    expect(nb.says).toBe('교재 준비 중 · 비슷한 교재 「순서 연습」 로 먼저')
  })
  it('교재가 없으면 그 자리 기출 수 · 가장 많은 유형의 기출 목록으로', () => {
    const mix = cellTypeMix('kice3', 'R2-D2')
    const n = mix.reduce((a, m) => a + m.n, 0)
    const nb = noBookNext('kice3', 'R2-D2', [])
    expect(nb).toMatchObject({ kind: 'past', items: n, href: `/csat/browse?type=${mix[0].type}` })
    expect(nb.says).toBe(`교재 준비 중 · 지금은 기출 ${n}문항으로`)
  })
  it('noExactBook — 없음 · 이웃만이면 참', () => {
    expect(noExactBook([])).toBe(true)
    expect(noExactBook([neighbor as never])).toBe(true)
    expect(noExactBook([{ ...neighbor, tier: 'exact' } as never])).toBe(false)
  })
})

describe('주 카드 · 지도 펼침 — 막다른 길 대신 행동 하나', () => {
  it('주 카드: 교재 없는 자리 → 「지금은 기출 n문항으로」 + 기출 보기 링크(바꾸기 단추 없음)', () => {
    const html = flat(renderToString(<PlanWeeksV2 view={viewOf()} bank={{ offers: {}, week: null, lessons: {} } as never} onChange={() => {}} />))
    const card = html.slice(html.indexOf('data-cell="R2-D3"'))
    expect(card).toMatch(/교재 준비 중 · 지금은 기출 \d+문항으로/)
    expect(card).toContain('data-testid="plan-v2-past"')
    expect(card).toContain('href="/csat/browse?type=')
    expect(card.slice(0, card.indexOf('</li>'))).not.toContain('plan-v2-change')
  })
  it('지도 펼침: 교재 없는 자리 → 같은 한 줄 + 링크', () => {
    const html = flat(renderToString(<DiagnosisMapV2 view={viewOf()} bank={{ offers: {}, week: null, lessons: {} } as never} targetGrade={null} defaultCell="R2-D3" />))
    expect(html).toMatch(/data-kind="past">교재 준비 중 · 지금은 기출 \d+문항으로/)
    expect(html).toContain('data-testid="map-v2-past"')
  })
})
