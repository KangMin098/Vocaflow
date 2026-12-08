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
  it('rechecks source withdrawal on a subsequent assembly',async()=>{expect((await resolvePlayPlatformSources([ref],db(book)))[0].ready).toBe(true);expect((await resolvePlayPlatformSources([ref],db({...book,status:'archived'})))[0].ready).toBe(false)})
})
