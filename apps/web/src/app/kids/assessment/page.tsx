// apps/web/src/app/kids/assessment/page.tsx
import { redirect } from 'next/navigation'
import { PlayAssessmentRoute } from '@/components/kids/PlayAssessmentRoute'
import { PlayGraduationRoute } from '@/components/kids/PlayGraduationRoute'
import { PLAY_APP_PATH } from '@/lib/brand'
import { loadKidsAccount } from '../_data/profiles'
import { loadPlayAssessment, loadPlayExpansion, submitPlayAssessmentSupport } from '../_data/expansion-actions'
import { loadPlayGraduation, submitPlayGraduation } from '../_data/graduation-actions'
import { serverActionPort } from '../_data/port'
import { playMotionEnabled } from '../_data/motion-server'
import { playFriendsEnabled } from '../_data/friends-server'
import { loadPlayStartFinder, stepPlayStartFinder, submitPlayStart } from '../_data/start-finder-actions'
import { PlayStartFinderRoute } from '@/components/kids/PlayStartFinder'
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
  // 처음 소리 여행은 한 번이다(허브의 시작 단추도 배치 기록이 있으면 숨는다) — 다시 들어오면 홈으로.
  if(kind==='placement'&&(await loadPlayExpansion(account.selectedId)).assessments.some(row=>row.kind==='placement'))redirect(PLAY_APP_PATH)
  // 처음 여는 아이(시작 위치 기록 없음): 보호자 고르기 → 시작 섬 찾기(M7 17). 기록이 있으면 아래 옛 배치 다섯 문항(보호자 「다시 하기」)이 그대로다.
  if(kind==='placement'){
    const start=await loadPlayStartFinder(account.selectedId).catch(()=>null)
    if(start?.needed)return <PlayStartFinderRoute key={account.selectedId} items={start.items} bundleIslands={start.bundleIslands} onStep={stepPlayStartFinder.bind(null,account.selectedId)} onSubmit={submitPlayStart.bind(null,account.selectedId)}/>
  }
  const assessment=await loadPlayAssessment(account.selectedId,kind,searchParams.level)
  if(!assessment)redirect(PLAY_APP_PATH)
  return <PlayAssessmentRoute key={`${account.selectedId}:${assessment.id}`} childId={account.selectedId} assessment={assessment} onSubmit={serverActionPort.submitAssessment.bind(null,account.selectedId)}{...(assessment.support?{onSupport:submitPlayAssessmentSupport.bind(null,account.selectedId)}:{})}{...(playMotionEnabled()?{motion:true}:{})}{...(playFriendsEnabled()?{friends:true}:{})}/>
}
