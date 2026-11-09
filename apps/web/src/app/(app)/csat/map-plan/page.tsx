// apps/web/src/app/(app)/csat/map-plan/page.tsx
import { redirect } from 'next/navigation'
import { learnerSession } from '@/lib/csat/diagnosis/learner'
import { createAdminClient } from '@/lib/supabase/admin'
import { readManagedPlans } from '@/lib/csat/map/management/managed-plan-server'
import { readLearnerCatalog } from '@/lib/csat/map/management/server'
import { ManagedStudyPlan } from '@/components/csat/diagnosis/map/ManagedStudyPlan'
import { DiagnosisShell } from '@/components/csat/diagnosis/DiagnosisShell'
import { IdentityUnavailable } from '@/components/csat/diagnosis/IdentityUnavailable'
import { railExams } from '@/lib/csat/rail-data'
export const dynamic='force-dynamic'
export default async function ManagedPlansPage({searchParams}:{searchParams:{workspace?:string}}) {
  const {userId,identity}=await learnerSession()
  // 로그인 확인 실패는 비로그인이 아니다 — 로그인 화면으로 보내지 않고 같은 주소를 다시 열게 한다
  if(identity==='unavailable')return <DiagnosisShell exams={await railExams()} screen="report"><IdentityUnavailable href="/csat/map-plan" /></DiagnosisShell>
  if(!userId)redirect('/login?next=/csat/map-plan')
  const db=createAdminClient()
  let content
  try {const [plans,current]=await Promise.all([readManagedPlans(db,userId),readLearnerCatalog(db)]);if(current.status==='error')throw Error('catalog unavailable');content=<ManagedStudyPlan initial={plans} catalog={current.catalog} viewerId={userId} initialWorkspace={searchParams.workspace}/>}
  catch {content=<section className="break-keep p-6" role="alert"><h2>계획을 불러오지 못했어요</h2><p className="my-3">저장한 계획을 바꾸지 않았어요. 잠시 뒤 다시 확인해 주세요.</p><a href="/csat/map-plan" className="inline-flex min-h-11 items-center underline focus-visible:outline">다시 불러오기</a></section>}
  return <DiagnosisShell exams={await railExams()} screen="report">{content}</DiagnosisShell>
}
