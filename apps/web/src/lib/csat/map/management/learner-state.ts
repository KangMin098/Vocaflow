// apps/web/src/lib/csat/map/management/learner-state.ts
import type { MapPageData } from '../load'
import { composeV4 } from '../v4/compose'
import { evidenceReadOf } from '../v62/evidence-read'
import type { LearnerCatalog } from './model'
import type { ManagedTaskState } from '@/components/csat/diagnosis/map/ManagedLearningMap'

const LABEL:Record<string,string>={unmeasurable:'확인 활동을 준비하고 있어요',not_checked:'아직 확인하지 않았어요',checking:'직접 확인 중이에요',need_confirmed:'이 조건에서 연습이 필요해요',resolved:'이번 다시 확인을 통과했어요',expired:'다시 확인할 때예요'}
/** Reuse the established engine only for explicitly preserved baseline concepts. */
export function managedLearnerState(data:MapPageData,catalog:LearnerCatalog) {
  const readError=evidenceReadOf(data)!=='ok'
  const states:Record<string,ManagedTaskState>={}
  if(readError)return {states,readError}
  const view=composeV4(data,{score:data.model.goal,set:data.model.goalSet})
  for(const t of catalog.tasks) {
    if(t.interpretation==='recheck'){states[t.id]={label:'새 기준으로 확인이 필요해요',next:null};continue}
    const plan=view?.taskPlans.find(p=>p.task===t.id)
    states[t.id]={label:plan?LABEL[plan.achievement]??'아직 확인하지 않았어요':'확인 활동을 준비하고 있어요',next:null}
    // Keep all original plan/exposure/reveal checks in their existing surface.
    const w=plan?.workspaces[0]
    if(w)states[t.id].next={href:`/csat/diagnosis?tab=map&view=full&map_legacy=1&map_task=${encodeURIComponent(t.id)}&ws=${encodeURIComponent(w)}`,label:'학습계획·가능한 활동 확인'}
  }
  return {states,readError}
}
