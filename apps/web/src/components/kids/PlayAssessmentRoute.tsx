// apps/web/src/components/kids/PlayAssessmentRoute.tsx
'use client'
import { usePlayNav } from '@/lib/play-port/nav'
import { PlayAssessmentView } from './PlayExpansionHub'
import type { PlayAssessment } from '@/app/kids/_data/expansion'
import type { PlayExpansionState } from '@/app/kids/_data/expansion'
import type { QuizAnswer } from '@/app/kids/_data/curriculum'
import { useKidsAudio } from './useKidsAudio'
import { AudioRecovery } from './AudioRecovery'
import { KidsQuizSupport } from './KidsUnitQuiz'
import { PLAY_APP_PATH } from '@/lib/brand'
/**
 * 레벨 소리 찾기. 두 번 못 넘은 승급(assessment.support)은 먼저 유닛 확인과 같은 도움 화면을 한 번 본다(M7 1) —
 * 도움을 마치면 화면이 새로 읽혀 「도움 받음」 시도가 열린다.
 */
export function PlayAssessmentRoute({childId,assessment,onSubmit,onSupport,motion}: {childId:string;assessment:PlayAssessment;onSubmit:(id:string,answers:QuizAnswer[])=>Promise<PlayExpansionState>;onSupport?:(attemptId:string,questionId:string,choiceWord:string)=>Promise<{correct:boolean;state:unknown}>;/** PLAY_MOTION_ENABLED 일 때만 참 */motion?:boolean}) {
  const router=usePlayNav(),{play,stop,failed,retry}=useKidsAudio()
  const support=assessment.support
  if(support&&onSupport)return <KidsQuizSupport quiz={assessment.quiz} supportIndex={support.index} onContinue={(questionId,choiceWord)=>onSupport(support.attemptId,questionId,choiceWord)}/>
  return <PlayAssessmentView childId={childId} assessment={assessment} onClose={()=>{stop();router.push(PLAY_APP_PATH)}} onSubmit={onSubmit} play={src=>void play(src)} stop={stop} audioRecovery={failed?<AudioRecovery onRetry={retry}/>:undefined} refreshAfterSubmit={false}{...(motion?{motion}:{})}/>
}
