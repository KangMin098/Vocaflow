// apps/web/src/lib/csat/map/v5/__tests__/edition.test.ts
//
// S49 — 계획이 교재의 새 판을 따라간다: 시작 안 한 교재는 새 판으로 · 시작한 교재는 하던 판을 끝까지 · 지난(닫힌) 줄 · 학습 기록은 그대로.
import { describe, expect, it } from 'vitest'

import { itemTypesForCell, lessonRowsOf, noOfferSays, weekTasksOf } from '../bank'
import { closedProductIds, followEditions, latestOpenEdition, type EditionRow } from '../edition'
import { followPlanEditions } from '../edition-server'
import type { PlanChoice, PlanLine } from '../plan'

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const A1 = id(1), A2 = id(2), A3 = id(3), B1 = id(11), B2 = id(12), C1 = id(21), D1 = id(31)
// 실제 사슬 꼴(STATUS_A S48): 31466d25 → 62dc3c90(몇 분만 열림 · 닫힘) → 4a214908 · B 는 한 번 · C 는 새 판 없이 닫힘 · D 는 열린 판
const ROWS: EditionRow[] = [
  { id: A1, state: 'closed', revision: 2, title: '고1 주제 · 요지', replaces: null },
  { id: A2, state: 'closed', revision: 3, title: '고1 주제 · 요지', replaces: A1 },
  { id: A3, state: 'open', revision: 4, title: '고1 주제 · 요지(새 판)', replaces: A2 },
  { id: B1, state: 'closed', revision: 1, title: '고3 주제 · 요지', replaces: null },
  { id: B2, state: 'open', revision: 2, title: '고3 주제 · 요지', replaces: B1 },
  { id: C1, state: 'closed', revision: 1, title: '고3 빈칸(옛)', replaces: null },
  { id: D1, state: 'open', revision: 1, title: '고3 함축', replaces: null },
]
const line = (cell: string, pid: string, extra: Partial<PlanLine> = {}): PlanLine => ({ cell: cell as PlanLine['cell'], method: 'basic', material: 'bank_product', product: { id: pid, title: 't', lessonsPerWeek: 4, fit: 'exact' }, itemsPerWeek: 8, weeks: 2, check: 'biweekly', source: 'learner', included: true, ...extra })
const choice = (cell: string, pid: string): PlanChoice => ({ cell: cell as PlanChoice['cell'], product: { id: pid, title: 't', lessonsPerWeek: 4, fit: 'exact' } })

describe('가장 새 열린 판(latestOpenEdition)', () => {
  it('사슬을 끝까지 따라간다 — 중간의 닫힌 판을 건너뛴다', () => {
    expect(latestOpenEdition(ROWS, A1)?.id).toBe(A3)
    expect(latestOpenEdition(ROWS, A2)?.id).toBe(A3)
    expect(latestOpenEdition(ROWS, B1)?.id).toBe(B2)
  })
  it('열린 판은 자기 자신 · 새 판 없이 닫힌 판 · 모르는 id 는 null', () => {
    expect(latestOpenEdition(ROWS, D1)?.id).toBe(D1)
    expect(latestOpenEdition(ROWS, C1)).toBeNull()
    expect(latestOpenEdition(ROWS, id(99))).toBeNull()
  })
  it('갈래가 둘이면 판 번호가 큰 열린 판 · 고리가 있어도 멈춘다', () => {
    const fork: EditionRow[] = [...ROWS, { id: id(5), state: 'open', revision: 9, title: 'x', replaces: A1 }, { id: id(6), state: 'closed', revision: 1, title: 'loop', replaces: id(7) }, { id: id(7), state: 'closed', revision: 1, title: 'loop', replaces: id(6) }]
    expect(latestOpenEdition(fork, A1)?.id).toBe(id(5))
    expect(latestOpenEdition(fork, id(6))).toBeNull()
  })
  it('닫힌 판만 고른다', () => expect(closedProductIds(ROWS, [A1, D1, B1, B1, id(99)])).toEqual([A1, B1]))
})

describe('계획 줄 잇기(followEditions)', () => {
  it('시작 안 한 교재 = 새 판(제목도 새 판 것 · 붙는 꼴 · 주당 꼭지는 그대로) · 고른 것도 같이', () => {
    const r = followEditions([line('R3-D2', A1)], [choice('R3-D2', A1)], ROWS, new Set())
    expect(r.lines[0].product).toEqual({ id: A3, title: '고1 주제 · 요지(새 판)', lessonsPerWeek: 4, fit: 'exact' })
    expect(r.choices[0].product?.id).toBe(A3)
    expect(r.notes).toEqual([{ kind: 'moved', cell: 'R3-D2', from: A1, to: A3 }])
  })
  it('이미 꼭지를 시작한 교재 = 하던 판 그대로 · 열린 새 판을 알려 둔다', () => {
    const r = followEditions([line('R3-D2', B1)], [choice('R3-D2', B1)], ROWS, new Set([B1]))
    expect(r.lines[0].product?.id).toBe(B1)
    expect(r.choices[0].product?.id).toBe(B1)
    expect(r.notes).toEqual([{ kind: 'kept', cell: 'R3-D2', productId: B1, next: B2 }])
  })
  it('열린 판 · 새 판 없는 닫힌 판(시작 안 함) · 기출 줄 · 지난(닫힌) 줄은 그대로 — 알릴 것 없음', () => {
    const past: PlanLine = { ...line('R4-D3', D1), material: 'past_items', product: undefined }
    const r = followEditions([line('R4-D2', D1), line('R4-D4', C1), past, line('R3-D3', A1, { closed: true })], [], ROWS, new Set())
    expect(r.lines.map((l) => l.product?.id ?? null)).toEqual([D1, C1, null, A1])
    expect(r.notes).toEqual([])
  })
})

describe('닫힌 판의 꼭지(lessonRowsOf · weekTasksOf)', () => {
  const L = (n: number) => id(100 + n)
  const progress = [1, 2, 3, 4].map((n) => ({ lesson_id: L(n), unit_no: 1, lesson_no: n, done: n <= 2, correct: 1, attempted: n <= 2 ? 2 : 0, last_at: n <= 2 ? '2026-11-10T00:00:00Z' : null }))
  it('차례가 비고 내 진행이 있으면(닫힌 판) 진행으로 꼭지를 세운다 — 마친 꼭지가 사라지지 않는다', () => {
    const rows = lessonRowsOf([], progress)
    expect(rows.map((r) => [r.lessonNo, r.done, r.closed])).toEqual([[1, true, true], [2, true, true], [3, false, true], [4, false, true]])
    expect(lessonRowsOf([], [])).toEqual([])
  })
  it('하던 판이 닫혀 남은 꼭지를 못 열면 waiting · 다음 꼭지(열기 링크)는 없다', () => {
    const w = weekTasksOf([line('R3-D2', B1)], { cells: [{ cell: 'R3-D2', lessons: { done: 0, planned: 4 } }] }, { [B1]: lessonRowsOf([], progress) }, [{ kind: 'kept', cell: 'R3-D2', productId: B1, next: B2 }])!
    expect(w[0]).toMatchObject({ kind: 'bank', productId: B1, total: 4, finished: 2, next: [], edition: 'waiting' })
    // 하던 판을 다 마쳤으면 알릴 것 없음
    const all = progress.map((p) => ({ ...p, done: true }))
    const d = weekTasksOf([line('R3-D2', B1)], { cells: [{ cell: 'R3-D2' }] }, { [B1]: lessonRowsOf([], all) }, [{ kind: 'kept', cell: 'R3-D2', productId: B1, next: B2 }])!
    expect(d[0]).not.toHaveProperty('edition')
  })
  it('은행 함수가 닫힌 판의 차례를 내주면 kept(이어 풂) · 새 판으로 이었으면 moved · 알릴 것 없으면 키도 없다', () => {
    const outline = [1, 2].map((n) => ({ lesson_id: L(n), unit_no: 1, lesson_no: n, item_type: 'topic', est_minutes: 8, item_count: 2 }))
    const kept = weekTasksOf([line('R3-D2', B1)], { cells: [{ cell: 'R3-D2' }] }, { [B1]: lessonRowsOf(outline, progress.slice(0, 1)) }, [{ kind: 'kept', cell: 'R3-D2', productId: B1, next: B2 }])!
    expect(kept[0]).toMatchObject({ edition: 'kept', next: [{ lessonNo: 2 }] })
    const moved = weekTasksOf([line('R3-D2', A3)], { cells: [{ cell: 'R3-D2' }] }, { [A3]: lessonRowsOf(outline, []) }, [{ kind: 'moved', cell: 'R3-D2', from: A1, to: A3 }])!
    expect(moved[0]).toMatchObject({ edition: 'moved' })
    const none = weekTasksOf([line('R3-D2', A3)], { cells: [{ cell: 'R3-D2' }] }, { [A3]: lessonRowsOf(outline, []) })!
    expect(none[0]).not.toHaveProperty('edition')
  })
})

describe('내용 일치 유형(S49 §1-3)', () => {
  it('content_match = 선지-본문 대응 D1(평가원 R-FACT 0.07 · 고2 학평 0.083) · 어휘 vocab_choice = V2-D3(LONG_B 1단계)', () => {
    expect(itemTypesForCell('E2-D1')).toContain('content_match')
    expect(itemTypesForCell('E2-D1', { basis: 'g2', byBasis: true })).toContain('content_match')
    expect(itemTypesForCell('V2-D3')).toEqual(expect.arrayContaining(['vocab', 'vocab_choice']))
    expect(noOfferSays('V2-D3', 8)).toContain('이 칸의 유형(어휘)을') // 이름이 두 번 나오지 않는다
  })
})

describe('서버 잇기(followPlanEditions) — 서비스 키로 읽기만 · 실패하면 그대로', () => {
  type Q = { data: unknown; error: null | { message: string } }
  function fakeDb(tables: Record<string, Q>) {
    const calls: string[] = []
    const chain = (t: string) => { const q: Record<string, unknown> = {}; for (const m of ['select', 'in', 'eq', 'gt', 'order', 'limit']) q[m] = () => q; q.then = (res: (v: Q) => unknown) => res(tables[t]); return q }
    return { calls, db: { from: (t: string) => { calls.push(t); return chain(t) } } as never }
  }
  const plan = { lines: [line('R3-D2', A1), line('R4-D3', B1)], choices: [choice('R3-D2', A1), choice('R4-D3', B1)] }
  it('A1 은 시작 안 함 → 새 판 · B1 은 시작함 → 그대로', async () => {
    const { db } = fakeDb({
      bank_product: { data: ROWS.map((r) => ({ ...r })), error: null },
      bank_lesson: { data: [{ id: id(201), bank_unit: { product_id: A1 } }, { id: id(202), bank_unit: [{ product_id: B1 }] }], error: null },
      bank_lesson_progress: { data: [{ lesson_id: id(202) }], error: null },
    })
    const r = await followPlanEditions(db, 'u', plan)
    expect(r.lines.map((l) => l.product?.id)).toEqual([A3, B1])
    expect(r.notes.map((n) => n.kind)).toEqual(['moved', 'kept'])
  })
  it('교재 줄이 없으면 아무것도 읽지 않는다 · 읽기 실패는 계획을 그대로 둔다', async () => {
    const none = fakeDb({})
    expect((await followPlanEditions(none.db, 'u', { lines: [], choices: [] })).notes).toEqual([])
    expect(none.calls).toEqual([])
    const bad = fakeDb({ bank_product: { data: null, error: { message: 'x' } } })
    const r = await followPlanEditions(bad.db, 'u', plan)
    expect(r.lines).toBe(plan.lines)
    expect(r.notes).toEqual([])
  })
})
