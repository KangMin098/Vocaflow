// apps/web/src/lib/csat/map/v5/__tests__/item-cells.test.ts
// 문항 → 칸(loadItemCells) — 대응표에 행이 있으면 그 단계를, 없으면 평가원 유형 평균을 붙인다.
// 고3 학력평가 도표 문항(S10 의 106행 적재 대상): 대응표 행이 생기기 전에는 평가원 도표 평균(E2 · 1단계)으로 붙었고,
// 행이 생긴 뒤에는 그 회차 오답률의 단계(대부분 2단계)로 붙는다 — 엔진은 고치지 않았고 대응표를 읽는 규칙 그대로다.

import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

type Row = Record<string, unknown>
/** 표 이름별 행을 돌려주는 흉내 — `.in(col, ids)` 로 거른다 */
function fakeDb(tables: Record<string, Row[]>, key: Record<string, string>) {
  return {
    from(table: string) {
      let rows = tables[table] ?? []
      const q = {
        select: () => q,
        in: (col: string, ids: string[]) => { rows = rows.filter((r) => ids.includes(r[col] as string)); return q },
        order: () => q,
        limit: () => q,
        then: (ok: (v: { data: Row[]; error: null }) => unknown) => Promise.resolve({ data: rows, error: null }).then(ok),
      }
      void key
      return q
    },
  } as unknown as SupabaseClient
}

const ITEMS: Row[] = [
  { id: 'H2510G3#25', type_id: 'R-CHART', in_scope: true, body_ok: true },
  { id: 'H2407G3#25', type_id: 'R-CHART', in_scope: true, body_ok: true },
  { id: 'H1803G3#29', type_id: 'R-GRAMMAR', in_scope: true, body_ok: true },
]
const FILLED: Row[] = [
  { item_id: 'H2510G3#25', primary_task: 'E2', level: 2, section: 'reading', created_at: '2026-11-15T05:10:00Z' },
  { item_id: 'H2407G3#25', primary_task: 'E2', level: 3, section: 'reading', created_at: '2026-11-15T05:10:00Z' },
  { item_id: 'H1803G3#29', primary_task: 'S2', level: 2, section: 'reading', created_at: '2026-11-15T05:10:00Z' },
]

describe('문항 → 칸', () => {
  it('대응표에 행이 없던 고3 학평 문항은 평가원 유형 평균 단계로 붙었다(앞)', async () => {
    const { loadItemCells } = await import('../load')
    const { cells } = await loadItemCells(fakeDb({ csat_items: ITEMS, csat_skeleton_item_map: [] }, {}), ITEMS.map((i) => i.id as string))
    expect([...cells.values()].map((c) => [c.itemId, `${c.task}-D${c.level}`, c.levelFromTypeMean])).toEqual([
      ['H2510G3#25', 'E2-D1', true], ['H2407G3#25', 'E2-D1', true], ['H1803G3#29', 'S2-D3', true],
    ])
  })
  it('대응표에 행이 생기면 그 회차 오답률의 단계로 붙는다(뒤) — 도표 E2-D1 → E2-D2 · D3, 어법 S2-D3 → S2-D2', async () => {
    const { loadItemCells } = await import('../load')
    const { cells } = await loadItemCells(fakeDb({ csat_items: ITEMS, csat_skeleton_item_map: FILLED }, {}), ITEMS.map((i) => i.id as string))
    expect(ITEMS.map((i) => { const c = cells.get(i.id as string)!; return [c.itemId, `${c.task}-D${c.level}`, c.levelFromTypeMean] })).toEqual([
      ['H2510G3#25', 'E2-D2', false], ['H2407G3#25', 'E2-D3', false], ['H1803G3#29', 'S2-D2', false],
    ])
  })
})

// 작업 F · R-1 — 「분석할 문항」 링크는 문항 화면이 실제로 여는 문항에만(학습자 뷰에 있고 발행 분석이 있다). 못 내면 까닭 하나
describe('문항 화면 링크(withPage · noPage)', () => {
  it('학습자 뷰 + 발행 분석이 있어야 링크 — 학평 도표는 「도표」, 듣기는 「듣기」, 그 밖은 「준비 중」. 칸은 그대로', async () => {
    const { loadItemCells } = await import('../load')
    const items: Row[] = [
      { id: 'H2509G1#25', type_id: 'R-CHART', in_scope: true, body_ok: true }, // 본문은 있으나 발행 분석이 없어 뷰에 없다 → 링크 없음(전에는 링크 → 404)
      { id: 'H2509G1#30', type_id: 'R-VOCAB', in_scope: true, body_ok: false }, // 본문 판정은 false 지만 화면이 열린다 → 링크(전에는 없음)
      { id: 'H2509G1#5', type_id: 'L-PURPOSE', in_scope: true, body_ok: false },
      { id: 'H2509G1#40', type_id: 'R-SUMMARY', in_scope: true, body_ok: true }, // 뷰에는 있는데 발행 분석 행이 없다 → 링크 없음
    ]
    const db = fakeDb({
      csat_items: items, csat_skeleton_item_map: [],
      csat_items_public: [{ id: 'H2509G1#30' }, { id: 'H2509G1#40' }],
      csat_item_analyses: [{ item_id: 'H2509G1#30', status: 'published' }, { item_id: 'H2509G1#30', status: 'published' }],
    }, {})
    const ids = items.map((i) => i.id as string)
    const { withPage, noPage, cells } = await loadItemCells(db, ids)
    expect([...withPage]).toEqual(['H2509G1#30'])
    expect(Object.fromEntries(noPage)).toEqual({ 'H2509G1#25': 'chart', 'H2509G1#5': 'listening', 'H2509G1#40': 'not_ready' })
    // 칸은 링크와 상관없다 — 앞 테스트(대응표 없음)와 같은 규칙
    const before = await loadItemCells(fakeDb({ csat_items: items, csat_skeleton_item_map: [] }, {}), ids)
    expect([...cells.values()]).toEqual([...before.cells.values()])
  })
})
