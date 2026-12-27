// apps/web/src/app/kids/_data/__tests__/bundle-server.test.ts
import {beforeEach,afterEach,describe,it,expect,vi,type Mock} from 'vitest'
import type {SupabaseClient} from '@supabase/supabase-js'
const mocks=vi.hoisted(()=>({guardian:vi.fn(),admin:vi.fn(),from:vi.fn(),owned:vi.fn()}))
vi.mock('server-only',()=>({}))
vi.mock('../profiles',()=>({guardianClient:mocks.guardian,ownedChild:(...args:unknown[])=>mocks.owned(...args)}))
vi.mock('@/lib/supabase/admin',()=>({createAdminClient:mocks.admin}))
import {clearPlayBundleCache,devBundleChannelOpen,loadPlayCatalog} from '../bundle-server'
import {catalogCourse,catalogQuiz,type PlayBundle} from '../bundles'
import {loadFactoryBase} from '@/lib/play-factory/admin-catalog'
import {KIDS_COURSES,KIDS_UNITS} from '../catalog'
import {KIDS_UNIT_QUIZZES} from '../quiz-catalog'
const manifest={schemaVersion:1,id:'sound',revision:'1',islands:[{id:'sound',title:'소리',vLevel:0,levels:[{id:'sound-1',title:'처음',order:1,vLevel:0,unitIds:KIDS_UNITS.map(unit=>unit.id)}]}],units:KIDS_UNITS,courses:KIDS_COURSES,quizzes:KIDS_UNIT_QUIZZES}

type Release={channel:string;bundle_id:string;bundle_revision:string}
type Row={id:string;revision:string;manifest:unknown;created_by?:string|null}
/**
 * 표 흉내: 출시 행은 select() 로 전부, 꾸러미 행은 select().eq('status','published').
 * 출시 이력(play_bundle_release_log)은 log 를 주면 그 행, 안 주면 표가 없는 DB(logError 기본 PGRST205 = 이력 SQL 적용 전).
 */
function tables({releases=[{channel:'default',bundle_id:'sound',bundle_revision:'1'}] as Release[],rows=[{id:'sound',revision:'1',manifest}] as Row[],count,releaseError=null as unknown,bundleError=null as unknown,log,logCount,logError}:{releases?:Release[];rows?:Row[];count?:number|null;releaseError?:unknown;bundleError?:unknown;log?:Release[];logCount?:number|null;logError?:unknown}={}){
 mocks.from.mockImplementation((table:string)=>{
  if(table==='play_bundle_releases') return {select:(columns:string)=>{expect(columns).toBe('channel,bundle_id,bundle_revision');return releaseError?{data:null,error:releaseError}:{data:releases,error:null}}}
  if(table==='play_bundle_release_log') return {select:(columns:string,options:unknown)=>{expect(columns).toBe('channel,bundle_id,bundle_revision');expect(options).toEqual({count:'exact'});const error=logError??(log?null:{code:'PGRST205'});return error?{data:null,error,count:null}:{data:log,error:null,count:logCount===undefined?log!.length:logCount}}}
  expect(table).toBe('play_content_bundles')
  return {select:()=>({eq:(column:string,value:string)=>{expect([column,value]).toEqual(['status','published']);const res=bundleError?{data:null,error:bundleError,count:null}:{data:rows,count:count===undefined?rows.length:count,error:null};return {...res,in:(column:string,ids:string[])=>{expect(column).toBe('id');return bundleError?res:{...res,data:rows.filter(row=>ids.includes(row.id))}}}}})}
 })
}

describe('published bundle source isolation',()=>{
 beforeEach(()=>{clearPlayBundleCache();vi.clearAllMocks();vi.stubEnv('PLAY_BUNDLES_ENABLED','1');mocks.guardian.mockResolvedValue({});mocks.admin.mockReturnValue({from:mocks.from});tables()})
 afterEach(()=>{vi.unstubAllEnvs()})
 it('only uses legacy authored content while rollout is disabled',async()=>{vi.stubEnv('PLAY_BUNDLES_ENABLED','');expect((await loadPlayCatalog()).courses).toBe(KIDS_COURSES);expect(mocks.admin).not.toHaveBeenCalled()})
 it('requires real cookie authentication before the service reader',async()=>{mocks.guardian.mockRejectedValue(new Error('unauthorized'));await expect(loadPlayCatalog()).rejects.toThrow('unauthorized');expect(mocks.admin).not.toHaveBeenCalled()})
 it('reads the active published revision and retains historical source data',async()=>{expect(await loadPlayCatalog()).toMatchObject({bundle:{id:'sound',revision:'1'},history:[manifest]})})
 it('preserves validated unit-bound sourceRefs in the active catalog and immutable history',async()=>{const linked={...manifest,sourceRefs:[{kind:'worksheet',id:'everyen-play:0',unitId:KIDS_UNITS[0].id}]};tables({rows:[{id:'sound',revision:'1',manifest:linked}]});const result=await loadPlayCatalog();expect(result.sourceRefs).toEqual(linked.sourceRefs);expect(result.history?.[0].sourceRefs).toEqual(linked.sourceRefs)})
 it('does not silently substitute local courses after a DB error',async()=>{tables({releaseError:{code:'42P01'}});await expect(loadPlayCatalog()).rejects.toThrow('확인');tables({bundleError:{code:'42P01'}});await expect(loadPlayCatalog()).rejects.toThrow('확인')})
 it('fails closed when there is no default release row',async()=>{tables({releases:[{channel:'dev',bundle_id:'sound',bundle_revision:'1'}]});await expect(loadPlayCatalog()).rejects.toThrow('확인')})
 it('fails closed when exact result count is absent',async()=>{tables({count:null});await expect(loadPlayCatalog()).rejects.toThrow('확인')})
})

/** 섬 2 dev 전용 꾸러미: 섬 1 바이트 그대로 + i2- 유닛 하나(코스 5 · 퀴즈 1). */
function islandTwo(): PlayBundle {
 const source=KIDS_UNITS[0], unitId='i2-l06-u1'
 const courseIds=source.courseIds.map((_,day)=>`i2-l06-u1-day-${day+1}`)
 const courses=source.courseIds.map((id,day)=>({...structuredClone(KIDS_COURSES.find(course=>course.id===id)!),id:courseIds[day],unitId,revision:'1'}))
 const sourceQuiz=KIDS_UNIT_QUIZZES.find(quiz=>quiz.id===source.quizId)!
 const quiz={...structuredClone(sourceQuiz),id:'i2-l06-u1-quiz',unitId,revision:'1'}
 const unit={...structuredClone(source),id:unitId,courseIds,quizId:quiz.id}
 return {schemaVersion:1,id:'letter',revision:'1',islands:[...manifest.islands,{id:'letter',title:'글자',vLevel:0,levels:[{id:'letter-1',title:'s',order:2,vLevel:0,unitIds:[unitId]}]}],units:[...KIDS_UNITS,unit],courses:[...KIDS_COURSES,...courses],quizzes:[...KIDS_UNIT_QUIZZES,quiz]} as unknown as PlayBundle
}

describe('per-child bundle channel (dev channel)',()=>{
 const CHILD='eae65f0b-c39d-4b0b-81b7-27dbfbcf2381', OTHER='11111111-1111-4111-8111-111111111111'
 const devManifest=islandTwo()
 const I2_COURSE='i2-l06-u1-day-1', I2_UNIT='i2-l06-u1'
 const owned=mocks.owned
 const DEFAULT_ROW={channel:'default',bundle_id:'sound',bundle_revision:'1'}, DEV_ROW={channel:'dev',bundle_id:'letter',bundle_revision:'1'}
 let rpc:Mock
 /** DB 함수 play_active_manifest 흉내: 명단(listed)에 있고 dev 발행 행(devRelease)이 있으면 dev 꾸러미, 아니면 default. */
 function db({listed=[CHILD],devRelease=true,rows,log}:{listed?:string[];devRelease?:boolean;rows?:Row[];log?:Release[]}={}){
  rpc=vi.fn(async(name:string,args:{p_child:string})=>{expect(name).toBe('play_active_bundle_key');const m=listed.includes(args.p_child)&&devRelease?devManifest:manifest;return {data:{id:m.id,revision:m.revision},error:null}})
  mocks.admin.mockReturnValue({from:mocks.from,rpc})
  tables({releases:devRelease?[DEFAULT_ROW,DEV_ROW]:[DEFAULT_ROW],rows:rows??[{id:'sound',revision:'1',manifest,created_by:null},{id:'letter',revision:'1',manifest:devManifest,created_by:null}],log})
 }
 const ids=(history:readonly PlayBundle[]|undefined)=>history?.map(bundle=>`${bundle.id}@${bundle.revision}`)
 beforeEach(()=>{clearPlayBundleCache();vi.clearAllMocks();vi.stubEnv('PLAY_BUNDLES_ENABLED','1');vi.stubEnv('NODE_ENV','development');vi.stubEnv('VERCEL_ENV','');vi.stubEnv('NEXT_PUBLIC_VERCEL_ENV','');vi.stubEnv('PLAY_DEV_BUNDLE_CHANNEL','dev');mocks.guardian.mockResolvedValue({db:{},guardianId:'g'});owned.mockResolvedValue(undefined);db()})
 afterEach(()=>{vi.unstubAllEnvs()})
 it('gives a non-listed child the default bundle',async()=>{const c=await loadPlayCatalog(OTHER);expect(c.channel).toBe('default');expect(c.bundle).toEqual({id:'sound',revision:'1'})})
 it('gives a listed child the dev bundle in a dev environment with the env flag set',async()=>{const c=await loadPlayCatalog(CHILD);expect(c.channel).toBe('dev');expect(c.bundle).toEqual({id:'letter',revision:'1'});expect(rpc).toHaveBeenCalledWith('play_active_bundle_key',{p_child:CHILD});expect(owned).toHaveBeenCalledWith({},'g',CHILD)})
 it('never asks for dev without the env flag',async()=>{vi.stubEnv('PLAY_DEV_BUNDLE_CHANNEL','');const c=await loadPlayCatalog(CHILD);expect(c.channel).toBe('default');expect(rpc).not.toHaveBeenCalled()})
 it.each([['NODE_ENV','production'],['VERCEL_ENV','production'],['NEXT_PUBLIC_VERCEL_ENV','production']])('is always default in production (%s) even for a listed child — and the dev-only bundle stays out of history',async(key,value)=>{vi.stubEnv(key,value);const c=await loadPlayCatalog(CHILD);expect(c.channel).toBe('default');expect(rpc).not.toHaveBeenCalled();expect(devBundleChannelOpen(CHILD,{[key]:value,PLAY_DEV_BUNDLE_CHANNEL:'dev'})).toBe(false);expect(ids(c.history)).toEqual(['sound@1']);expect(catalogCourse(c,I2_COURSE,'1')).toBeUndefined();expect(catalogQuiz(c,I2_UNIT,'1')).toBeUndefined()})
 it('falls back to default when there is no dev release row',async()=>{db({devRelease:false});const c=await loadPlayCatalog(CHILD);expect(c.channel).toBe('default');expect(c.bundle).toEqual({id:'sound',revision:'1'})})
 it.each(['PGRST202','42883','42P01'])('falls back to default with a log when the DB function/table is missing (%s)',async(code)=>{const warn=vi.spyOn(console,'warn').mockImplementation(()=>{});mocks.admin.mockReturnValue({from:mocks.from,rpc:vi.fn(async()=>({data:null,error:{code}}))});const c=await loadPlayCatalog(CHILD);expect(c.channel).toBe('default');expect(warn).toHaveBeenCalledWith(expect.stringContaining('play_active_manifest'));warn.mockRestore()})
 it('fails closed on any other dev lookup error instead of guessing a channel',async()=>{mocks.admin.mockReturnValue({from:mocks.from,rpc:vi.fn(async()=>({data:null,error:{code:'57014'}}))});await expect(loadPlayCatalog(CHILD)).rejects.toThrow('확인')})
 it('fails closed when the dev manifest is not a published history row',async()=>{mocks.admin.mockReturnValue({from:mocks.from,rpc:vi.fn(async()=>({data:{...manifest,id:'ghost'},error:null}))});await expect(loadPlayCatalog(CHILD)).rejects.toThrow('확인')})
 it('refuses a dev lookup for a child the guardian does not own',async()=>{owned.mockRejectedValue(new Error('아이 프로필을 확인하지 못했습니다.'));await expect(loadPlayCatalog(CHILD)).rejects.toThrow('아이 프로필');expect(rpc).not.toHaveBeenCalled()})
 it('keeps channels separate across interleaved calls (no shared state pollutes default)',async()=>{const [a,b,c,d]=await Promise.all([loadPlayCatalog(CHILD),loadPlayCatalog(),loadPlayCatalog(OTHER),loadPlayCatalog(CHILD)]);expect([a.channel,b.channel,c.channel,d.channel]).toEqual(['dev','default','default','dev']);expect([ids(a.history),ids(b.history),ids(c.history),ids(d.history)]).toEqual([['sound@1','letter@1'],['sound@1'],['sound@1'],['sound@1','letter@1']]);const again=await loadPlayCatalog();expect(again.channel).toBe('default');expect(again.bundle).toEqual({id:'sound',revision:'1'})})
 it('callers without a child (admin/common) stay on default without any dev lookup',async()=>{const c=await loadPlayCatalog();expect(c.channel).toBe('default');expect(rpc).not.toHaveBeenCalled();expect(ids(c.history)).toEqual(['sound@1'])})

 describe('history leak (dev-only bundle by id+revision)',()=>{
  it('a default child cannot resolve an i2 course or quiz from the dev-only bundle by id+revision',async()=>{
   for(const child of [OTHER,undefined]){
    const c=await loadPlayCatalog(child)
    expect(c.channel).toBe('default')
    expect(ids(c.history)).toEqual(['sound@1'])
    expect(catalogCourse(c,I2_COURSE,'1')).toBeUndefined()
    expect(catalogQuiz(c,I2_UNIT,'1')).toBeUndefined()
    // 섬 1 은 바이트가 같아 default 꾸러미로 그대로 찾힌다.
    expect(catalogCourse(c,KIDS_COURSES[0].id,KIDS_COURSES[0].revision)).toEqual(KIDS_COURSES[0])
   }
  })
  it('a dev child can resolve the same i2 course and quiz',async()=>{
   const c=await loadPlayCatalog(CHILD)
   expect(c.channel).toBe('dev')
   expect(ids(c.history)).toEqual(['sound@1','letter@1'])
   expect(catalogCourse(c,I2_COURSE,'1')?.id).toBe(I2_COURSE)
   expect(catalogQuiz(c,I2_UNIT,'1')?.unitId).toBe(I2_UNIT)
  })
  it('a listed child falls back to default history when the dev release row is gone',async()=>{
   db({devRelease:false,rows:[{id:'sound',revision:'1',manifest},{id:'letter',revision:'1',manifest:devManifest}]})
   const c=await loadPlayCatalog(CHILD)
   expect(c.channel).toBe('default')
   // dev 출시 행이 없으면 「dev 가 가리키는」 증거도 없다 — 남은 꾸러미 행은 history 에 남는다(아래 남는 가장자리).
   expect(ids(c.history)).toEqual(['sound@1','letter@1'])
  })
  it('bundles that were previously default stay in default history',async()=>{
   const old={...manifest,id:'sound',revision:'0'}
   // 예전 default(sound@0, 지금은 어느 출시 행도 안 가리킴) + 공장 발행(created_by = 한때 default)인데 지금 dev 가 가리키는 꾸러미.
   db({rows:[{id:'sound',revision:'0',manifest:old,created_by:null},{id:'sound',revision:'1',manifest,created_by:null},{id:'letter',revision:'1',manifest:devManifest,created_by:'9b2d1f0e-0000-4000-8000-000000000001'}]})
   const c=await loadPlayCatalog(OTHER)
   expect(c.channel).toBe('default')
   expect(ids(c.history)).toEqual(['sound@0','sound@1','letter@1'])
   expect(catalogCourse(c,I2_COURSE,'1')?.id).toBe(I2_COURSE)
  })
  it('the current default bundle is never hidden even when dev points at it too',async()=>{
   tables({releases:[DEFAULT_ROW,{channel:'dev',bundle_id:'sound',bundle_revision:'1'}],rows:[{id:'sound',revision:'1',manifest}]})
   const c=await loadPlayCatalog(OTHER)
   expect(ids(c.history)).toEqual(['sound@1'])
  })
 })

 describe('release history log (play_bundle_release_log)',()=>{
  const OLD_ROWS=():Row[]=>[{id:'sound',revision:'0',manifest:{...manifest,id:'sound',revision:'0'},created_by:null},{id:'sound',revision:'1',manifest,created_by:null},{id:'letter',revision:'1',manifest:devManifest,created_by:null}]
  // 백필(지금 default + 예전 default) 뒤 dev 출시 INSERT 가 트리거로 남긴 이력.
  const LOG:Release[]=[DEFAULT_ROW,{channel:'default',bundle_id:'sound',bundle_revision:'0'},DEV_ROW]
  it('after a dev rollback (dev release row deleted) the dev bundle stays out of default history',async()=>{
   db({devRelease:false,rows:OLD_ROWS(),log:LOG})
   for(const child of [CHILD,OTHER,undefined]){
    const c=await loadPlayCatalog(child)
    expect(c.channel).toBe('default')
    expect(ids(c.history)).toEqual(['sound@0','sound@1'])
    expect(catalogCourse(c,I2_COURSE,'1')).toBeUndefined()
    expect(catalogQuiz(c,I2_UNIT,'1')).toBeUndefined()
   }
  })
  it('old default bundles a default child may be pinned to stay in history (log and no log)',async()=>{
   const pinned=KIDS_COURSES[0]
   for(const log of [LOG,undefined]){
    db({rows:OLD_ROWS(),log})
    const c=await loadPlayCatalog(OTHER)
    expect(c.channel).toBe('default')
    expect(ids(c.history)).toEqual(['sound@0','sound@1'])
    expect(catalogCourse(c,pinned.id,pinned.revision)).toEqual(pinned)
   }
  })
  it('a bundle that was ever default stays even when it was later released to dev',async()=>{
   db({devRelease:false,rows:OLD_ROWS(),log:[...LOG,{channel:'default',bundle_id:'letter',bundle_revision:'1'},DEFAULT_ROW]})
   const c=await loadPlayCatalog(OTHER)
   expect(ids(c.history)).toEqual(['sound@0','sound@1','letter@1'])
  })
  it('a dev bundle pointed by the current dev row is hidden even before its log row is read back',async()=>{
   db({rows:OLD_ROWS(),log:[DEFAULT_ROW]})
   const c=await loadPlayCatalog(OTHER)
   expect(ids(c.history)).toEqual(['sound@0','sound@1'])
  })
  it('the dev child still sees the dev bundle and its whole history',async()=>{
   db({rows:OLD_ROWS(),log:LOG})
   const c=await loadPlayCatalog(CHILD)
   expect(c.channel).toBe('dev')
   expect(ids(c.history)).toEqual(['sound@0','sound@1','letter@1'])
  })
  it.each(['PGRST205','42P01'])('falls back to the current-release + created_by rule with a log when the table is missing (%s)',async(code)=>{
   const warn=vi.spyOn(console,'warn').mockImplementation(()=>{})
   db({rows:OLD_ROWS()})
   tables({releases:[DEFAULT_ROW,DEV_ROW],rows:OLD_ROWS(),logError:{code}})
   const hidden=await loadPlayCatalog(OTHER)
   expect(ids(hidden.history)).toEqual(['sound@0','sound@1'])
   expect(warn).toHaveBeenCalledWith(expect.stringContaining('play_bundle_release_log'))
   // 옛 규칙의 남은 구멍: 표가 없으면 dev 행을 지운 뒤에는 다시 보인다.
   tables({releases:[DEFAULT_ROW],rows:OLD_ROWS(),logError:{code}})
   expect(ids((await loadPlayCatalog(OTHER)).history)).toEqual(['sound@0','sound@1','letter@1'])
   warn.mockRestore()
  })
  it('fails closed on any other log error or a truncated log',async()=>{
   tables({releases:[DEFAULT_ROW],rows:OLD_ROWS(),logError:{code:'57014'}})
   await expect(loadPlayCatalog(OTHER)).rejects.toThrow('확인')
   tables({releases:[DEFAULT_ROW],rows:OLD_ROWS(),log:LOG,logCount:LOG.length+1})
   await expect(loadPlayCatalog(OTHER)).rejects.toThrow('확인')
  })
 })

 it('the admin factory base is unaffected: it still reads only the default release',async()=>{
  const seen:Array<[string,string,string]>=[]
  const query=(table:string)=>{const q={select:()=>q,eq:(column:string,value:string)=>{seen.push([table,column,value]);return q},maybeSingle:async()=>({data:{bundle_id:'sound',bundle_revision:'1'},error:null}),single:async()=>({data:{id:'sound',revision:'1',manifest},error:null})};return q}
  const base=await loadFactoryBase({from:query} as unknown as SupabaseClient)
  expect(base?.id).toBe('sound')
  expect(seen).toContainEqual(['play_bundle_releases','channel','default'])
  expect(seen.some(([,column,value])=>column==='channel'&&value==='dev')).toBe(false)
 })
})
