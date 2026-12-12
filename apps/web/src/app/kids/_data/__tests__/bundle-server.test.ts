// apps/web/src/app/kids/_data/__tests__/bundle-server.test.ts
import {beforeEach,afterEach,describe,it,expect,vi} from 'vitest'
const mocks=vi.hoisted(()=>({guardian:vi.fn(),admin:vi.fn(),from:vi.fn()}))
vi.mock('server-only',()=>({}))
vi.mock('../profiles',()=>({guardianClient:mocks.guardian}))
vi.mock('@/lib/supabase/admin',()=>({createAdminClient:mocks.admin}))
import {loadPlayCatalog} from '../bundle-server'
import {KIDS_COURSES,KIDS_UNITS} from '../catalog'
import {KIDS_UNIT_QUIZZES} from '../quiz-catalog'
const manifest={schemaVersion:1,id:'sound',revision:'1',islands:[{id:'sound',title:'소리',vLevel:0,levels:[{id:'sound-1',title:'처음',order:1,vLevel:0,unitIds:KIDS_UNITS.map(unit=>unit.id)}]}],units:KIDS_UNITS,courses:KIDS_COURSES,quizzes:KIDS_UNIT_QUIZZES}
describe('published bundle source isolation',()=>{
 beforeEach(()=>{vi.clearAllMocks();vi.stubEnv('PLAY_BUNDLES_ENABLED','1');mocks.guardian.mockResolvedValue({});mocks.admin.mockReturnValue({from:mocks.from});mocks.from.mockImplementation((table:string)=>{const result=table==='play_bundle_releases'?{data:{bundle_id:'sound',bundle_revision:'1'},error:null}:{data:[{id:'sound',revision:'1',manifest}],count:1,error:null};return {select:()=>({eq:()=>({...result,single:async()=>result})})}})})
 afterEach(()=>{vi.unstubAllEnvs()})
 it('only uses legacy authored content while rollout is disabled',async()=>{vi.stubEnv('PLAY_BUNDLES_ENABLED','');expect((await loadPlayCatalog()).courses).toBe(KIDS_COURSES);expect(mocks.admin).not.toHaveBeenCalled()})
 it('requires real cookie authentication before the service reader',async()=>{mocks.guardian.mockRejectedValue(new Error('unauthorized'));await expect(loadPlayCatalog()).rejects.toThrow('unauthorized');expect(mocks.admin).not.toHaveBeenCalled()})
 it('reads the active published revision and retains historical source data',async()=>{expect(await loadPlayCatalog()).toMatchObject({bundle:{id:'sound',revision:'1'},history:[manifest]})})
 it('preserves validated unit-bound sourceRefs in the active catalog and immutable history',async()=>{const linked={...manifest,sourceRefs:[{kind:'worksheet',id:'everyen-play:0',unitId:KIDS_UNITS[0].id}]};mocks.from.mockImplementation((table:string)=>{const result=table==='play_bundle_releases'?{data:{bundle_id:'sound',bundle_revision:'1'},error:null}:{data:[{id:'sound',revision:'1',manifest:linked}],count:1,error:null};return {select:()=>({eq:()=>({...result,single:async()=>result})})}});const result=await loadPlayCatalog();expect(result.sourceRefs).toEqual(linked.sourceRefs);expect(result.history?.[0].sourceRefs).toEqual(linked.sourceRefs)})
 it('does not silently substitute local courses after a DB error',async()=>{mocks.from.mockImplementation(()=>({select:()=>({eq:()=>({single:async()=>({data:null,error:{code:'42P01'}})})})}));await expect(loadPlayCatalog()).rejects.toThrow('확인')})
 it('fails closed when exact result count is absent',async()=>{mocks.from.mockImplementation((table:string)=>{const result=table==='play_bundle_releases'?{data:{bundle_id:'sound',bundle_revision:'1'},error:null}:{data:[{id:'sound',revision:'1',manifest}],count:null,error:null};return {select:()=>({eq:()=>({...result,single:async()=>result})})}});await expect(loadPlayCatalog()).rejects.toThrow('확인')})
})
