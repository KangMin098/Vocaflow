// apps/web/src/lib/csat/map/management/__tests__/managed-plan.test.ts
import { describe,it,expect } from 'vitest'
import { baselineCatalog } from '../baseline'
import { learnerCatalog } from '../model'
import { buildManagedPlan,parseManagedPlanRequest,sameManagedRequest } from '../managed-plan'
const releaseId='11111111-1111-4111-8111-111111111111',clientKey='22222222-2222-4222-8222-222222222222'
const request={releaseId,workspaceId:'ws.vocab-context',expectedVersion:0,clientKey}
describe('release-bound material plan',()=>{
  it('does not accept client quantities, actor or assessment policy',()=>{
    expect(parseManagedPlanRequest(request)).toEqual(request)
    for(const extra of [{userId:'other'},{planned:999},{rubric:'fake'}])expect(()=>parseManagedPlanRequest({...request,...extra})).toThrow()
  })
  it('uses actual material membership without grading or completion fields',()=>{
    const p=buildManagedPlan(learnerCatalog(baselineCatalog(),releaseId),request)
    expect(p.catalog.releaseId).toBe(releaseId);expect(p.catalog.materialIds.length).toBeGreaterThan(0)
    expect(p.tasks.every(t=>t.stage===null)).toBe(true)
    for(const field of ['is_correct','mastery','completed'])expect(JSON.stringify(p)).not.toContain(field)
  })
  it('does not silently save from a different release or an unavailable workspace',()=>{
    const c=learnerCatalog(baselineCatalog(),releaseId)
    expect(()=>buildManagedPlan(c,{...request,releaseId:clientKey})).toThrow('학습 기준')
    expect(()=>buildManagedPlan(c,{...request,workspaceId:'ws.unknown'})).toThrow('현재 제공')
  })
  it('replay equivalence includes release, workspace and original version',()=>{
    const plan=buildManagedPlan(learnerCatalog(baselineCatalog(),releaseId),request)
    const prior={template:'ws.managed-a',version:1,workspaceId:'x',plan,reason:'initial' as const,note:null,restoredFrom:null}
    expect(sameManagedRequest(prior,request)).toBe(true)
    expect(sameManagedRequest(prior,{...request,releaseId:clientKey})).toBe(false)
    expect(sameManagedRequest(prior,{...request,expectedVersion:1})).toBe(false)
  })
})
