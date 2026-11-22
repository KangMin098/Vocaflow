// apps/web/src/app/admin/csat/sources/slots/actions.ts
//
// 수요원 계획 값 저장 — admin_set_source_demand_plan RPC(관리자 쿠키 세션 · 함수가 is_admin_or_curator 를 다시 본다).
// 빈 칸은 null(계획 미정)로 저장한다 — 0 으로 바꾸지 않는다. **재실행 안전**(같은 값을 덮어쓸 뿐).

'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

import { requireAdmin } from '@/lib/auth/require-admin'
import { REUSE_MODES } from '@/lib/factory/source-slots/demand'
import { DEMAND_SOURCES } from '@/lib/factory/source-slots/demand-sources'
import { parseOrderForm, parsePlanForm } from '@/lib/factory/source-slots/view'
import { createAdminClient } from '@/lib/supabase/admin'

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
  const db = createAdminClient()
  const { error } = await (db.rpc as unknown as RpcFn).bind(db)('admin_set_source_demand_plan_v2', {
    p_demand_id: v.demandId, p_books: v.books, p_passages_per_book: v.passagesPerBook, p_items_per_book: v.itemsPerBook, p_note: v.note,
    p_status: v.status, p_evidence: v.evidence,
  })
  if (error) redirect(back({ planError: `저장 실패 — ${error.message}` }))
  revalidatePath(PATH)
  redirect(back({ planSaved: '1', ...(v.status === 'proposed' ? { plan: 'proposed' } : {}) }))
}

/** 겹쳐 쓰기 규칙 저장 — admin_set_source_slot_reuse_rule. 돌아갈 주소(back)는 자리표 안 주소만 받는다. */
export async function saveReuseRuleAction(form: FormData): Promise<void> {
  await requireAdmin(PATH)
  const rawBack = String(form.get('back') ?? '')
  const back = rawBack === PATH || rawBack.startsWith(`${PATH}?`) ? rawBack : PATH
  const withQ = (k: string, v: string) => `${back}${back.includes('?') ? '&' : '?'}${k}=${encodeURIComponent(v)}`
  const mode = String(form.get('mode') ?? '')
  if (!(REUSE_MODES as readonly string[]).includes(mode)) redirect(withQ('reuseError', '모르는 규칙입니다'))
  const db = createAdminClient()
  const { error } = await (db.rpc as unknown as RpcFn).bind(db)('admin_set_source_slot_reuse_rule', { p_mode: mode })
  if (error) redirect(withQ('reuseError', `저장 실패 — ${error.message}`))
  revalidatePath(PATH)
  redirect(back)
}

/**
 * 주문을 대기열에 넣는다 — admin_create_source_slot_order. **넣기만** 하고 실행은 일꾼이 한다.
 * 다른 자리표 액션처럼 requireAdmin 뒤 서비스 역할로 부른다(64f77b570).
 */
export async function createSlotOrderAction(form: FormData): Promise<void> {
  await requireAdmin(PATH)
  const rawBack = String(form.get('back') ?? '')
  const back = rawBack === PATH || rawBack.startsWith(`${PATH}?`) ? rawBack : PATH
  const withQ = (k: string, v: string) => `${back}${back.includes('?') ? '&' : '?'}${k}=${encodeURIComponent(v)}#detail`
  const parsed = parseOrderForm((k) => form.get(k))
  if (!parsed.ok) redirect(withQ('orderError', parsed.error))
  const v = parsed.value
  const db = createAdminClient()
  const { error } = await (db.rpc as unknown as RpcFn).bind(db)('admin_create_source_slot_order', {
    p_kind: v.kind, p_band: v.band, p_type: v.type, p_source: v.source, p_target_count: v.targetCount, p_note: v.note,
    p_stop_rule: v.stopRule,
  })
  if (error) redirect(withQ('orderError', `주문 실패 — ${error.message}`))
  revalidatePath(PATH)
  redirect(withQ('orderSaved', '1'))
}
