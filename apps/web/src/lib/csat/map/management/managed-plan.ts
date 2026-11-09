// apps/web/src/lib/csat/map/management/managed-plan.ts
import type { PlanPayload,PriorCommit } from '../v4/plan-commit'
import type { LearnerCatalog } from './model'
export interface ManagedPlanRequest { releaseId:string;workspaceId:string;expectedVersion:number;clientKey:string }
export interface ManagedPlan extends PlanPayload {
  catalog:{releaseId:string;workspaceId:string;materialIds:string[];request:{releaseId:string;workspaceId:string;expectedVersion:number}}
}
/** 요청 검증 실패(형식 · 식별자 · 지금 기준과의 대조) — 라우트가 400 으로 메시지를 그대로 낸다. 그 밖의 예외(DB · 내부)는 이 클래스가 아니다 */
export class ManagedPlanInputError extends Error {}
export function parseManagedPlanRequest(value:unknown):ManagedPlanRequest {
  if(!value||typeof value!=='object'||Array.isArray(value))throw new ManagedPlanInputError('계획 요청 형식이 올바르지 않습니다.')
  const v=value as Record<string,unknown>;const keys=['releaseId','workspaceId','expectedVersion','clientKey']
  if(Object.keys(v).some(k=>!keys.includes(k))||keys.some(k=>!(k in v)))throw new ManagedPlanInputError('계획 요청 항목이 올바르지 않습니다.')
  const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
  if(typeof v.releaseId!=='string'||!uuid.test(v.releaseId)||typeof v.clientKey!=='string'||!uuid.test(v.clientKey)||typeof v.workspaceId!=='string'||!/^ws\.[a-z0-9-]{1,40}$/.test(v.workspaceId)||!Number.isSafeInteger(v.expectedVersion)||(v.expectedVersion as number)<0)throw new ManagedPlanInputError('계획 식별자·버전을 확인해 주세요.')
  return v as unknown as ManagedPlanRequest
}
export function buildManagedPlan(catalog:LearnerCatalog,request:ManagedPlanRequest):ManagedPlan {
  if(catalog.releaseId!==request.releaseId)throw new ManagedPlanInputError('학습 기준이 바뀌었어요. 새 기준을 확인해 주세요.')
  const w=catalog.workspaces.find(w=>w.id===request.workspaceId);if(!w)throw new ManagedPlanInputError('이 학습 묶음은 현재 제공하지 않아요.')
  const order=[...w.core,...w.support]
  if(!order.length||order.length>50||new Set(order).size!==order.length)throw new ManagedPlanInputError('학습 묶음의 구성을 확인하지 못했어요.')
  // Material planning only; no synthetic independent assessment, mastery, or completion.
  const materials=catalog.materials.filter(m=>w.materialIds.includes(m.id)&&order.includes(m.task)&&['explanation','practice'].includes(m.role))
  if(!materials.length)throw new ManagedPlanInputError('계획에 넣을 설명·연습 자료를 준비하고 있어요.')
  const tasks=order.map(task=>{const available=materials.filter(m=>m.task===task).length;return {task,stage:null,planned:available,available,rule:null}})
  return {order,tasks,catalog:{releaseId:request.releaseId,workspaceId:request.workspaceId,materialIds:materials.map(m=>m.id),request:{releaseId:request.releaseId,workspaceId:request.workspaceId,expectedVersion:request.expectedVersion}}}
}
export function managedMetadata(plan:PlanPayload):ManagedPlan['catalog']|null {
  const c=(plan as Partial<ManagedPlan>).catalog
  return c&&typeof c.releaseId==='string'&&typeof c.workspaceId==='string'&&Array.isArray(c.materialIds)&&c.materialIds.every(id=>typeof id==='string')&&c.request?c:null
}
export function sameManagedRequest(prior:PriorCommit,request:ManagedPlanRequest):boolean {
  const c=managedMetadata(prior.plan)
  return !!c&&c.releaseId===request.releaseId&&c.workspaceId===request.workspaceId&&c.request.expectedVersion===request.expectedVersion&&prior.version===request.expectedVersion+1
}
