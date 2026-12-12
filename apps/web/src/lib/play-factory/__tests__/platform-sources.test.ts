// apps/web/src/lib/play-factory/__tests__/platform-sources.test.ts
import { describe, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/admin', () => ({createAdminClient:vi.fn()}))
import { resolvePlayPlatformSources, type PlaySourceRef, type PlatformSourceDb } from '../platform-sources'
import { brandFingerprint } from '@vocaflow/library-pipeline'
import { parsePlayUnitSpec } from '../model'
function db(row:unknown, error:unknown = null) { const query={eq:vi.fn(),maybeSingle:async()=>({data:row,error})}; query.eq.mockReturnValue(query); const select=vi.fn().mockReturnValue(query); const from=vi.fn().mockReturnValue({select}); return {from,query,select} satisfies PlatformSourceDb & {query:typeof query;select:typeof select} }
const ref:PlaySourceRef={kind:'book',id:'book-id'}
const book={title:'Original',status:'published',age_band:'kids',book_v_level:0,copyright_safe_in_kr:true}
describe('platform-owned Play sources',()=>{
  it('reads original book without copying its body',async()=>{const client=db(book); const [r]=await resolvePlayPlatformSources([ref],client); expect(client.from).toHaveBeenCalledWith('library_books');expect(r).toMatchObject({ready:true,qualityScope:'book',title:'Original'});expect(r).not.toHaveProperty('content')})
  it.each([{age_band:null},{book_v_level:1},{copyright_safe_in_kr:false},{status:'ready'}])('rejects missing eligibility %j',async change=>{expect((await resolvePlayPlatformSources([ref],db({...book,...change})))[0].ready).toBe(false)})
  it('does not turn DB failure into an empty source',async()=>{await expect(resolvePlayPlatformSources([ref],db(null,{message:'offline'}))).rejects.toThrow('조회에 실패')})
  it('requires source existence',async()=>{expect((await resolvePlayPlatformSources([ref],db(null)))[0].issues).toContain('원천 ID 없음')})
  it.each(['5','1'])('accepts StoryWeaver level %s as V0 source',async level=>{const [r]=await resolvePlayPlatformSources([ref],db({...book,book_v_level:2,source:'storyweaver',sw_level:level}));expect(r).toMatchObject({ready:true,vLevel:0})})
  it.each([{source:'storyweaver',sw_level:'2'},{source:'gutenberg',sw_level:'1'}])('keeps V0 rule otherwise %j',async change=>{expect((await resolvePlayPlatformSources([ref],db({...book,book_v_level:2,...change})))[0].ready).toBe(false)})
  it('rejects duplicate references',async()=>{await expect(resolvePlayPlatformSources([ref,ref],db(book))).rejects.toThrow('중복')})
  it('requires actual Compose provenance',async()=>{const source={...book,article_v_level:0};expect((await resolvePlayPlatformSources([{kind:'compose',id:'a'}],db(source)))[0].ready).toBe(false);expect((await resolvePlayPlatformSources([{kind:'compose',id:'a'}],db({...source,compose_batch_id:'batch'})))[0]).toMatchObject({ready:true,qualityScope:'article'})})
  it('uses existing public comic issue ID',async()=>{const client=db({...book,v_level:0,pd_basis:'original'});expect((await resolvePlayPlatformSources([{kind:'comic',id:'issue'}],client))[0].ready).toBe(true);expect(client.from).toHaveBeenCalledWith('pd_comic_issues')})
  it('does not infer video child suitability from successful rendering',async()=>{expect((await resolvePlayPlatformSources([{kind:'video',id:'video'}],db({stage:'published',eval_fail:0,eval_unknown:0})))[0].ready).toBe(false)})
  it('uses the unique existing series/band address, real text[] checks and shared current brand',async()=>{
    const client=db({series:'everyen-play',band:0,step:7,status:'published',failed_checks:[],brand_fingerprint:brandFingerprint()})
    expect((await resolvePlayPlatformSources([{kind:'worksheet',id:'everyen-play:0'}],client))[0]).toMatchObject({ready:true,vLevel:0,ageBand:'kids'})
    expect(client.query.eq.mock.calls).toEqual([['series','everyen-play'],['band',0]])
    expect(client.select).toHaveBeenCalledWith('brand_fingerprint,volume_title,series,band,status,failed_checks')
    expect(client.query.eq.mock.calls.some(([key])=>key==='brand_fingerprint')).toBe(false)
  })
  it.each(['fingerprint', 'everyen-play', 'everyen-play:00', 'everyen-play:-1', 'everyen-play:12', 'everyen-play:0:extra', 'everyen-play:0/../1'])('fails closed on a noncanonical worksheet address %s before DB access',async id=>{const client=db(null);await expect(resolvePlayPlatformSources([{kind:'worksheet',id}],client)).rejects.toThrow();expect(client.from).not.toHaveBeenCalled()})
  it.each([{failed_checks:0},{failed_checks:null},{failed_checks:undefined},{failed_checks:['layout']},{failed_checks:[0]},{brand_fingerprint:'old'},{brand_fingerprint:undefined},{status:'withdrawn'},{band:1},{series:'reading'}])('does not approve unverified worksheet metadata %j',async change=>{
    const row={series:'everyen-play',band:0,status:'published',failed_checks:[],brand_fingerprint:brandFingerprint(),...change}
    expect((await resolvePlayPlatformSources([{kind:'worksheet',id:'everyen-play:0'}],db(row)))[0].ready).toBe(false)
  })
  it('does not infer V0 from school step zero when the actual band is V1',async()=>{
    const row={series:'everyen-play',band:1,step:0,status:'published',failed_checks:[],brand_fingerprint:brandFingerprint()}
    const source=(await resolvePlayPlatformSources([{kind:'worksheet',id:'everyen-play:1'}],db(row)))[0]
    expect(source.vLevel).toBe(1);expect(source.issues).toContain('V0 판정 필요')
  })
  it('preserves missing and failed worksheet reads as blocked/unknown rather than fabricated inventory',async()=>{
    expect((await resolvePlayPlatformSources([{kind:'worksheet',id:'everyen-play:0'}],db(null)))[0].ready).toBe(false)
    await expect(resolvePlayPlatformSources([{kind:'worksheet',id:'everyen-play:0'}],db(null,{code:'42703'}))).rejects.toThrow('조회에 실패')
  })
  it('accepts the existing colon-bearing sourceRef grammar without broadening it',()=>{
    const spec={id:'unit',title:'소리',islandId:'island',levelId:'level',levelOrder:1,vLevel:0,sourceUnitId:'original',words:['sun','moon'],sourceRefs:[{kind:'worksheet',id:'everyen-play:0'}]}
    expect(parsePlayUnitSpec(spec).sourceRefs).toEqual(spec.sourceRefs)
  })
  describe('approved open-licensed video candidates',()=>{
    const id='3f2b6c1e-8a4d-4e2f-9b1a-0c5d7e9f1a2b'
    const sha='a'.repeat(64)
    const candidate={id,title:'NASA moon footage',status:'approved',age_band:'kids',v_level:0,kid_fit:'fit',rights_sha256:sha,approved_sha256:sha,license:'Public Domain',source_id:'nasa'}
    const resolve=async(row:unknown)=>(await resolvePlayPlatformSources([{kind:'open_video',id}],db(row)))[0]
    it('treats a current kids V0 approval as ready and reads only judgement columns',async()=>{
      const client=db(candidate)
      expect((await resolvePlayPlatformSources([{kind:'open_video',id}],client))[0]).toMatchObject({ready:true,issues:[],status:'approved',vLevel:0,ageBand:'kids',title:'NASA moon footage'})
      expect(client.from).toHaveBeenCalledWith('play_video_sources')
      expect(client.select).toHaveBeenCalledWith('id,title,status,age_band,v_level,kid_fit,rights_sha256,approved_sha256,license,source_id')
      expect(client.query.eq.mock.calls).toEqual([['id',id]])
    })
    it('requires re-approval when rights evidence changed after approval',async()=>{
      for (const approved_sha256 of ['b'.repeat(64),null]) {const r=await resolve({...candidate,approved_sha256});expect(r.ready).toBe(false);expect(r.issues).toContain('승인 후 내용 변경 — 재승인 필요')}
    })
    it.each(['candidate','rights_ok','held','rejected'])('asks for approval rather than publication when status is %s',async status=>{
      const r=await resolve({...candidate,status,approved_sha256:null});expect(r.ready).toBe(false);expect(r.issues).toContain('영상 원천 승인 필요');expect(r.issues).not.toContain('원천 발행 필요');expect(r.issues).not.toContain('승인 후 내용 변경 — 재승인 필요')
    })
    it.each([[{kid_fit:'unjudged'},'아이 적합 판정 필요'],[{kid_fit:'unfit'},'아이 적합 판정 필요'],[{age_band:'teen'},'아이 적합성 판정 필요'],[{v_level:1},'V0 판정 필요'],[{v_level:null},'V0 판정 필요']] as const)('keeps child and V0 gates %j',async(change,issue)=>{
      const r=await resolve({...candidate,...change});expect(r.ready).toBe(false);expect(r.issues).toContain(issue)
    })
    it('blocks a missing candidate',async()=>{expect((await resolve(null)).issues).toEqual(expect.arrayContaining(['원천 ID 없음','영상 원천 승인 필요']))})
    it.each(['nasa:moon','3f2b6c1e8a4d4e2f9b1a0c5d7e9f1a2b','3f2b6c1e-8a4d-4e2f-9b1a-0c5d7e9f1a2','../3f2b6c1e-8a4d-4e2f-9b1a-0c5d7e9f1a2b'])('rejects non-uuid id %s before DB access',async bad=>{
      const client=db(candidate);await expect(resolvePlayPlatformSources([{kind:'open_video',id:bad}],client)).rejects.toThrow(/uuid|자료 종류/);expect(client.from).not.toHaveBeenCalled()
    })
    it('is an accepted unit-spec source kind',()=>{
      const spec={id:'unit',title:'달',islandId:'island',levelId:'level',levelOrder:1,vLevel:0,sourceUnitId:'original',words:['sun','moon'],sourceRefs:[{kind:'open_video',id}]}
      expect(parsePlayUnitSpec(spec).sourceRefs).toEqual([{kind:'open_video',id}])
      expect(()=>parsePlayUnitSpec({...spec,sourceRefs:[{kind:'external_video',id}]})).toThrow()
    })
  })
  it('rechecks source withdrawal on a subsequent assembly',async()=>{expect((await resolvePlayPlatformSources([ref],db(book)))[0].ready).toBe(true);expect((await resolvePlayPlatformSources([ref],db({...book,status:'archived'})))[0].ready).toBe(false)})
})
