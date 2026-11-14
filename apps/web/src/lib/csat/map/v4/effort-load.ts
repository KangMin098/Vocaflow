// apps/web/src/lib/csat/map/v4/effort-load.ts
//
// 다른 모듈의 수행량 — 지도에 「얼마나 했나」로만 보인다(2026-11-14 승인 · docs/csat-learner/LEARNING_MAP_OTHER_MODULE_EVIDENCE_PROPOSAL.md).
//   · 플래시카드 · 단어장 복습 횟수 → 어휘 항목(V1 · V2)의 바로잡기 수행량. 정오를 학습자가 스스로 매기므로 판정 근거가 아니다.
//   · 구문 연습(문단 순서 · 삽입) 정오 → 문장 사이 관계(R2)의 기록 수. R2 는 정본이 약함 판정을 막은 항목이라 기록 수만.
// 상태(as-is) · 계획은 바꾸지 않는다. 조회 실패는 null — 0 회로 보이지 않게.

import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

export interface OtherModuleEffort {
  /** 플래시카드 · 단어장에서 복습한 횟수(본인 기록 행 수) */
  vocabReviews: number
  /** 구문 연습에서 푼 문항 수 · 그중 맞힌 수(정오가 기록된 것만) */
  syntax: { items: number; correct: number }
}

const MISSING = new Set(['42P01', 'PGRST205'])
const VOCAB_MODULES = ['flashcard', 'wordvault']

export async function loadOtherModuleEffort(db: SupabaseClient, userId: string): Promise<OtherModuleEffort | null> {
  try {
    const [reviews, all, right] = await Promise.all([
      db.from('learning_records').select('id', { count: 'exact', head: true }).eq('user_id', userId).in('module', VOCAB_MODULES),
      db.from('csat_item_attempts').select('id', { count: 'exact', head: true }).eq('user_id', userId).not('dcp_item_id', 'is', null).not('is_correct', 'is', null),
      db.from('csat_item_attempts').select('id', { count: 'exact', head: true }).eq('user_id', userId).not('dcp_item_id', 'is', null).eq('is_correct', true),
    ])
    for (const r of [reviews, all, right]) {
      // 표가 없으면(미설치) 수행량 0 이 맞다. 그 밖의 오류 · 수를 못 받은 경우는 모름(null)
      if (r.error) { if (!MISSING.has(r.error.code ?? '')) return null }
      else if (typeof r.count !== 'number') return null
    }
    return { vocabReviews: reviews.count ?? 0, syntax: { items: all.count ?? 0, correct: right.count ?? 0 } }
  } catch (e) {
    console.error('[csat-map other module effort]', e)
    return null
  }
}
