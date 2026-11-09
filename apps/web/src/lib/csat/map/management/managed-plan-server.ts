// apps/web/src/lib/csat/map/management/managed-plan-server.ts
import 'server-only'
import { createHash } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import { loadSavedPlans,commitPlan,findCommitByKey } from '../v4/plan-store'
import { learnerCatalog } from './model'
import { readLearnerCatalog,readRelease } from './server'
import { buildManagedPlan,managedMetadata,sameManagedRequest,type ManagedPlanRequest } from './managed-plan'
export const managedTemplate=(workspaceId:string)=>`ws.managed-${createHash('sha256').update(workspaceId).digest('hex').slice(0,20)}`
export class ManagedPlanConflict extends Error {}
/** 저장 구조 미설치(승인 대기) — 라우트가 503 으로 메시지를 그대로 낸다 */
export class ManagedPlanUnavailable extends Error {}
export async function readManagedPlans(db:SupabaseClient,userId:string) {
  const saved=await loadSavedPlans(db,userId)
  const plans=[]
  for(const w of Object.values(saved.byTemplate)) {
    const meta=managedMetadata(w.latest.plan);if(!meta)continue
    const release=await readRelease(db,meta.releaseId)
    const catalog=learnerCatalog(release.document,release.id)
    const workspace=catalog.workspaces.find(x=>x.id===meta.workspaceId)
    plans.push({workspaceId:meta.workspaceId,releaseId:release.id,version:w.latest.version,title:workspace?.name??'이전 학습 묶음',goal:workspace?.goal??'',createdAt:w.latest.createdAt,materials:catalog.materials.filter(m=>meta.materialIds.includes(m.id)).map(m=>({id:m.id,title:m.title,href:m.href,role:m.role})),history:w.history.map(h=>({version:h.version,createdAt:h.createdAt,releaseId:managedMetadata(h.plan)?.releaseId??null}))})
  }
  return {installed:saved.status==='installed',plans}
}
export async function saveManagedPlan(db:SupabaseClient,userId:string,request:ManagedPlanRequest,now:string) {
  // Replay precedes active-version/content validation, including after release rollback.
  const prior=await findCommitByKey(db,userId,request.clientKey)
  if(prior){if(!sameManagedRequest(prior,request))throw new ManagedPlanConflict('같은 요청 키를 다른 계획에 사용할 수 없어요.');return {version:prior.version,reused:true}}
  const current=await readLearnerCatalog(db)
  if(current.status!=='active'||!current.catalog||current.catalog.releaseId!==request.releaseId)throw new ManagedPlanConflict('학습 기준이 바뀌었어요. 지도를 다시 확인해 주세요.')
  const built=buildManagedPlan(current.catalog,request)
  const saved=await loadSavedPlans(db,userId);if(saved.status!=='installed')throw new ManagedPlanUnavailable('계획 저장 기능을 준비하고 있어요.')
  const template=managedTemplate(request.workspaceId);const old=saved.byTemplate[template]
  const res=await commitPlan(db,{userId,template,templateTasks:built.order,canon:`map-${request.releaseId}`,plan:built,reason:!old?'initial':managedMetadata(old.latest.plan)?.releaseId!==request.releaseId?'definition_change':'learner_adjust',note:null,asOf:now,goalVersionId:saved.goalVersionId,expectedVersion:request.expectedVersion,clientKey:request.clientKey,restoreOf:null})
  if(!res.ok){if(res.status===409)throw new ManagedPlanConflict('계획이 먼저 바뀌었어요. 다시 불러와 주세요.');throw Error('계획을 저장하지 못했어요. 다시 확인해 주세요.')}
  const stored=await findCommitByKey(db,userId,request.clientKey)
  if(!stored||!sameManagedRequest(stored,request)||stored.version!==res.version)throw new ManagedPlanConflict('저장 결과를 확인하지 못했어요. 같은 요청으로 다시 시도해 주세요.')
  return {version:res.version,reused:res.reused}
}
