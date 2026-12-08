// apps/web/src/lib/play-factory/__tests__/platform-sources.test.ts
import { describe, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/admin', () => ({createAdminClient:vi.fn()}))
import { resolvePlayPlatformSources, type PlaySourceRef, type PlatformSourceDb } from '../platform-sources'
function db(row:unknown, error:unknown = null) { const eq=vi.fn().mockReturnValue({maybeSingle:async()=>({data:row,error})}); const select=vi.fn().mockReturnValue({eq}); const from=vi.fn().mockReturnValue({select}); return {from} satisfies PlatformSourceDb }
const ref:PlaySourceRef={kind:'book',id:'book-id'}
const book={title:'Original',status:'published',age_band:'kids',book_v_level:0,copyright_safe_in_kr:true}
describe('platform-owned Play sources',()=>{
  it('reads original book without copying its body',async()=>{const client=db(book); const [r]=await resolvePlayPlatformSources([ref],client); expect(client.from).toHaveBeenCalledWith('library_books');expect(r).toMatchObject({ready:true,qualityScope:'book',title:'Original'});expect(r).not.toHaveProperty('content')})
  it.each([{age_band:null},{book_v_level:1},{copyright_safe_in_kr:false},{status:'ready'}])('rejects missing eligibility %j',async change=>{expect((await resolvePlayPlatformSources([ref],db({...book,...change})))[0].ready).toBe(false)})
  it('does not turn DB failure into an empty source',async()=>{await expect(resolvePlayPlatformSources([ref],db(null,{message:'offline'}))).rejects.toThrow('조회에 실패')})
  it('requires source existence',async()=>{expect((await resolvePlayPlatformSources([ref],db(null)))[0].issues).toContain('원천 ID 없음')})
  it('rejects duplicate references',async()=>{await expect(resolvePlayPlatformSources([ref,ref],db(book))).rejects.toThrow('중복')})
  it('requires actual Compose provenance',async()=>{const source={...book,article_v_level:0};expect((await resolvePlayPlatformSources([{kind:'compose',id:'a'}],db(source)))[0].ready).toBe(false);expect((await resolvePlayPlatformSources([{kind:'compose',id:'a'}],db({...source,compose_batch_id:'batch'})))[0]).toMatchObject({ready:true,qualityScope:'article'})})
  it('uses existing public comic issue ID',async()=>{const client=db({...book,v_level:0,pd_basis:'original'});expect((await resolvePlayPlatformSources([{kind:'comic',id:'issue'}],client))[0].ready).toBe(true);expect(client.from).toHaveBeenCalledWith('pd_comic_issues')})
  it('does not infer video child suitability from successful rendering',async()=>{expect((await resolvePlayPlatformSources([{kind:'video',id:'video'}],db({stage:'published',eval_fail:0,eval_unknown:0})))[0].ready).toBe(false)})
  it('uses Play series and original worksheet fingerprint',async()=>{const client=db({series:'everyen-play',step:0,status:'published',failed_checks:0});expect((await resolvePlayPlatformSources([{kind:'worksheet',id:'fingerprint'}],client))[0].ready).toBe(true)})
  it('rechecks source withdrawal on a subsequent assembly',async()=>{expect((await resolvePlayPlatformSources([ref],db(book)))[0].ready).toBe(true);expect((await resolvePlayPlatformSources([ref],db({...book,status:'archived'})))[0].ready).toBe(false)})
})
