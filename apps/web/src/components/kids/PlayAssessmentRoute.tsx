// apps/web/src/components/kids/PlayAssessmentRoute.tsx
'use client'
import { usePlayNav } from '@/lib/play-port/nav'
import { PlayAssessmentView } from './PlayExpansionHub'
import type { PlayAssessment } from '@/app/kids/_data/expansion'
import type { PlayExpansionState } from '@/app/kids/_data/expansion'
import type { QuizAnswer } from '@/app/kids/_data/curriculum'
import { useKidsAudio } from './useKidsAudio'
import { AudioRecovery } from './AudioRecovery'
import { PLAY_APP_PATH } from '@/lib/brand'
export function PlayAssessmentRoute({childId,assessment,onSubmit,motion}: {childId:string;assessment:PlayAssessment;onSubmit:(id:string,answers:QuizAnswer[])=>Promise<PlayExpansionState>;/** PLAY_MOTION_ENABLED 일 때만 참 */motion?:boolean}) {
  const router=usePlayNav(),{play,stop,failed,retry}=useKidsAudio()
  return <PlayAssessmentView childId={childId} assessment={assessment} onClose={()=>{stop();router.push(PLAY_APP_PATH)}} onSubmit={onSubmit} play={src=>void play(src)} stop={stop} audioRecovery={failed?<AudioRecovery onRetry={retry}/>:undefined} refreshAfterSubmit={false}{...(motion?{motion}:{})}/>
}
