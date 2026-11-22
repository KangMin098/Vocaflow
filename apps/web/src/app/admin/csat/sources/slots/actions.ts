// apps/web/src/app/admin/csat/sources/slots/actions.ts
//
// 수요원 계획 값 저장 — admin_set_source_demand_plan RPC(관리자 쿠키 세션 · 함수가 is_admin_or_curator 를 다시 본다).
// 빈 칸은 null(계획 미정)로 저장한다 — 0 으로 바꾸지 않는다. **재실행 안전**(같은 값을 덮어쓸 뿐).

'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

import { requireAdmin } from '@/lib/auth/require-admin'
import { DEMAND_SOURCES } from '@/lib/factory/source-slots/demand-sources'
import { parsePlanForm } from '@/lib/factory/source-slots/view'
import { createClient } from '@/lib/supabase/server'

const PATH = '/admin/csat/sources/slots'
type RpcFn = (f: string, a?: Record<string, unknown>) => Promise<{ error: { message: string } | null }>

export async function saveDemandPlanAction(form: FormData): Promise<void> {
  await requireAdmin(PATH)
  const editable = DEMAND_SOURCES.filter((s) => s.kind !== 'map').map((s) => s.id)
  const parsed = parsePlanForm((k) => form.get(k), editable)
  const demandId = String(form.get('demandId') ?? '')
  const back = (q: Record<string, string>) => `${PATH}?${new URLSearchParams({ demand: demandId, ...q }).toString()}`
  if (!parsed.ok) redirect(back({ planError: parsed.error }))
  const v = parsed.value
  const db = await createClient()
  const { error } = await (db.rpc as unknown as RpcFn).bind(db)('admin_set_source_demand_plan', {
    p_demand_id: v.demandId, p_books: v.books, p_passages_per_book: v.passagesPerBook, p_items_per_book: v.itemsPerBook, p_note: v.note,
  })
  if (error) redirect(back({ planError: `저장 실패 — ${error.message}` }))
  revalidatePath(PATH)
  redirect(back({ planSaved: '1' }))
}
