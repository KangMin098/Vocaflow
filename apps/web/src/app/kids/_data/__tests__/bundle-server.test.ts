// apps/web/src/app/kids/_data/__tests__/bundle-server.test.ts
import {beforeEach,afterEach,describe,it,expect,vi,type Mock} from 'vitest'
const mocks=vi.hoisted(()=>({guardian:vi.fn(),admin:vi.fn(),from:vi.fn(),owned:vi.fn()}))
vi.mock('server-only',()=>({}))
vi.mock('../profiles',()=>({guardianClient:mocks.guardian,ownedChild:(...args:unknown[])=>mocks.owned(...args)}))
vi.mock('@/lib/supabase/admin',()=>({createAdminClient:mocks.admin}))
import {devBundleChannelOpen,loadPlayCatalog} from '../bundle-server'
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

describe('per-child bundle channel (dev channel)',()=>{
 const CHILD='eae65f0b-c39d-4b0b-81b7-27dbfbcf2381', OTHER='11111111-1111-4111-8111-111111111111'
 const devManifest={...manifest,id:'letter',revision:'1'}
 const owned=mocks.owned
 let rpc:Mock
 /** DB 함수 play_active_manifest 흉내: 명단(listed)에 있고 dev 발행 행(devRelease)이 있으면 dev 꾸러미, 아니면 default. */
 function db({listed=[CHILD],devRelease=true}:{listed?:string[];devRelease?:boolean}={}){
  rpc=vi.fn(async(name:string,args:{p_child:string})=>{expect(name).toBe('play_active_manifest');return {data:listed.includes(args.p_child)&&devRelease?devManifest:manifest,error:null}})
  mocks.admin.mockReturnValue({from:mocks.from,rpc})
  mocks.from.mockImplementation((table:string)=>{const result=table==='play_bundle_releases'?{data:{bundle_id:'sound',bundle_revision:'1'},error:null}:{data:[{id:'sound',revision:'1',manifest},{id:'letter',revision:'1',manifest:devManifest}],count:2,error:null};return {select:()=>({eq:(column:string,value:string)=>{if(table==='play_bundle_releases') expect([column,value]).toEqual(['channel','default']);return {...result,single:async()=>result}}})}})
 }
 beforeEach(()=>{vi.clearAllMocks();vi.stubEnv('PLAY_BUNDLES_ENABLED','1');vi.stubEnv('NODE_ENV','development');vi.stubEnv('VERCEL_ENV','');vi.stubEnv('NEXT_PUBLIC_VERCEL_ENV','');vi.stubEnv('PLAY_DEV_BUNDLE_CHANNEL','dev');mocks.guardian.mockResolvedValue({db:{},guardianId:'g'});owned.mockResolvedValue(undefined);db()})
 afterEach(()=>{vi.unstubAllEnvs()})
 it('gives a non-listed child the default bundle',async()=>{const c=await loadPlayCatalog(OTHER);expect(c.channel).toBe('default');expect(c.bundle).toEqual({id:'sound',revision:'1'})})
 it('gives a listed child the dev bundle in a dev environment with the env flag set',async()=>{const c=await loadPlayCatalog(CHILD);expect(c.channel).toBe('dev');expect(c.bundle).toEqual({id:'letter',revision:'1'});expect(rpc).toHaveBeenCalledWith('play_active_manifest',{p_child:CHILD});expect(owned).toHaveBeenCalledWith({},'g',CHILD)})
 it('never asks for dev without the env flag',async()=>{vi.stubEnv('PLAY_DEV_BUNDLE_CHANNEL','');const c=await loadPlayCatalog(CHILD);expect(c.channel).toBe('default');expect(rpc).not.toHaveBeenCalled()})
 it.each([['NODE_ENV','production'],['VERCEL_ENV','production'],['NEXT_PUBLIC_VERCEL_ENV','production']])('is always default in production (%s) even for a listed child',async(key,value)=>{vi.stubEnv(key,value);const c=await loadPlayCatalog(CHILD);expect(c.channel).toBe('default');expect(rpc).not.toHaveBeenCalled();expect(devBundleChannelOpen(CHILD,{[key]:value,PLAY_DEV_BUNDLE_CHANNEL:'dev'})).toBe(false)})
 it('falls back to default when there is no dev release row',async()=>{db({devRelease:false});const c=await loadPlayCatalog(CHILD);expect(c.channel).toBe('default');expect(c.bundle).toEqual({id:'sound',revision:'1'})})
 it.each(['PGRST202','42883','42P01'])('falls back to default with a log when the DB function/table is missing (%s)',async(code)=>{const warn=vi.spyOn(console,'warn').mockImplementation(()=>{});mocks.admin.mockReturnValue({from:mocks.from,rpc:vi.fn(async()=>({data:null,error:{code}}))});const c=await loadPlayCatalog(CHILD);expect(c.channel).toBe('default');expect(warn).toHaveBeenCalledWith(expect.stringContaining('play_active_manifest'));warn.mockRestore()})
 it('fails closed on any other dev lookup error instead of guessing a channel',async()=>{mocks.admin.mockReturnValue({from:mocks.from,rpc:vi.fn(async()=>({data:null,error:{code:'57014'}}))});await expect(loadPlayCatalog(CHILD)).rejects.toThrow('확인')})
 it('fails closed when the dev manifest is not a published history row',async()=>{mocks.admin.mockReturnValue({from:mocks.from,rpc:vi.fn(async()=>({data:{...manifest,id:'ghost'},error:null}))});await expect(loadPlayCatalog(CHILD)).rejects.toThrow('확인')})
 it('refuses a dev lookup for a child the guardian does not own',async()=>{owned.mockRejectedValue(new Error('아이 프로필을 확인하지 못했습니다.'));await expect(loadPlayCatalog(CHILD)).rejects.toThrow('아이 프로필');expect(rpc).not.toHaveBeenCalled()})
 it('keeps channels separate across interleaved calls (no shared state pollutes default)',async()=>{const [a,b,c,d]=await Promise.all([loadPlayCatalog(CHILD),loadPlayCatalog(),loadPlayCatalog(OTHER),loadPlayCatalog(CHILD)]);expect([a.channel,b.channel,c.channel,d.channel]).toEqual(['dev','default','default','dev']);const again=await loadPlayCatalog();expect(again.channel).toBe('default');expect(again.bundle).toEqual({id:'sound',revision:'1'})})
 it('callers without a child (admin/common) stay on default without any dev lookup',async()=>{const c=await loadPlayCatalog();expect(c.channel).toBe('default');expect(rpc).not.toHaveBeenCalled()})
})
