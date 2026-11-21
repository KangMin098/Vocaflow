// apps/web/src/lib/csat/map/v5/__tests__/bank-aux.test.ts
// S66 ②㉡ — 교재 풀이 칸 보조 한 줄의 순수 규칙(정확 교재 · 최근 2주 · 8문항 · 0.75)과 스위치
import { describe, expect, it } from 'vitest'

import type { LessonRow } from '../bank'
import { bankAuxFor, bankAuxSays } from '../bank-aux'
import { loadBankView } from '../bank-server'
import type { CellId } from '../definition'
import { bankAuxOn } from '../engine'
import type { PlanLine } from '../plan'

const P1 = '11111111-1111-4111-8111-111111111111'
const P2 = '22222222-2222-4222-8222-222222222222'
const ASOF = '2026-11-20T03:00:00.000Z'
const cell = 'R3-D2' as CellId
const line = (id: string, fit: 'exact' | 'easier' | 'mixed' | undefined, c: CellId = cell): PlanLine => ({ cell: c, method: 'basic', material: 'bank_product', product: { id, title: 't', lessonsPerWeek: 4, ...(fit ? { fit } : {}) }, itemsPerWeek: 8, weeks: 2, check: 'biweekly', source: 'learner', included: true }) as unknown as PlanLine
const row = (i: number, attempted: number, correct: number, lastAt: string | null): LessonRow => ({ lessonId: `l${i}`, unitNo: 1, lessonNo: i, itemType: 'order', estMinutes: 5, items: 2, done: true, correct, attempted, lastAt })
const four = (at: string, correct = 2) => [1, 2, 3, 4].map((i) => row(i, 2, correct, at))

describe('bankAuxFor', () => {
  it('정확 교재 · 2주 안 · 8문항 · 정답률 0.75 이상이면 낸다', () => {
    const lessons = { [P1]: [...four('2026-11-15T00:00:00.000Z', 2).slice(0, 2), ...four('2026-11-15T00:00:00.000Z', 1).slice(0, 2)] }
    expect(bankAuxFor([cell], [line(P1, 'exact')], lessons, ASOF)).toEqual({ [cell]: { n: 8, right: 6 } })
    expect(bankAuxSays({ n: 8, right: 6 })).toBe('교재에서는 이 칸을 안정적으로 맞히고 있어요(최근 2주 · 8문항 중 6개) — 칸 상태는 다음 응답지로 확인해요')
  })
  it('창 경계 — 정확히 14일 전은 빠지고 그 직후 · asOf 는 든다 · 미래는 빠진다', () => {
    const edge = '2026-11-06T03:00:00.000Z', inside = '2026-11-06T03:00:00.001Z'
    expect(bankAuxFor([cell], [line(P1, 'exact')], { [P1]: four(edge) }, ASOF)).toEqual({})
    expect(bankAuxFor([cell], [line(P1, 'exact')], { [P1]: four(inside) }, ASOF)).toEqual({ [cell]: { n: 8, right: 8 } })
    expect(bankAuxFor([cell], [line(P1, 'exact')], { [P1]: four(ASOF) }, ASOF)).toEqual({ [cell]: { n: 8, right: 8 } })
    expect(bankAuxFor([cell], [line(P1, 'exact')], { [P1]: four('2026-11-21T00:00:00.000Z') }, ASOF)).toEqual({})
  })
  it('8문항 미만 · 정답률 0.75 미만은 내지 않는다', () => {
    expect(bankAuxFor([cell], [line(P1, 'exact')], { [P1]: four('2026-11-15T00:00:00.000Z').slice(0, 3) }, ASOF)).toEqual({})
    const low = [row(1, 2, 2, '2026-11-15T00:00:00.000Z'), row(2, 2, 2, '2026-11-15T00:00:00.000Z'), row(3, 2, 1, '2026-11-15T00:00:00.000Z'), row(4, 2, 0, '2026-11-15T00:00:00.000Z')]
    expect(bankAuxFor([cell], [line(P1, 'exact')], { [P1]: low }, ASOF)).toEqual({})
  })
  it('이웃 · 섞임 · fit 없는 옛 줄 · 채울 칸이 아닌 칸은 세지 않는다', () => {
    const lessons = { [P1]: four('2026-11-15T00:00:00.000Z'), [P2]: four('2026-11-15T00:00:00.000Z') }
    expect(bankAuxFor([cell], [line(P1, 'easier'), line(P2, 'mixed')], lessons, ASOF)).toEqual({})
    expect(bankAuxFor([cell], [line(P1, undefined)], lessons, ASOF)).toEqual({})
    expect(bankAuxFor(['R2-D2' as CellId], [line(P1, 'exact')], lessons, ASOF)).toEqual({})
  })
})

describe('스위치 CSAT_MAP_BANK_AUX', () => {
  it('1 일 때만 켜진다', () => {
    expect(bankAuxOn({})).toBe(false)
    expect(bankAuxOn({ CSAT_MAP_BANK_AUX: '0' })).toBe(false)
    expect(bankAuxOn({ CSAT_MAP_BANK_AUX: '1' })).toBe(true)
  })
  it('꺼지면 loadBankView 결과에 aux 키가 없다 · 켜지면 꼭지 진행으로 낸다', async () => {
    const outline = [1, 2, 3, 4].map((i) => ({ lesson_id: `0000000${i}-0000-4000-8000-000000000000`, unit_no: 1, lesson_no: i, item_type: 'order', est_minutes: 5, item_count: 2 }))
    const progress = outline.map((o) => ({ lesson_id: o.lesson_id, done: true, correct: 2, attempted: 2, last_at: '2026-11-15T00:00:00.000Z' }))
    const db = { rpc: async (name: string) => ({ data: name === 'bank_product_outline' ? outline : name === 'bank_progress' ? progress : [], error: null }) }
    const view = { lines: [line(P1, 'exact')], progress: null, asOf: ASOF, gap: { order: [{ cell }] } }
    const off = await loadBankView(db as never, 'kice3', view, {})
    expect('aux' in off).toBe(false)
    const on = await loadBankView(db as never, 'kice3', view, { CSAT_MAP_BANK_AUX: '1' })
    expect(on.aux).toEqual({ [cell]: { n: 8, right: 8 } })
  })
})
