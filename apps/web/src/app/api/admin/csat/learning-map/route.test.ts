// apps/web/src/app/api/admin/csat/learning-map/route.test.ts
import { beforeEach,describe,expect,it,vi } from 'vitest'
import { NextRequest,NextResponse } from 'next/server'
const m=vi.hoisted(()=>({guard:vi.fn(),read:vi.fn(),command:vi.fn()}))
vi.mock('@/lib/auth/require-admin-api',()=>({requireAdminApi:m.guard}))
vi.mock('@/lib/supabase/admin',()=>({createAdminClient:()=>({})}))
vi.mock('@/lib/csat/map/management/server',()=>({readManagement:m.read,runMapCommand:m.command}))
import { GET,POST } from './route'
const req=(body:unknown,origin='http://localhost:3000')=>new NextRequest('http://localhost:3000/api/admin/csat/learning-map',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(body)})
beforeEach(()=>{vi.clearAllMocks();m.guard.mockResolvedValue({id:'admin',role:'admin'});m.read.mockResolvedValue({installed:true});m.command.mockResolvedValue({id:'draft'})})
describe('management API security boundary',()=>{
  it('does not read or write before authentication',async()=>{
    m.guard.mockResolvedValue(NextResponse.json({error:'Unauthorized'},{status:401}))
    expect((await GET(new NextRequest('http://localhost:3000/api/admin/csat/learning-map'))).status).toBe(401);expect((await POST(req({action:'apply',input:{}}))).status).toBe(401)
    expect(m.read).not.toHaveBeenCalled();expect(m.command).not.toHaveBeenCalled()
  })
  it('allows curator read but denies all mutations',async()=>{
    m.guard.mockResolvedValue({id:'curator',role:'curator'})
    expect((await GET(new NextRequest('http://localhost:3000/api/admin/csat/learning-map'))).status).toBe(200);expect((await POST(req({action:'create',input:{}}))).status).toBe(403);expect(m.command).not.toHaveBeenCalled()
  })
  it('rejects cross-origin changes and binds actor to authenticated identity',async()=>{
    expect((await POST(req({action:'create',input:{}},'https://elsewhere.invalid'))).status).toBe(403)
    expect(m.command).not.toHaveBeenCalled()
    expect((await POST(req({action:'create',input:{actor:'attacker'}}))).status).toBe(200)
    expect(m.command.mock.calls[0][1]).toBe('admin')
  })
  it('does not turn a failed read into empty data',async()=>{
    m.read.mockRejectedValue(Error('database error'))
    expect((await GET(new NextRequest('http://localhost:3000/api/admin/csat/learning-map'))).status).toBe(503)
  })
  it('reports a concurrent revision conflict as 409 without overwriting',async()=>{
    m.command.mockRejectedValue(Object.assign(Error('conflict'),{status:409}))
    expect((await POST(req({action:'save',input:{}}))).status).toBe(409)
  })
  it('rejects malformed payload and bounds input size',async()=>{
    expect((await POST(req({action:'create',input:[]}))).status).toBe(400)
    const huge=new NextRequest('http://localhost:3000/api/admin/csat/learning-map',{method:'POST',headers:{origin:'http://localhost:3000','content-length':'1200000'},body:'{}'})
    expect((await POST(huge)).status).toBe(413);expect(m.command).not.toHaveBeenCalled()
  })
})
