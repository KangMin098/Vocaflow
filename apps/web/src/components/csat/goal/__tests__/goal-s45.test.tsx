// apps/web/src/components/csat/goal/__tests__/goal-s45.test.tsx
// 평가 고리(S45 §1 ④) — 그 칸의 교재를 다 풀었고 다음 교재(이웃)도 없을 때 계획 줄이 다음 길을 말한다. 다음 교재가 있으면 그 말은 없다.
import { describe, expect, it } from 'vitest'

import { offerOf, offersForCell } from '@/lib/csat/map/v5/bank'
import type { BankView } from '@/lib/csat/map/v5/bank-server'

import { GoalReachScreen } from '../GoalReachScreen'
import { renderScreen } from './bank-golden.fixture'

const P = '11111111-2222-4333-8444-555555555555', Q = '66666666-7777-4888-8999-aaaaaaaaaaaa'
const raw = (id: string, title: string, types: string[]) => offerOf({ id, title, basis: 'kice3', map_task: 'R3', item_types: types, units: 2, lessons_per_unit: 4, items_per_lesson: 2, lesson_minutes: 9, passage_band: 'in', passage_vl_avg: 3.1, edition: 1 })!
const render = (offers: BankView['offers']) => renderScreen(GoalReachScreen as never, { bank: { offers, week: null, lessons: {} } satisfies BankView })

describe('④ 다 푼 교재 · 다음 교재 없음', () => {
  it('정확한 교재를 다 풀었고 이웃도 없으면 「다음 교재는 아직 없어요」 와 다음 길', () => {
    const offers = offersForCell([raw(P, '주제 · 요지 연습 1', ['topic', 'main_point'])], 'kice3', 'R3-D2', new Set([P]))
    expect(offers.map((o) => [o.finished, o.next])).toEqual([[true, false]])
    const html = render({ 'R3-D2': offers })
    expect(html).toMatch(/data-testid="bank-all-done-R3-D2">이 칸의 교재를 다 풀었어요\. 다음 교재는 아직 없어요 — 「교재 빼기」 를 누르면 이 줄은 앱 밖에서 이 칸의 유형\([^)]*\)을 주 \d+문항 연습하는 줄로 이어 가요\. 칸이 채워졌는지는 다음 응답지로 봐요\.<\/p>/)
  })
  it('다음에 해 볼 교재(이웃)가 있으면 그 말은 없다 — 이웃 교재가 「다음에 해 볼 수 있는 것」 으로 보인다', () => {
    const offers = offersForCell([raw(P, '주제 · 요지 연습 1', ['topic', 'main_point']), raw(Q, '제목 · 요약 연습', ['title', 'summary'])], 'kice3', 'R3-D2', new Set([P]))
    expect(offers.some((o) => o.next)).toBe(true)
    const html = render({ 'R3-D2': offers })
    expect(html).not.toContain('bank-all-done-R3-D2')
    expect(html).toContain('이 칸의 교재를 다 풀었어요. 다음에 해 볼 수 있는 것')
  })
  it('아직 다 풀지 않았으면 그 말은 없다', () => {
    const html = render({ 'R3-D2': offersForCell([raw(P, '주제 · 요지 연습 1', ['topic', 'main_point'])], 'kice3', 'R3-D2') })
    expect(html).not.toContain('bank-all-done')
  })
})
