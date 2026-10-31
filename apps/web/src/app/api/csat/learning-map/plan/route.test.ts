// apps/web/src/app/api/csat/learning-map/plan/route.test.ts
import { beforeEach,describe,it,expect,vi } from 'vitest'
import { NextRequest,NextResponse } from 'next/server'
const m=vi.hoisted(()=>({context:vi.fn(),read:vi.fn(),save:vi.fn()}))
vi.mock('@/lib/csat/diagnosis/route-helpers',()=>({learnerContext:m.context}))
vi.mock('@/lib/csat/map/management/managed-plan-server',()=>({readManagedPlans:m.read,saveManagedPlan:m.save,ManagedPlanConflict:class extends Error{}}))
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
