// apps/web/src/lib/csat/map/v5/edition-server.ts
//
// 계획이 교재의 새 판을 따라가게(S49) — 서버 전용. 판 사슬(`spec.replaces`)과 「꼭지를 시작했는가」 는 학습자 세션의 은행 함수로는
// 읽히지 않아(닫힌 판의 차례는 함수가 내주지 않는다) **서비스 키 클라이언트로 세 열만 읽는다**(쓰기 없음):
//   bank_product(id · state · revision · title · spec->replaces) · bank_lesson + bank_unit(꼭지 → 품목) · bank_lesson_progress(이 학습자의 시작 기록).
// 읽기에 실패하면 계획을 그대로 둔다(잇기는 덧붙이는 일이라 화면을 막지 않는다 — 실패는 서버 기록에만 남긴다).

import type { SupabaseClient } from '@supabase/supabase-js'

import { closedProductIds, followEditions, type EditionNote, type EditionRow } from './edition'
import type { PlanChoice, PlanLine } from './plan'

type Row = Record<string, unknown>
type Page = PromiseLike<{ data: unknown; error: { message: string } | null }>

/** 고유 키 커서로 끝까지 읽는다(OFFSET 없음 · 1,000행 상한에 잘리지 않음). key 는 정렬된 고유 열 */
async function keyset(run: (after: string | null) => Page, key: string, label: string): Promise<Row[]> {
  const out: Row[] = []
  let after: string | null = null
  for (;;) {
    const { data, error } = await run(after)
    if (error) throw new Error(`${label} 읽기 실패: ${error.message}`)
    const rows = (data ?? []) as Row[]
    out.push(...rows)
    if (rows.length < 1000) return out
    after = String(rows[rows.length - 1][key])
  }
}

function chunks(ids: readonly string[], n = 150): string[][] {
  const out: string[][] = []
  for (let i = 0; i < ids.length; i += n) out.push(ids.slice(i, i + n))
  return out
}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

async function editionRows(db: SupabaseClient): Promise<EditionRow[]> {
  const data = await keyset((after) => { const q = db.from('bank_product').select('id, state, revision, title, replaces:spec->>replaces').in('state', ['open', 'closed']); return (after ? q.gt('id', after) : q).order('id').limit(1000) }, 'id', '교재 판')
  return data.filter((r) => typeof r.id === 'string').map((r) => ({
    id: r.id as string, state: String(r.state), revision: typeof r.revision === 'number' ? r.revision : 0, title: String(r.title ?? ''),
    replaces: typeof r.replaces === 'string' && UUID.test(r.replaces) ? r.replaces : null,
  }))
}

/** 이 학습자가 꼭지를 하나라도 시작한 품목(닫힌 판 가운데) */
async function startedOf(db: SupabaseClient, userId: string, productIds: string[]): Promise<Set<string>> {
  if (!productIds.length) return new Set()
  const lessons: Row[] = []
  for (const chunk of chunks(productIds)) lessons.push(...await keyset((after) => { const q = db.from('bank_lesson').select('id, bank_unit!inner(product_id)').in('bank_unit.product_id', chunk); return (after ? q.gt('id', after) : q).order('id').limit(1000) }, 'id', '교재 꼭지'))
  const productOf = new Map<string, string>()
  for (const l of lessons) {
    const u = l.bank_unit as Row | Row[] | null
    const pid = Array.isArray(u) ? u[0]?.product_id : u?.product_id
    if (typeof l.id === 'string' && typeof pid === 'string') productOf.set(l.id, pid)
  }
  if (!productOf.size) return new Set()
  const prog: Row[] = []
  for (const chunk of chunks([...productOf.keys()])) prog.push(...await keyset((after) => { const q = db.from('bank_lesson_progress').select('lesson_id').eq('user_id', userId).in('lesson_id', chunk); return (after ? q.gt('lesson_id', after) : q).order('lesson_id').limit(1000) }, 'lesson_id', '교재 진행'))
  return new Set(prog.map((p) => productOf.get(p.lesson_id as string)).filter((x): x is string => typeof x === 'string'))
}

/**
 * 저장된 계획(굳은 줄 · 고른 것)을 새 판으로 잇는다 — 바꾼 계획과 알릴 것을 돌려준다. 교재 줄이 없으면 아무것도 읽지 않는다.
 * db = 서비스 키 클라이언트(load.ts 와 같은 것). 저장된 계획 행은 고치지 않는다.
 */
export async function followPlanEditions(db: SupabaseClient, userId: string, plan: { lines: PlanLine[]; choices: PlanChoice[] }): Promise<{ lines: PlanLine[]; choices: PlanChoice[]; notes: EditionNote[] }> {
  const ids = [...plan.lines.filter((l) => l.material === 'bank_product' && l.product && !l.closed).map((l) => l.product!.id), ...plan.choices.filter((c) => c.product).map((c) => c.product!.id)]
  if (!ids.length) return { ...plan, notes: [] }
  try {
    const rows = await editionRows(db)
    const closed = closedProductIds(rows, ids)
    if (!closed.length) return { ...plan, notes: [] }
    return followEditions(plan.lines, plan.choices, rows, await startedOf(db, userId, closed))
  } catch (e) {
    console.error('[csat-goal] 교재 판 잇기 건너뜀', e)
    return { ...plan, notes: [] }
  }
}
