// apps/web/src/app/(app)/csat/criteria/page.tsx
//
// 「내 기준」 모아 보기(B3) — 담은 기준을 유형별로. 진입 계측은 (app)/layout 의 ScreenViewTracker 가 맡는다.
import type { Metadata } from 'next'
import type { SupabaseClient } from '@supabase/supabase-js'
import { NotebookPen } from 'lucide-react'

import { CriteriaScreen } from '@/components/csat/home/CriteriaScreen'
import { CsatShell } from '@/components/csat/home/CsatShell'
import { loadTypeNames } from '@/lib/csat/diagnosis/report'
import { railExams } from '@/lib/csat/rail-data'
import { createAdminClient } from '@/lib/supabase/admin'

export const metadata: Metadata = { title: '내 기준 모아 보기 — 기출' }
export const dynamic = 'force-dynamic'

export default async function CriteriaPage() {
  const exams = await railExams()
  // 유형 이름을 못 읽어도 화면은 연다(묶음 이름만 「기타」)
  let typeNames: Record<string, string> = {}
  try {
    typeNames = await loadTypeNames(createAdminClient() as unknown as SupabaseClient)
  } catch (e) {
    console.error('[csat-criteria type names]', e)
  }
  return (
    <CsatShell place="formulas" exams={exams} pill={<><NotebookPen size={13} aria-hidden="true" />내 기준</>}>
      <CriteriaScreen typeNames={typeNames} />
    </CsatShell>
  )
}
