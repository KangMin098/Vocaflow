// apps/web/src/lib/csat/map/management/__tests__/management.pglite.test.ts
import { PGlite } from '@electric-sql/pglite'
import fs from 'node:fs'
import path from 'node:path'
import { beforeAll,afterAll,describe,it,expect } from 'vitest'
let db:PGlite
const admin = '11111111-1111-4111-8111-111111111111'; const curator = '22222222-2222-4222-8222-222222222222'
async function command(action:string,input:unknown,actor=admin) { return (await db.query<{result:Record<string,unknown>}>('select public.csat_map_command($1,$2,$3::jsonb) as result',[actor,action,JSON.stringify(input)])).rows[0].result }
const failure = (p:Promise<unknown>) => p.then(() => '',(e:Error) => e.message)
beforeAll(async () => {
  db = new PGlite()
  await db.exec(`create role anon; create role authenticated; create role service_role; create table public.user_profiles(user_id uuid primary key,role text,status text);
    insert into public.user_profiles values('${admin}','admin','active'),('${curator}','curator','active');`)
  await db.exec(fs.readFileSync(path.resolve(process.cwd(),'../../supabase/migrations/_pending_csat_map_management.sql'),'utf8'))
})
afterAll(async () => { await db?.close() })
describe.sequential('learning map transaction and immutable releases (isolated DB)',() => {
  let draft:Record<string,unknown>; let release:string
  const document = {schema:'vf.learning-map/1',domains:[],tasks:[]}
  it('blocks curator mutation and direct authenticated access',async () => {
    expect(await failure(command('create',{title:'x',document,control_revision:1},curator))).toContain('map:forbidden')
    const rows = (await db.query<{allowed:boolean}>(`select has_table_privilege('authenticated','public.csat_map_releases','select') as allowed`)).rows
    expect(rows[0].allowed).toBe(false)
    expect((await db.query<{allowed:boolean}>(`select has_function_privilege('authenticated','public.csat_map_command(uuid,text,jsonb)','execute') as allowed`)).rows[0].allowed).toBe(false)
  })
  it('creates draft without changing the current service',async () => {
    draft = await command('create',{title:'Initial',document,control_revision:1})
    expect(draft.state).toBe('draft')
    expect((await db.query<{active_release:string|null}>('select active_release from public.csat_map_control')).rows[0].active_release).toBeNull()
  })
  it('rejects stale writes and applying an unreviewed draft',async () => {
    expect(await failure(command('save',{id:draft.id,revision:0,title:'bad',note:'bad',document}))).toContain('map:conflict')
    expect(await failure(command('apply',{id:draft.id,revision:1}))).toContain('map:review_or_base_changed')
  })
  it('invalidates review after any save and preserves atomic version checking',async () => {
    draft = await command('save',{id:draft.id,revision:draft.revision,title:'Initial',note:'Reason and evidence',document})
    draft = await command('review',{id:draft.id,revision:draft.revision}); expect(draft.state).toBe('reviewed')
    draft = await command('save',{id:draft.id,revision:draft.revision,title:'Edited',note:'New reason',document})
    expect(draft.state).toBe('draft'); expect(draft.reviewed_by).toBeNull()
    draft = await command('review',{id:draft.id,revision:draft.revision})
    draft = await command('apply',{id:draft.id,revision:draft.revision}); release = draft.release_id as string
    expect(draft.state).toBe('applied'); expect(release).toBeTruthy()
  })
  it('cannot mutate an applied draft or silently create from a mismatching base',async () => {
    expect(await failure(command('save',{id:draft.id,revision:draft.revision,title:'overwrite',note:'x',document}))).toContain('map:conflict')
    expect(await failure(command('create',{title:'bad base',document:{changed:true},control_revision:2}))).toContain('map:base_mismatch')
    expect((await db.query<{allowed:boolean}>(`select has_table_privilege('service_role','public.csat_map_releases','update') as allowed`)).rows[0].allowed).toBe(false)
  })
  it('restores baseline without deleting the new release or audit trail',async () => {
    await command('restore',{release_id:null,control_revision:2,note:'Return to stable baseline'})
    expect((await db.query<{active_release:string|null}>('select active_release from public.csat_map_control')).rows[0].active_release).toBeNull()
    expect((await db.query('select id from public.csat_map_releases where id=$1',[release])).rows).toHaveLength(1)
    expect((await db.query('select id from public.csat_map_events where action=$1',['restore'])).rows).toHaveLength(1)
    expect(await failure(command('restore',{release_id:release,control_revision:2,note:'stale'}))).toContain('map:conflict_or_note')
  })
})
