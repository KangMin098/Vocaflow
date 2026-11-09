// apps/web/src/app/api/csat/learning-map/plan/route.test.ts
import { beforeEach,describe,it,expect,vi } from 'vitest'
import { NextRequest,NextResponse } from 'next/server'
const m=vi.hoisted(()=>({context:vi.fn(),read:vi.fn(),save:vi.fn(),Conflict:class extends Error{},Unavailable:class extends Error{}}))
vi.mock('@/lib/csat/diagnosis/route-helpers',()=>({learnerContext:m.context}))
vi.mock('@/lib/csat/map/management/managed-plan-server',()=>({readManagedPlans:m.read,saveManagedPlan:m.save,ManagedPlanConflict:m.Conflict,ManagedPlanUnavailable:m.Unavailable}))
import { GET,POST } from './route'
const input={releaseId:'11111111-1111-4111-8111-111111111111',workspaceId:'ws.vocab-context',expectedVersion:0,clientKey:'22222222-2222-4222-8222-222222222222'}
const req=(body:unknown,origin='http://localhost:3000')=>new NextRequest('http://localhost:3000/api/csat/learning-map/plan',{method:'POST',headers:{origin},body:JSON.stringify(body)})
beforeEach(()=>{vi.clearAllMocks();m.context.mockResolvedValue({db:{},userId:'owner'});m.read.mockResolvedValue({plans:[]});m.save.mockResolvedValue({version:1,reused:false})})
describe('personal managed plan API',()=>{
  it('requires login before reading or writing',async()=>{m.context.mockResolvedValue(NextResponse.json({error:'login'},{status:401}));expect((await GET()).status).toBe(401);expect((await POST(req(input))).status).toBe(401);expect(m.save).not.toHaveBeenCalled();expect(m.read).not.toHaveBeenCalled()})
  it('binds reads and writes to the authenticated owner',async()=>{expect((await GET()).status).toBe(200);expect(m.read.mock.calls[0][1]).toBe('owner');expect((await POST(req(input))).status).toBe(200);expect(m.save.mock.calls[0][1]).toBe('owner')})
  it('rejects cross-origin and injected quantities or identity',async()=>{expect((await POST(req(input,'https://elsewhere.invalid'))).status).toBe(403);expect((await POST(req({...input,userId:'other',planned:999}))).status).toBe(400);expect(m.save).not.toHaveBeenCalled()})
  it('does not turn unreadable plans into an empty list',async()=>{m.read.mockRejectedValue(Error('read failed'));expect((await GET()).status).toBe(503)})
})
describe('POST error separation — only validation is 400, internals never leak',()=>{
  beforeEach(()=>{vi.spyOn(console,'error').mockImplementation(()=>{})})
  it('unknown save failure → 500 with a generic message (no internal text)',async()=>{
    m.save.mockRejectedValue(Error('relation learner_workspace_plan: permission denied for secret_column'))
    const res=await POST(req(input));expect(res.status).toBe(500)
    const body=await res.json() as {error:string};expect(body.error).toBe('계획 저장에 실패했어요.');expect(body.error).not.toContain('secret');expect(body.error).not.toContain('permission')
  })
  it('non-Error rejection → 500 generic',async()=>{m.save.mockRejectedValue('boom');expect((await POST(req(input))).status).toBe(500)})
  it('conflict → 409 with its message · not installed → 503 with its message',async()=>{
    m.save.mockRejectedValue(new m.Conflict('같은 요청 키를 다른 계획에 사용할 수 없어요.'))
    const c=await POST(req(input));expect(c.status).toBe(409);expect(((await c.json()) as {error:string}).error).toContain('같은 요청 키')
    m.save.mockRejectedValue(new m.Unavailable('계획 저장 기능을 준비하고 있어요.'))
    const u=await POST(req(input));expect(u.status).toBe(503);expect(((await u.json()) as {error:string}).error).toContain('준비하고')
  })
  it('validation stays 400 with its message · malformed JSON is 400 not 500',async()=>{
    const v=await POST(req({...input,expectedVersion:-1}));expect(v.status).toBe(400);expect(((await v.json()) as {error:string}).error).toContain('식별자·버전');expect(m.save).not.toHaveBeenCalled()
    const bad=new NextRequest('http://localhost:3000/api/csat/learning-map/plan',{method:'POST',headers:{origin:'http://localhost:3000'},body:'{not json'})
    const j=await POST(bad);expect(j.status).toBe(400);expect(((await j.json()) as {error:string}).error).toContain('형식')
  })
})
