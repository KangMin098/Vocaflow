// apps/web/src/components/csat/goal/__tests__/goal-s39.test.tsx
// S39(v5-canon-1.13) 화면 — 2주 점검 두 층: 실행 점검(계획한 주 · 한 것 · 교재 꼭지와 맞힌 비율 = 참고) + 응답지 점검(모으는 중 · 채워짐 · 아직 안정 아님).
import { describe, expect, it } from 'vitest'

import { lessonRowsOf } from '@/lib/csat/map/v5/bank'
import type { BankView } from '@/lib/csat/map/v5/bank-server'
import type { GoalReachView } from '@/lib/csat/map/v5/compose'
import type { CellId } from '@/lib/csat/map/v5/definition'

import { GoalReachScreen } from '../GoalReachScreen'
import { renderScreen, VIEW } from './bank-golden.fixture'

const CELL: CellId = 'R3-D2'
const P = '11111111-2222-4333-8444-555555555555'
const L = (n: number) => `aaaaaaaa-bbbb-4ccc-8ddd-${String(n).padStart(12, '0')}`
const snap = { state: 'insufficient' as const, count: [0, 0] as [number, number] }
const checkpoint = (outcome: 'collecting' | 'filled' | 'not_filled', message: string): GoalReachView['checkpoints'][number] => ({
  cell: CELL, dueOn: '2026-11-12', since: '2026-11-02T00:00:00.000Z', method: 'basic', execution: { weeks: 2, done: 1 },
  result: { cell: CELL, outcome, message, before: snap, after: snap, newItems: [2, 2], window: { sheets: 2, fresh: 1 }, proposals: outcome === 'filled' ? [] : [{ kind: 'keep_basic', method: 'basic', label: '같은 방법으로 이어 가기' }] },
})
const viewWith = (c: GoalReachView['checkpoints'][number], bankLine = false): GoalReachView => ({
  ...VIEW, checkDue: true, checkpoints: [c],
  lines: bankLine ? VIEW.lines.map((l) => (l.cell === CELL ? { ...l, material: 'bank_product', product: { id: P, title: '주제 · 요지 연습', lessonsPerWeek: 1 } } : l)) : VIEW.lines,
})
const render = (extra: Record<string, unknown>) => renderScreen(GoalReachScreen as never, extra)

describe('2주 점검 두 층', () => {
  it('제목 · 안내 — 실행 점검과 응답지 점검 · 「판정」 · 「자료 부족」 이라는 말을 쓰지 않는다', () => {
    const html = render({ initial: viewWith(checkpoint('collecting', '최근 응답지 2회에서 이 칸 문항이 2개 모였어요(2문항 중 2개 맞힘) — 3문항이 되면 채워졌는지 봐요. 지금은 모으는 중이에요')) })
    const sec = html.slice(html.indexOf('data-testid="checkpoints"'))
    expect(sec).toContain('2주 점검 — 실행 점검과 응답지 점검')
    expect(sec).toContain('최근 응답지 3회를 합쳐(최근 것에 무게를 더 둬요)')
    expect(sec).toMatch(/data-testid="checkpoint-execution" data-weeks="2" data-done="1"/)
    expect(sec).toContain('계획한 2주 가운데 1주를 한 것으로 표시했어요')
    expect(sec).toContain('응답지 점검 — 모으는 중')
    expect(sec).toContain('응답지를 모으는 동안 어떻게 할지 골라 주세요.')
    expect(sec).toContain('같은 방법으로 이어 가기')
    expect(sec.slice(0, sec.indexOf('</section>'))).not.toMatch(/판정|자료 부족|자료가 부족/)
  })
  it('교재 줄 — 실행 점검에 꼭지 진행과 맞힌 비율을 참고로 · 응답지 점검이 아님을 같은 자리에', () => {
    const outline = Array.from({ length: 8 }, (_, i) => ({ unit_no: 1 + Math.floor(i / 4), item_type: 'topic', lesson_id: L(i + 1), lesson_no: (i % 4) + 1, est_minutes: 9, item_count: 2 }))
    const lessons = { [P]: lessonRowsOf(outline, [{ lesson_id: L(1), done: true, correct: 1, attempted: 2, last_at: '2026-11-05T05:00:00.000Z' }, { lesson_id: L(2), done: true, correct: 2, attempted: 2, last_at: '2026-11-10T05:00:00.000Z' }]) }
    const bank: BankView = { offers: {}, week: null, lessons }
    const html = render({ initial: viewWith(checkpoint('not_filled', '최근 응답지 3회에서 8문항 중 2개 맞힘 — 아직 안정이 아니에요.'), true), bank })
    expect(html).toContain('교재 「주제 · 요지 연습」 — 전체 8꼭지 중 2꼭지 마침 · 푼 문항 4개 중 3개 맞힘. 교재 풀이는 참고예요 — 응답지 점검이 아니고, 칸 상태와 점검 결과에 넣지 않아요.')
    expect(html).toContain('응답지 점검 — 아직 안정 아님')
  })
  it('채워짐 — 확인 단추 하나', () => {
    const html = render({ initial: viewWith(checkpoint('filled', '최근 응답지 3회에서 4문항 중 4개 맞힘 — 이 칸이 채워졌어요')) })
    expect(html).toContain('응답지 점검 — 채워짐')
    expect(html).toContain(`data-testid="ack-${CELL}"`)
  })
})
