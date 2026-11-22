// apps/web/src/lib/csat/patterns/analysis-versions.ts
//
// 문항별 화면 분석 판본 = csat_item_analyses 의 published 최신 version(learner.ts 해설 조회와 같은 기준).
// ⚠️ csat_items 에는 analysis_version 컬럼이 없다 — 그 컬럼을 읽던 패턴 · 들어오기 조회가 42703 으로
//    「불러오지 못했어요」 를 냈다(F 11:45 e2e). 판본은 언제나 여기서 읽는다.

import type { SupabaseClient } from '@supabase/supabase-js'

import { selectByChunks } from '../diagnosis/fetch'

/** 행들에서 문항별 최신 판본을 고른다(순수) */
export function latestVersions(rows: readonly { item_id: string; version: number | null }[]): Map<string, number> {
  const out = new Map<string, number>()
  for (const r of rows) {
    if (typeof r.version !== 'number') continue
    const cur = out.get(r.item_id)
    if (cur == null || r.version > cur) out.set(r.item_id, r.version)
  }
  return out
}

export async function publishedAnalysisVersions(db: SupabaseClient, ids: readonly string[]): Promise<Map<string, number>> {
  if (!ids.length) return new Map()
  const rows = await selectByChunks<{ item_id: string; version: number | null }>(
    [...ids], 100,
    (chunk) => db.from('csat_item_analyses').select('item_id, version').in('item_id', chunk).eq('status', 'published'),
    'csat_item_analyses',
  )
  return latestVersions(rows)
}
