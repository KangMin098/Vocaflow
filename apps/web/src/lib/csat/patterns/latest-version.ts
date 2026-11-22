// apps/web/src/lib/csat/patterns/latest-version.ts
// 문항별 화면 판본 = csat_item_analyses 의 published 최신 version(learner.ts getItem 과 같은 규칙).
// csat_items 에는 analysis_version 컬럼이 없다 — 그 컬럼을 고르면 조회 전체가 실패해 패턴 · 무엇부터 화면이 비었다.
import type { SupabaseClient } from '@supabase/supabase-js'

export function latestVersions(rows: readonly { item_id: unknown; version: unknown }[]): Map<string, number> {
  const out = new Map<string, number>()
  for (const r of rows) {
    if (typeof r.item_id !== 'string' || typeof r.version !== 'number') continue
    const prev = out.get(r.item_id)
    if (prev === undefined || r.version > prev) out.set(r.item_id, r.version)
  }
  return out
}

export async function loadLatestVersions(db: SupabaseClient, ids: readonly string[]): Promise<Map<string, number>> {
  const out = new Map<string, number>()
  for (let i = 0; i < ids.length; i += 200) {
    const chunk = ids.slice(i, i + 200)
    const r = await db.from('csat_item_analyses').select('item_id, version').in('item_id', chunk).eq('status', 'published')
    if (r.error) throw new Error(`csat_item_analyses 조회 실패: ${r.error.message}`)
    for (const [k, v] of latestVersions((r.data ?? []) as { item_id: unknown; version: unknown }[])) out.set(k, v)
  }
  return out
}
