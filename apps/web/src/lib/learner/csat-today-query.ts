// apps/web/src/lib/learner/csat-today-query.ts
//
// `/hub` 의 기출 한 줄용 조회 — 기출 풀이 기록과 해설 열람 원장만 읽어 「할 차례인 일의 수」를 낸다(B9).
// 지도 전체 조회(loadMapPage)는 하지 않는다 — 홈이 그 비용을 지지 않게. 문항 고르기 · 학습 항목 단계는 `/csat` 이 한다.
// 읽지 못했으면 null — 화면은 그 줄을 세우지 않고 기존 「기출 이어서」(이 기기 기록)로 남는다. 「할 일 없음」으로 바꾸지 않는다.

import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { loadItemAnswers } from '@/lib/csat/attempts/item-answer'
import { learnerSession } from '@/lib/csat/diagnosis/learner'
import { todayHeadOf, type TodayHead } from '@/lib/csat/map/today'
import { loadExposureRows } from '@/lib/csat/map/v4/past-item-load'
import { createAdminClient } from '@/lib/supabase/admin'

export async function fetchCsatTodayHead(now: Date = new Date()): Promise<TodayHead | null> {
  try {
    const { userId } = await learnerSession()
    if (!userId) return null
    const db = createAdminClient() as unknown as SupabaseClient
    const [loaded, exposures] = await Promise.all([loadItemAnswers(db, userId), loadExposureRows(db, userId)])
    if (loaded.status !== 'ok' || exposures === null) return null
    // 기출을 풀어 본 적이 없으면 읽을 것이 없다(줄을 세우지 않는다)
    if (loaded.answers.length === 0) return null
    return todayHeadOf({ now, answers: loaded.answers, exposures })
  } catch (e) {
    console.error('[hub csat today]', e)
    return null
  }
}
