// apps/web/src/app/admin/csat/covers/actions.ts
//
// **표지 주문 · 고르기** — 표지 화면의 쓰기 경로 둘.
//
// - 주문: `cover_art_orders` 에 행을 넣기만 한다. 그리는 것은 일꾼이 집어 간다(5절) — 버튼이 Codex 를 부르지 않는다.
//   멱등: (대상, 브리프 해시)가 같으면 새로 넣지 않는다(`unique (target_kind, target_key, brief_hash)`).
//   「다시 그리기」만 같은 해시의 주문을 대기로 되돌린다.
// - 고르기: 지금 붙은 행에 `superseded_at` 을 찍고 `provisional=false` 새 행을 넣는다(이전 것은 남는다 — 되돌리기).
//
// ⚠️ 기존 Vocaflow 19권은 주문을 넣되 `held`(개정 결정 필요)다 — 그림 판을 더하면 표지 지문이 바뀐다(2절).
// ⚠️ 표가 없으면(마이그레이션 미적용) 아무것도 쓰지 않고 그렇게 말한다.

'use server'

import { revalidatePath } from 'next/cache'
import type { SupabaseClient } from '@supabase/supabase-js'

import { SERIES_CATALOG } from '@vocaflow/library-pipeline/textbook-series-catalog'

import { requireAdmin } from '@/lib/auth/require-admin'
import { createAdminClient } from '@/lib/supabase/admin'
import { assembleVolumeBrief } from '@/lib/csat/cover-brief-adapter'
import {
  LEGACY_HOLD_REASON,
  isActiveOrder,
  isMissingTable,
  volumeTargetKey,
  type CoverActionResult,
  type CoverOrderRequest,
  type CoverOrderStatus,
} from '@/lib/csat/cover-art-model'

const PATH = '/admin/csat/covers'
const NOT_READY: CoverActionResult = { ok: false, says: '표지 공정 준비 중(DB 미적용) — 아무것도 쓰지 않았다.' }

function targetsOf(req: CoverOrderRequest): { seriesId: string; step: number }[] {
  const all = SERIES_CATALOG.flatMap((s) => s.rungs.map((r) => ({ seriesId: s.id, step: r.step, brandId: s.brandId as string })))
  if (req.scope === 'brand') return all.filter((t) => t.brandId === req.brandId)
  if (req.scope === 'one') return all.filter((t) => volumeTargetKey(t.seriesId, t.step) === req.targetKey)
  return all
}

export async function orderCoversAction(req: CoverOrderRequest): Promise<CoverActionResult> {
  await requireAdmin(PATH)
  const db = createAdminClient() as unknown as SupabaseClient
  const kind = 'textbook_volume'

  const [orders, applied] = await Promise.all([
    db.from('cover_art_orders').select('id, target_key, brief_hash, status').eq('target_kind', kind),
    db.from('cover_art_applied').select('target_key').eq('target_kind', kind).is('superseded_at', null),
  ])
  if (isMissingTable(orders.error) || isMissingTable(applied.error)) return NOT_READY
  if (orders.error || applied.error) return { ok: false, says: `대장을 못 읽었다: ${(orders.error ?? applied.error)!.message}` }

  const rows = (orders.data ?? []) as { id: string; target_key: string; brief_hash: string; status: CoverOrderStatus }[]
  const appliedKeys = new Set(((applied.data ?? []) as { target_key: string }[]).map((r) => r.target_key))

  const inserts: Record<string, unknown>[] = []
  const requeue: string[] = []
  let skipped = 0
  let held = 0
  for (const t of targetsOf(req)) {
    const key = volumeTargetKey(t.seriesId, t.step)
    const b = assembleVolumeBrief(t.seriesId, t.step)
    if (!b) continue
    const mine = rows.filter((r) => r.target_key === key)
    const same = mine.find((r) => r.brief_hash === b.briefHash)
    if (req.scope === 'missing' && (appliedKeys.has(key) || mine.some((r) => isActiveOrder(r.status)))) {
      skipped += 1
      continue
    }
    if (same) {
      // 같은 브리프는 다시 그리지 않는다 — 「다시 그리기」만 예외. 보류는 되살리지 않는다.
      if (req.scope === 'one' && !b.legacy && !isActiveOrder(same.status)) requeue.push(same.id)
      else skipped += 1
      continue
    }
    if (b.legacy) held += 1
    inserts.push({
      target_kind: kind,
      target_key: key,
      brief: b.brief,
      brief_hash: b.briefHash,
      grammar_version: b.grammarVersion,
      status: b.legacy ? 'held' : 'queued',
      hold_reason: b.legacy ? LEGACY_HOLD_REASON : null,
    })
  }

  if (inserts.length) {
    const ins = await db
      .from('cover_art_orders')
      .upsert(inserts, { onConflict: 'target_kind,target_key,brief_hash', ignoreDuplicates: true })
    if (ins.error) return { ok: false, says: `주문을 못 넣었다: ${ins.error.message}` }
  }
  if (requeue.length) {
    const up = await db
      .from('cover_art_orders')
      .update({ status: 'queued', consecutive_failures: 0, last_error: null, claimed_by: null, claimed_at: null, updated_at: new Date().toISOString() })
      .in('id', requeue)
    if (up.error) return { ok: false, says: `다시 그리기를 못 걸었다: ${up.error.message}` }
  }
  revalidatePath(PATH)
  const queued = inserts.length - held + requeue.length
  return {
    ok: true,
    says: `대기 ${queued}권 · 보류 ${held}권 · 건너뜀 ${skipped}권(같은 브리프·진행 중·이미 적용). 일꾼이 집어 간다.`,
  }
}

/** 사람이 후보 하나를 고른다 — 임시 적용을 덮는다. */
export async function pickCandidateAction(candidateId: string): Promise<CoverActionResult> {
  const admin = await requireAdmin(PATH)
  const db = createAdminClient() as unknown as SupabaseClient

  const cand = await db.from('cover_art_candidates').select('id, order_id, passed').eq('id', candidateId).maybeSingle()
  if (isMissingTable(cand.error)) return NOT_READY
  if (cand.error || !cand.data) return { ok: false, says: `후보를 못 찾았다: ${cand.error?.message ?? candidateId}` }
  const c = cand.data as { id: string; order_id: string; passed: boolean | null }
  if (c.passed === false) return { ok: false, says: '검사에서 탈락한 후보는 고를 수 없다 — 다시 그리기를 건다.' }

  const ord = await db.from('cover_art_orders').select('id, target_kind, target_key, status').eq('id', c.order_id).maybeSingle()
  if (ord.error || !ord.data) return { ok: false, says: `주문을 못 찾았다: ${ord.error?.message ?? c.order_id}` }
  const o = ord.data as { id: string; target_kind: string; target_key: string; status: CoverOrderStatus }
  if (o.status === 'held') return { ok: false, says: '보류된 권이다(개정 결정 필요) — 고를 수 없다.' }

  const at = new Date().toISOString()
  const sup = await db
    .from('cover_art_applied')
    .update({ superseded_at: at })
    .eq('target_kind', o.target_kind)
    .eq('target_key', o.target_key)
    .is('superseded_at', null)
  if (sup.error) return { ok: false, says: `이전 적용을 못 내렸다: ${sup.error.message}` }

  const ins = await db.from('cover_art_applied').insert({
    target_kind: o.target_kind,
    target_key: o.target_key,
    candidate_id: c.id,
    provisional: false,
    applied_by: admin.id,
    applied_at: at,
  })
  if (ins.error) return { ok: false, says: `적용을 못 남겼다: ${ins.error.message}` }

  await db.from('cover_art_candidates').update({ picked_by: admin.id, picked_at: at }).eq('id', c.id)
  await db.from('cover_art_orders').update({ status: 'applied', updated_at: at }).eq('id', o.id)
  revalidatePath(PATH)
  return { ok: true, says: `${o.target_key} — 사람이 골랐다(확정). 이전 그림 판은 기록에 남는다.` }
}
