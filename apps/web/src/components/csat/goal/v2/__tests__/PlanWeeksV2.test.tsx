// apps/web/src/components/csat/goal/v2/__tests__/PlanWeeksV2.test.tsx
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { bookLessonTotal, reasonOf, nextLessonOf, pickChoices, PlanWeeksV2, weekCounts } from '../PlanWeeksV2'
import { stepsOf } from '../../scene/scene-data'
import { viewOf } from './fixture'

const bank = { offers: { 'R3-D2': [{ id: 'p1', title: '빈칸 연습 1', units: 2, lessonsPerUnit: 4 }] }, week: null, lessons: {} } as never

describe('전체 꼭지 ↔ 길의 걸음 수', () => {
  const offer = { id: 'p1', units: 2, lessonsPerUnit: 4 }
  it('차례를 읽었으면 길과 같은 목록(stepsOf)의 수', () => {
    const rows = [{ done: true }, { done: false }, { done: false }]
    expect(bookLessonTotal({ lessons: { p1: rows } } as never, offer)).toBe(stepsOf(rows)!.total)
    expect(bookLessonTotal({ lessons: { p1: rows } } as never, offer)).toBe(3)
  })
  it('차례가 없으면 카탈로그 값', () => {
    expect(bookLessonTotal({ lessons: {} } as never, offer)).toBe(8)
    expect(bookLessonTotal(null, offer)).toBe(8)
  })
})

describe('까닭 한 줄 — 찍음 여부 모름은 기록 탭에서만', () => {
  const g = (facts: string[]) => viewOf({ guidance: [{ cell: 'R3-D2', facts, lacking: false, accumulate: '지금 3문항 중 1개 맞힘' }] } as never)
  it('그 사실은 카드에서 빼고 다음 사실', () => {
    expect(reasonOf(g(['찍음 표시를 받지 않은 기록이라 찍어서 맞힌 문항이 섞였을 수 있어요', '응답지 2회 가운데 2회에서 이 칸을 틀렸어요']), 'R3-D2' as never)).not.toContain('찍었는지')
  })
  it('그 사실 하나뿐이면 지금 수만(자료 부족이라 하지 않음)', () => {
    const r = reasonOf(g(['찍음 표시를 받지 않은 기록이라 찍어서 맞힌 문항이 섞였을 수 있어요']), 'R3-D2' as never)
    expect(r).toBe('지금 3문항 중 1개 맞힘')
  })
})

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
    expect(html.replace(/<!-- -->/g, '')).toMatch(/교재 준비 중 · 지금은 기출 \d+문항으로/)
    expect((html.match(/data-testid="plan-v2-change"/g) ?? []).length).toBe(1)
  })
  it('계획은 있는데 이번 주 자리가 없으면 한 줄', () => {
    const v = viewOf({ progress: { week: 9, cells: [], planned: 0, done: 0, rate: null } })
    expect(renderToString(<PlanWeeksV2 view={v} bank={null} />)).toContain('이번 주에 나눠 둔 자리가 없어요')
  })
  it('onChange 없으면 바꾸기 단추 없음', () => {
    expect(renderToString(<PlanWeeksV2 view={viewOf()} bank={bank} />)).not.toContain('plan-v2-change')
  })

  describe('풀기 — 교재를 넣은 줄', () => {
    const row = (lessonId: string, done: boolean) => ({ lessonId, unitNo: 1, lessonNo: Number(lessonId.slice(-1)), itemType: 'blank', estMinutes: 10, items: 4, done, correct: 0, attempted: 0, lastAt: null })
    const bank = { offers: {}, week: null, lessons: { p1: [row('l1', true), row('l2', false)] } } as never
    it('다음 꼭지는 마치지 않은 첫 꼭지', () => {
      expect(nextLessonOf(bank, 'p1')).toEqual({ href: '/csat/goal/lesson/p1/l2', label: '1단원 2꼭지 풀기' })
      expect(nextLessonOf(bank, 'none')).toBeNull()
    })
    it('이번 주 카드에 풀기', () => {
      const html = renderToString(<PlanWeeksV2 view={viewOf()} bank={bank} />)
      expect(html).toContain('href="/csat/goal/lesson/p1/l2"')
      expect(html).not.toContain('plan-v2-later-books')
    })
    it('교재 칸이 이번 주 슬롯에 없어도(1440 막다른 길) 풀기가 남는다', () => {
      const html = renderToString(<PlanWeeksV2 view={viewOf({ progress: { week: 3, cells: [], planned: 1, done: 0, rate: null } })} bank={bank} />)
      expect(html).toMatch(/data-testid="plan-v2-later-book" data-cell="R3-D2"/)
      expect(html).toContain('href="/csat/goal/lesson/p1/l2"')
    })
  })
})

describe('카드에서 교재 넣기(물음 5)', () => {
  const offers = { 'R2-D3': [{ id: 'p2', title: '순서 연습', units: 1, lessonsPerUnit: 6, fit: 'exact', finished: false }] }
  it('교재가 없는 줄에 교재가 있으면 이름 · 꼭지 · 「이 교재 넣기」', () => {
    const html = renderToString(<PlanWeeksV2 view={viewOf()} bank={{ offers, week: null, lessons: {} } as never} onPick={() => {}} onChange={() => {}} />)
    expect(html.replace(/<!-- -->/g, '')).toContain('「순서 연습」 · 6꼭지')
    expect(html).toContain('data-testid="plan-v2-add-R2-D3"')
    expect((html.match(/data-testid="plan-v2-change"/g) ?? []).length).toBe(1)
  })
  it('같은 칸 정확 단 권이 둘 이상이면 「다른 권 n」 — 권마다 단추(V 08:45)', () => {
    const two = { 'R2-D3': [
      { id: 'p2', title: '순서 연습 · 1권', units: 1, lessonsPerUnit: 6, fit: 'exact', tier: 'exact', finished: false },
      { id: 'p3', title: '순서 연습 · 2권', units: 1, lessonsPerUnit: 6, fit: 'exact', tier: 'exact', finished: false },
    ] }
    const html = renderToString(<PlanWeeksV2 view={viewOf()} bank={{ offers: two, week: null, lessons: {} } as never} onPick={() => {}} />).replace(/<!-- -->/g, '')
    expect(html).toContain('다른 권 1')
    expect(html).toContain('data-testid="plan-v2-add-other-p3"')
    expect(html).toContain('aria-label="')
    expect(html).not.toContain('plan-v2-add-other-p2')
  })
  it('권이 하나뿐이면 「다른 권」 없음', () => {
    expect(renderToString(<PlanWeeksV2 view={viewOf()} bank={{ offers: { 'R2-D3': [{ ...offers['R2-D3'][0], tier: 'exact' }] }, week: null, lessons: {} } as never} onPick={() => {}} />)).not.toContain('plan-v2-other-books')
  })
  it('onPick 없으면 넣기 단추 없음', () => {
    expect(renderToString(<PlanWeeksV2 view={viewOf()} bank={{ offers, week: null, lessons: {} } as never} />)).not.toContain('plan-v2-add')
  })
  it('pickChoices — 그 칸에만 교재 · 다른 줄은 그대로', () => {
    const c = pickChoices(viewOf(), 'R2-D3', { id: 'p2', title: '순서 연습', fit: 'exact' })
    expect(c.map((x) => x.cell)).toEqual(['R3-D2', 'R2-D3'])
    expect(c[1].product).toMatchObject({ id: 'p2', lessonsPerWeek: 4 })
    expect(c[0].product?.id).toBe('p1')
    expect(c.map((x) => x.priority)).toEqual([0, 1])
  })
})

describe('주 띠 숫자 셋(검수 15:45 가)', () => {
  it('자리 수 · 교재 꼭지 · 분 — 자리 이름은 누르기 전엔 없다', () => {
    const v = viewOf()
    expect(weekCounts(v, v.alloc!.weeks[1])).toEqual({ cells: 2, lessons: 4, minutes: 90 })
    const html = renderToString(<PlanWeeksV2 view={v} bank={null} />).replace(/<!-- -->/g, '')
    expect(html).toContain('학습 자리 2개 · 교재 4꼭지')
    expect(html).not.toContain('교재 4꼭지 · 약 90분')
    expect(html).toContain('aria-expanded="false" data-testid="plan-v2-week-toggle"')
    expect(html).not.toContain('plan-v2-week-cells')
  })
})

describe('교재 이름 꼬리 떼기(N 16:07)', () => {
  it('카드 · 넣기 단추의 이름에 「(원장 …)」 이 없다', () => {
    const v = viewOf()
    ;(v.lines[0] as { product: { title: string } }).product.title = '빈칸 연습 1(원장 구간)'
    const offers = { 'R2-D3': [{ id: 'p2', title: '순서 연습(원장 토막)', units: 1, lessonsPerUnit: 6, fit: 'exact', finished: false }] }
    const html = renderToString(<PlanWeeksV2 view={v} bank={{ offers, week: null, lessons: {} } as never} onPick={() => {}} />)
    expect(html).not.toContain('원장')
    expect(html).toContain('「빈칸 연습 1」')
  })
})
