// apps/web/src/app/api/csat/dev-paper/route.test.ts
import { afterEach,describe,expect,it,vi } from 'vitest'
const mocks=vi.hoisted(()=>({enabled:vi.fn(),local:vi.fn(),user:vi.fn()}))
vi.mock('@/lib/csat/reflow/dev-paper',()=>({devPaperEnabled:mocks.enabled,localPaperPath:mocks.local}))
vi.mock('@/lib/supabase/server',()=>({createClient:async()=>({auth:{getUser:mocks.user}})}))
import { GET } from './route'
afterEach(()=>{vi.unstubAllEnvs();vi.clearAllMocks()})
describe('development paper boundary',()=>{
  it('production returns 404 without evaluating local directories or authenticating',async()=>{
    vi.stubEnv('NODE_ENV','production')
    expect((await GET(new Request('http://localhost/api/csat/dev-paper?exam=2026'))).status).toBe(404)
    expect(mocks.enabled).not.toHaveBeenCalled();expect(mocks.local).not.toHaveBeenCalled();expect(mocks.user).not.toHaveBeenCalled()
  })
  it('development still requires a real authenticated user',async()=>{
    vi.stubEnv('NODE_ENV','development');mocks.enabled.mockReturnValue(true);mocks.user.mockResolvedValue({data:{user:null}})
    expect((await GET(new Request('http://localhost/api/csat/dev-paper?exam=2026'))).status).toBe(401)
    expect(mocks.local).not.toHaveBeenCalled()
  })
})
