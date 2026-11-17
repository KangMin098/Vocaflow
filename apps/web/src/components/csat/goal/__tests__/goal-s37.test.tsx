// apps/web/src/components/csat/goal/__tests__/goal-s37.test.tsx
// S37(v5-canon-1.12) 화면 — 규칙 B 의 교재 줄 · 작업 F S-1 · S-2 의 말(계산값은 그대로).
//   · 이웃 교재: 붙는 꼴의 말 · data-fit · 셋까지 + 「더 보기」 · 넣을 때 fit 을 실어 보낸다(서버가 다시 낸다)
//   · S-1 채울 칸 0 인데 점수 미달: 「채울 칸이 남아 있지 않아요」 대신 까닭 · 제목은 「순조」 가 아니라 「확인할 때」
//   · S-1 목표를 정할 때: 그 기준에 칸 기준표가 없는 등급을 밝힌다
import { describe, expect, it } from 'vitest'

import { offerOf, offersForCell, type BankOffer } from '@/lib/csat/map/v5/bank'
import type { BankView } from '@/lib/csat/map/v5/bank-server'
import { marginCells, type Grade } from '@/lib/csat/map/v5/definition'

import { GoalReachScreen } from '../GoalReachScreen'
import { renderScreen, VIEW } from './bank-golden.fixture'

const render = (extra: Record<string, unknown> = {}) => renderScreen(GoalReachScreen as never, extra)
let seq = 0
const offer = (types: string[], over: Record<string, unknown> = {}): BankOffer => {
  seq++
  return offerOf({ id: `11111111-2222-4333-8444-${String(seq).padStart(12, '0')}`, title: `순서 연습 ${seq}`, basis: 'kice3', map_task: 'R2', item_types: types, units: 2, lessons_per_unit: 4, items_per_lesson: 2, lesson_minutes: 9, passage_band: 'in', passage_vl_avg: 3, edition: 1, ...over })!
}

describe('규칙 B — 이웃 교재 줄', () => {
  // R2-D2 에는 정확히 닿는 유형이 없다 → 순서 · 문장 넣기(D3) 교재가 「한 단계 어려운 유형」 으로 보인다
  const four = offersForCell([offer(['order', 'insert']), offer(['order']), offer(['insert']), offer(['order', 'insert'])], 'kice3', 'R2-D2')
  const html = render({ bank: { offers: { 'R2-D2': four }, week: null, lessons: {} } satisfies BankView })
  const cell = html.slice(html.indexOf('data-testid="plan-material-R2-D2"'))
  it('셋까지 보이고 나머지는 「더 보기」(펼침 상태를 밝힌다)', () => {
    expect((cell.match(/data-testid="bank-offer"/g) ?? []).length).toBe(3)
    expect(cell).toMatch(/aria-expanded="false" data-testid="bank-more-R2-D2">교재 1개 더 보기</)
  })
  it('교재마다 붙는 꼴과 그 말 — 「이 칸에 맞춘 교재는 아직 없어요」 · 많이 틀려도 칸 상태는 그대로', () => {
    expect(cell).toContain('data-fit="harder"')
    expect(cell).toContain('이 칸에 맞춘 교재는 아직 없어요. 이것은 같은 과제의 한 단계 어려운 유형(순서 · 문장 넣기) 교재예요. 많이 틀려도 이 칸의 상태는 바뀌지 않아요. AI 검수만 거쳤어요.')
    expect(cell).not.toContain('추정한 교재예요')
  })
  it('채울 칸의 「교재」 도 이웃임을 밝힌다', () => {
    const dd = html.match(/data-cell="R2-D2">[\s\S]*?data-testid="guidance-textbook">([\s\S]*?)<\/dd>/)
    expect(dd?.[1]).toContain('넣을 수 있는 교재 4개')
    expect(dd?.[1]).toContain('외 1개')
    expect(dd?.[1]).toContain('이 칸에 맞춘 교재는 아직 없어 같은 과제의 한 단계 이웃 유형 교재를 보여 줘요')
  })
})

describe('작업 F S-1 — 채울 칸 0 인데 점수는 목표 미만', () => {
  // 화면 판: 채울 칸 0 · 점수 미달 · 목표 3등급(기준표 있음) → 「칸은 다 안정인데 점수가 아직」
  const v = { ...VIEW, gap: { ...VIEW.gap!, order: [], steps: [] }, reached: { ...VIEW.reached, cellsMet: true, scoreMet: false } }
  const html = render({ initial: v })
  it('「채울 칸이 남아 있지 않아요」 대신 까닭', () => {
    expect(html).toMatch(/data-testid="gap-none" data-why="cells_met_score_short">목표 등급에 필요한 칸은 모두 안정인데 실제 시험 점수는 아직 목표 등급 아래예요/)
    expect(html).not.toContain('지금 응답지로는 채울 칸이 남아 있지 않아요.')
  })
  it('계획 진행 제목은 「순조」 가 아니라 「확인할 때」(전망 계산값 on_track 은 그대로)', () => {
    expect(v.outlook!.level).toBe('on_track')
    expect(html).toContain('data-testid="outlook-title">계획 진행 — 확인할 때</h3>')
  })
  it('점수까지 목표면 지금 문구 그대로', () => {
    const met = render({ initial: { ...v, reached: { ...v.reached, scoreMet: true } } })
    expect(met).toContain('data-testid="gap-none">지금 응답지로는 채울 칸이 남아 있지 않아요.</p>')
  })
  it('목표를 정할 때 — 칸 기준표가 없는 등급을 밝힌다(고를 수는 있다)', () => {
    const none = ([1, 2, 3, 4, 5, 6] as Grade[]).filter((g) => marginCells(g, 'kice3').length === 0)
    const form = render({ goal: null })
    for (const g of none) expect(form).toContain(`<option value="${g}">${g}등급 — 칸 기준표 없음</option>`)
    for (const g of ([1, 2, 3, 4, 5, 6] as Grade[]).filter((x) => !none.includes(x))) expect(form).toContain(`<option value="${g}">${g}등급</option>`)
  })
})
