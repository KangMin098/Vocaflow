// apps/web/src/lib/csat/map/v5/__tests__/bank-read-parallel.test.ts
//
// LONG_B 후속(성능 · 목표 화면 읽기) — loadBankView 가 줄마다의 교재 조회와 품목마다의 꼭지 읽기를 차례로 기다리지 않고 한꺼번에 부른다.
// 같은 (과제 · 유형 묶음)은 한 번만 부른다. 결과(교재 목록 · 순서 · 꼭지)는 그대로.
import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => { throw new Error('시험에서는 쓰지 않는다') } }))

import { loadBankView } from '../bank-server'
import type { PlanLine } from '../plan'

const P = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const product = (n: number, task: string, types: string[]) => ({ id: P(n), title: `교재 ${n}`, basis: 'kice3', map_task: task, item_types: types, units: 2, lessons_per_unit: 4, items_per_lesson: 2, lesson_minutes: 8, passage_band: 'in', passage_vl_avg: 3, edition: 1 })
const line = (cell: string, pid?: string): PlanLine => ({ cell: cell as PlanLine['cell'], method: 'basic', material: pid ? 'bank_product' : 'past_items', ...(pid ? { product: { id: pid, title: 't', lessonsPerWeek: 4 } } : {}), itemsPerWeek: 8, weeks: 2, check: 'biweekly', source: 'learner', included: true })

function fakeDb() {
  const calls: string[] = []
  let inflight = 0, maxInflight = 0
  const db = {
    rpc: async (name: string, args: Record<string, unknown>) => {
      calls.push(`${name}:${String(args.p_map_task ?? args.p_product_id ?? '')}`)
      inflight++; maxInflight = Math.max(maxInflight, inflight)
      await new Promise((r) => setTimeout(r, 5))
      inflight--
      if (name === 'bank_products_for') return { data: args.p_map_task === 'R3' ? [product(1, 'R3', ['topic', 'main_point'])] : args.p_map_task === 'R4' ? [product(2, 'R4', ['blank', 'blank'])] : [], error: null }
      if (name === 'bank_product_outline') return { data: [{ lesson_id: P(100 + Number(String(args.p_product_id).slice(-1))), unit_no: 1, lesson_no: 1, item_type: 'topic', est_minutes: 8, item_count: 2 }], error: null }
      return { data: [], error: null }
    },
  }
  return { db: db as never, calls, max: () => maxInflight }
}

describe('목표 화면의 교재 읽기 — 한꺼번에', () => {
  const view = { lines: [line('R3-D2', P(1)), line('R3-D3'), line('R4-D4', P(2)), line('R2-D3'), line('V2-D3')], progress: null }
  it('줄마다의 교재 조회 · 품목마다의 꼭지 읽기가 겹쳐 돈다 · 결과는 그대로', async () => {
    const f = fakeDb()
    const v = await loadBankView(f.db, 'kice3', view, {})
    expect(f.max()).toBeGreaterThan(2)
    expect(Object.keys(v.offers)).toEqual(['R3-D2', 'R3-D3', 'R4-D4'])
    expect(v.offers['R3-D2'][0]).toMatchObject({ id: P(1), fit: 'exact' })
    expect(Object.keys(v.lessons).sort()).toEqual([P(1), P(2)])
    expect(v.lessons[P(1)]).toHaveLength(1)
  })
  it('같은 칸(같은 과제 · 같은 유형 묶음)을 가리키는 줄이 둘이면 교재 조회는 한 번', async () => {
    const f = fakeDb()
    await loadBankView(f.db, 'kice3', { lines: [line('R3-D2'), { ...line('R3-D2'), closed: true }, line('R3-D2')], progress: null }, {})
    expect(f.calls.filter((c) => c.startsWith('bank_products_for'))).toHaveLength(1)
  })
})
