// apps/web/src/lib/play-factory/__tests__/admin-catalog.test.ts
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: vi.fn() }))
import { loadFactoryBase } from '../admin-catalog'
import { assemblePlayUnit, appendFactoryUnit } from '../model'
import { KIDS_UNITS, KIDS_COURSES } from '@/app/kids/_data/catalog'
import { KIDS_UNIT_QUIZZES } from '@/app/kids/_data/quiz-catalog'
const spec = { id:'added-unit', title:'새 소풍', islandId:'sound-island', levelId:'sound-level-1', levelOrder:1, vLevel:0 as const, sourceUnitId:'sky-things', words:[...KIDS_UNITS[0].wordIds] }
const base = { schemaVersion:1 as const, id:'active-release', revision:'2', units:[...KIDS_UNITS], courses:[...KIDS_COURSES], quizzes:[...KIDS_UNIT_QUIZZES], islands:[{ id:'sound-island',title:'소리 섬',vLevel:0 as const,levels:[{id:'sound-level-1',title:'첫 소리',order:1,vLevel:0 as const,unitIds:KIDS_UNITS.map(u=>u.id)}]}], sourceRefs:[{kind:'word_set' as const,id:'original-set',unitId:KIDS_UNITS[0].id}] }
function client(release: unknown, bundle: unknown) { return { from:(table:string)=> { const query={select:()=>query,eq:()=>query,maybeSingle:async()=>release,single:async()=>bundle}; expect(['play_bundle_releases','play_content_bundles']).toContain(table); return query } } as unknown as SupabaseClient }
afterEach(()=>{vi.unstubAllEnvs()})
describe('factory active publication base',()=>{
  it('reads active DB inventory with learner flag off and preserves prior provenance on append',async()=>{
    vi.stubEnv('PLAY_BUNDLES_ENABLED','0')
    const manifest=await loadFactoryBase(client({data:{bundle_id:base.id,bundle_revision:base.revision},error:null},{data:{id:base.id,revision:base.revision,manifest:base},error:null}))
    expect(manifest?.courses).toHaveLength(KIDS_COURSES.length)
    const addition=assemblePlayUnit(spec,{units:KIDS_UNITS,courses:KIDS_COURSES,quizzes:KIDS_UNIT_QUIZZES})
    const combined=appendFactoryUnit(manifest!,addition)
    expect(combined.courses).toHaveLength(KIDS_COURSES.length+5)
    expect(combined.sourceRefs).toEqual(base.sourceRefs)
  })
  it('permits legacy bootstrap only after successful confirmed release absence',async()=>{
    expect(await loadFactoryBase(client({data:null,error:null},null))).toBeNull()
    await expect(loadFactoryBase(client({data:null,error:{code:'42P01'}},null))).rejects.toThrow('현재 발행')
  })
  it('does not replace a missing active revision with legacy inventory',async()=>{
    await expect(loadFactoryBase(client({data:{bundle_id:'missing',bundle_revision:'1'},error:null},{data:null,error:{code:'PGRST116'}}))).rejects.toThrow('중단')
  })
  it('stays on the default channel even when a dev child channel is configured',async()=>{
    vi.stubEnv('NODE_ENV','development'); vi.stubEnv('PLAY_DEV_BUNDLE_CHANNEL','dev')
    const filters:unknown[][]=[]
    const db={ from:()=>{ const query={select:()=>query,eq:(...args:unknown[])=>{filters.push(args);return query},maybeSingle:async()=>({data:{bundle_id:base.id,bundle_revision:base.revision},error:null}),single:async()=>({data:{id:base.id,revision:base.revision,manifest:base},error:null})}; return query }, rpc:vi.fn() }
    await loadFactoryBase(db as unknown as SupabaseClient)
    expect(filters).toContainEqual(['channel','default'])
    expect(filters.some(([column,value])=>column==='channel'&&value!=='default')).toBe(false)
    expect(db.rpc).not.toHaveBeenCalled()
  })
})
