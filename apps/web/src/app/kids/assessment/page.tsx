// apps/web/src/app/kids/assessment/page.tsx
import { redirect } from 'next/navigation'
import { PlayAssessmentRoute } from '@/components/kids/PlayAssessmentRoute'
import { PLAY_APP_PATH } from '@/lib/brand'
import { loadKidsAccount } from '../_data/profiles'
import { loadPlayAssessment } from '../_data/expansion-actions'
import { serverActionPort } from '../_data/port'
export default async function PlayAssessmentPage({searchParams}: {searchParams:{kind?:string;level?:string}}) {
  const account=await loadKidsAccount()
  if(!account.selectedId)redirect(PLAY_APP_PATH)
  const kind=searchParams.kind==='promotion'?'promotion':'placement'
  const assessment=await loadPlayAssessment(account.selectedId,kind,searchParams.level)
  if(!assessment)redirect(PLAY_APP_PATH)
  return <PlayAssessmentRoute key={`${account.selectedId}:${assessment.id}`} childId={account.selectedId} assessment={assessment} onSubmit={serverActionPort.submitAssessment.bind(null,account.selectedId)}/>
}
