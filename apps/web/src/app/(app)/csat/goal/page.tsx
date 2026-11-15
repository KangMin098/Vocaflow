// apps/web/src/app/(app)/csat/goal/page.tsx
//
// 목표 도달 관리(뼈대 v5 · 설계서 C1 v2) — 입력 · 지도 · 격차 · 계획 · 점검 · 전망을 한 화면에.
// 엔진 스위치(CSAT_MAP_ENGINE=v5)가 켜져 있을 때만 연다. 꺼져 있으면 기존 학습지도(/csat)로 보낸다 — v4 경로는 그대로다.
import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { GoalReachScreen } from '@/components/csat/goal/GoalReachScreen'
import { learnerSession } from '@/lib/csat/diagnosis/learner'
import { isV5 } from '@/lib/csat/map/v5/engine'
import { loadGoalReachView } from '@/lib/csat/map/v5/server'
import { railExams } from '@/lib/csat/rail-data'
import { createAdminClient } from '@/lib/supabase/admin'
import type { SupabaseClient } from '@supabase/supabase-js'

export const metadata: Metadata = { title: '목표까지 — 학습지도' }
export const dynamic = 'force-dynamic'

export default async function GoalReachPage() {
  if (!isV5()) redirect('/csat')
  const { userId, identity } = await learnerSession()
  if (identity === 'unavailable') return <main className="break-keep p-6" role="alert"><h1>로그인 정보를 지금 확인하지 못했어요</h1><p className="mt-3">잠시 뒤 이 주소를 다시 열어 주세요.</p></main>
  if (!userId) redirect('/login?next=/csat/goal')
  const db = createAdminClient() as unknown as SupabaseClient
  try {
    const [{ view, data }, exams] = await Promise.all([loadGoalReachView(db, userId, new Date()), railExams()])
    return <GoalReachScreen initial={view} goal={data.goal} sessions={data.sessions} scoreRecords={data.scoreRecords} exams={exams.map((e) => ({ id: e.exam_id, label: e.label }))} hasPlan={data.plan !== null} appAnswersUnavailable={data.appAnswersUnavailable} />
  } catch (e) {
    console.error('[csat-goal]', e)
    return <main className="break-keep p-6" role="alert"><h1>기록을 불러오지 못했어요</h1><p className="mt-3">저장된 기록은 그대로예요. 잠시 뒤 다시 열어 주세요.</p></main>
  }
}
