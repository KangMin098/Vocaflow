// apps/web/src/app/(app)/csat/patterns/page.tsx
//
// B6 내 오답 패턴(CSAT_ANALYSIS_V2 일 때만) — 스위치가 꺼져 있으면 옛 「내 진단」 으로 보낸다.
// 로그인 확인 뒤 서버가 service role 로 본인 기록만 읽는다(조회만).

import type { SupabaseClient } from '@supabase/supabase-js'
import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { DiagnosisShell } from '@/components/csat/diagnosis/DiagnosisShell'
import { IdentityUnavailable } from '@/components/csat/diagnosis/IdentityUnavailable'
import { WrongPatternsView } from '@/components/csat/diagnosis/WrongPatternsView'
import type { TrapFamily } from '@/lib/csat/diagnosis/engine/types'
import { TRAP_FAMILY_NAME } from '@/lib/csat/diagnosis/labels'
import { OPERATION_LABEL } from '@/lib/csat/inquiry/labels'
import { learnerSession } from '@/lib/csat/diagnosis/learner'
import { loadWrongPatterns } from '@/lib/csat/patterns/patterns-server'
import { lureName } from '@/lib/csat/method/lure-names'
import { railExams } from '@/lib/csat/rail-data'
import { createAdminClient } from '@/lib/supabase/admin'

export const metadata: Metadata = { title: '내 오답 패턴 — 기출분석공간' }
export const dynamic = 'force-dynamic'

export default async function PatternsPage() {
  if (process.env.CSAT_ANALYSIS_V2 !== '1') redirect('/csat/diagnosis')
  const { userId, identity } = await learnerSession()
  if (identity === 'unavailable') {
    return (
      <DiagnosisShell exams={await railExams()} screen="patterns">
        <IdentityUnavailable href="/csat/patterns" />
      </DiagnosisShell>
    )
  }
  if (!userId) redirect('/login?next=/csat/patterns')
  const db = createAdminClient() as unknown as SupabaseClient
  const loaded = await loadWrongPatterns(db, userId, '/csat/diagnosis').catch((e) => { console.error('[csat patterns]', e); return null })
  return (
    <DiagnosisShell exams={await railExams()} screen="patterns">
      {loaded ? (
        <WrongPatternsView
          patterns={loaded.patterns}
          judgmentsReadable={loaded.judgmentsReadable}
          typeName={(t) => loaded.typeNames[t] ?? t}
          familyName={(f) => TRAP_FAMILY_NAME[f as TrapFamily]?.admin ?? lureName(f) ?? OPERATION_LABEL[f] ?? f}
        />
      ) : (
        <p role="alert" className="break-keep">오답 패턴을 지금 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.</p>
      )}
    </DiagnosisShell>
  )
}
