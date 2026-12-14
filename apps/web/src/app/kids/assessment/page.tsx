// apps/web/src/app/kids/assessment/page.tsx
import { redirect } from 'next/navigation'
import { PlayAssessmentRoute } from '@/components/kids/PlayAssessmentRoute'
import { PlayGraduationRoute } from '@/components/kids/PlayGraduationRoute'
import { PLAY_APP_PATH } from '@/lib/brand'
import { loadKidsAccount } from '../_data/profiles'
import { loadPlayAssessment } from '../_data/expansion-actions'
import { loadPlayGraduation, submitPlayGraduation } from '../_data/graduation-actions'
import { serverActionPort } from '../_data/port'
export default async function PlayAssessmentPage({searchParams}: {searchParams:{kind?:string;level?:string;preview?:string}}) {
  const account=await loadKidsAccount()
  if(!account.selectedId)redirect(PLAY_APP_PATH)
  if(searchParams.kind==='graduation'){
    // 졸업 평가(PLAY_MOTTO_DESIGN §3). preview=1 은 admin/curator 만 — 서버가 다시 확인한다.
    const view=await loadPlayGraduation(account.selectedId,searchParams.preview==='1').catch(()=>null)
    if(!view)redirect(PLAY_APP_PATH)
    return <PlayGraduationRoute key={account.selectedId} view={view} onSubmit={submitPlayGraduation.bind(null,account.selectedId)}/>
  }
  const kind=searchParams.kind==='promotion'?'promotion':'placement'
  const assessment=await loadPlayAssessment(account.selectedId,kind,searchParams.level)
  if(!assessment)redirect(PLAY_APP_PATH)
  return <PlayAssessmentRoute key={`${account.selectedId}:${assessment.id}`} childId={account.selectedId} assessment={assessment} onSubmit={serverActionPort.submitAssessment.bind(null,account.selectedId)}/>
}
