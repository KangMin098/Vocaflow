// apps/web/src/lib/csat/map/management/__tests__/server-flow.pglite.test.ts
import { PGlite } from '@electric-sql/pglite'
import type { SupabaseClient } from '@supabase/supabase-js'
import fs from 'node:fs'
import path from 'node:path'
import { beforeAll,afterAll,describe,it,expect } from 'vitest'
import { readManagement,runMapCommand,readLearnerCatalog } from '../server'
import { readManagedPlans,saveManagedPlan } from '../managed-plan-server'
import type { MapDraft } from '../model'

const ADMIN='10000000-0000-4000-8000-000000000001',A='10000000-0000-4000-8000-000000000002',B='10000000-0000-4000-8000-000000000003'
let db:PGlite;let client:SupabaseClient
const read=(file:string)=>fs.readFileSync(path.resolve(process.cwd(),'../../supabase/migrations',file),'utf8')
/** Only transport is adapted. Real catalog validation, server commands, plan builders and SQL run. */
function transport(database:PGlite):SupabaseClient {
  return {
    from(table:string) {
      const filters:{key:string;op:string;value:unknown}[]=[];let columns='*',limit:number|undefined,sort='',head=false
      async function run(single=false) {
        try {
          const joined=columns.includes('learner_workspace!inner(template_id)')
          const cols=joined?columns.replace(', learner_workspace!inner(template_id)','').replace(',learner_workspace!inner(template_id)',''):columns
          const select=joined?cols.split(',').map(c=>`t.${c.trim()}`).join(',')+",jsonb_build_object('template_id',w.template_id) as learner_workspace":cols
          const where=filters.map((f,i)=>`${joined?'t.':''}${f.key} ${f.op} $${i+1}`).join(' and ')
          const sql=`select ${head?'count(*)::int as count':select} from public.${table}${joined?' t join public.learner_workspace w on w.id=t.workspace_id':''}${where?' where '+where:''}${!head&&sort?' order by '+sort:''}${!head&&limit!==undefined?' limit '+limit:''}`
          const result=await database.query<Record<string,unknown>>(sql,filters.map(f=>f.value))
          const rows=JSON.parse(JSON.stringify(result.rows))
          return {data:head?null:single?rows[0]??null:rows,error:null,count:head?rows[0].count:undefined}
        }catch(e){return {data:null,error:e,count:null}}
      }
      const q={select(c:string,opts?:{head?:boolean}){columns=c;head=opts?.head??false;return q},eq(key:string,value:unknown){filters.push({key,op:'=',value});return q},neq(key:string,value:unknown){filters.push({key,op:'<>',value});return q},lt(key:string,value:unknown){filters.push({key,op:'<',value});return q},order(key:string,opts?:{ascending?:boolean}){sort=`${key} ${opts?.ascending===false?'desc':'asc'}`;return q},limit(n:number){limit=n;return q},single(){return run(true)},maybeSingle(){return run(true)},then(resolve:(v:unknown)=>unknown,reject:(e:unknown)=>unknown){return run().then(resolve,reject)}}
      return q
    },
    async rpc(name:string,p:Record<string,unknown>) {
      try {
        if(name==='csat_map_command'){const r=await database.query<{result:unknown}>('select public.csat_map_command($1::uuid,$2::text,$3::jsonb) result',[p.p_actor,p.p_action,JSON.stringify(p.p_input)]);return {data:r.rows[0].result,error:null}}
        if(name==='learner_workspace_plan_commit'){
          const keys=['p_user','p_template','p_template_tasks','p_canon','p_plan','p_reason','p_note','p_as_of','p_goal_version','p_expected_version','p_client_key','p_restore_of']
          const casts=['uuid','text','text[]','text','jsonb','text','text','timestamptz','bigint','integer','uuid','integer']
          const r=await database.query(`select * from public.learner_workspace_plan_commit(${casts.map((c,i)=>`$${i+1}::${c}`).join(',')})`,keys.map(k=>k==='p_plan'?JSON.stringify(p[k]):p[k]))
          return {data:r.rows,error:null}
        }
        throw Error('Unexpected RPC')
      }catch(error){return {data:null,error}}
    },
  } as unknown as SupabaseClient
}
beforeAll(async()=>{
  db=new PGlite();client=transport(db)
  await db.exec(`create schema auth;create role anon;create role authenticated;create role service_role;
    create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;
    create table public.user_profiles(user_id uuid primary key,role text,status text);
    create table public.csat_map_goal(user_id uuid primary key references auth.users(id),target_score smallint not null,updated_at timestamptz not null default now());
    insert into auth.users values('${ADMIN}'),('${A}'),('${B}');insert into public.user_profiles values('${ADMIN}','admin','active'),('${A}','user','active'),('${B}','user','active');`)
  for(const name of ['20261010180218_map_v4_plan.sql','20261023043453_csat_goal_budget.sql','20261023061401_csat_goal_budget_conflict.sql','20261031111609_csat_map_management.sql'])await db.exec(read(name))
},40000)
afterAll(async()=>{await db?.close()})
describe.sequential('actual service composition and pinned plans (isolated DB)',()=>{
  let releaseId:string;const key='20000000-0000-4000-8000-000000000001'
  it('validates, saves, reviews and atomically publishes a real catalog through server functions',async()=>{
    let s=await readManagement(client);expect(s.installed).toBe(true)
    let d=await runMapCommand(client,ADMIN,'create',{control_revision:s.control.revision,title:'Test release'}) as MapDraft
    d.document.tasks[0].name='뜻을 떠올리기'
    d=await runMapCommand(client,ADMIN,'save',{id:d.id,revision:d.revision,title:d.title,note:'Display improvement, meaning unchanged',document:d.document}) as MapDraft
    d=await runMapCommand(client,ADMIN,'review',{id:d.id,revision:d.revision}) as MapDraft
    d=await runMapCommand(client,ADMIN,'apply',{id:d.id,revision:d.revision}) as MapDraft
    releaseId=d.release_id!;s=await readManagement(client);expect(s.active?.id).toBe(releaseId)
    const learner=await readLearnerCatalog(client);expect(learner.status).toBe('active');expect(learner.catalog?.tasks[0].name).toBe('뜻을 떠올리기')
    expect(JSON.stringify(learner)).not.toContain('created_by');expect(JSON.stringify(learner)).not.toContain('reviewed_by')
  })
  it('saves a personal plan bound to the published release without changing legacy definitions',async()=>{
    const req={releaseId,workspaceId:'ws.vocab-context',expectedVersion:0,clientKey:key}
    const saved=await saveManagedPlan(client,A,req,'2020-01-01T00:00:00Z');expect(saved.version).toBe(1)
    const plans=await readManagedPlans(client,A);expect(plans.plans).toHaveLength(1);expect(plans.plans[0].releaseId).toBe(releaseId);expect(plans.plans[0].materials.length).toBeGreaterThan(0)
    expect((await readManagedPlans(client,B)).plans).toEqual([])
    const raw=(await db.query<{canon_version:string;template_id:string}>(`select p.canon_version,w.template_id from public.learner_workspace_plan p join public.learner_workspace w on w.id=p.workspace_id`)).rows[0]
    expect(raw.canon_version).toBe(`map-${releaseId}`);expect(raw.template_id).toMatch(/^ws\.managed-/)
  })
  it('preserves old plans across rollback and replays an already successful request before latest-version checks',async()=>{
    const before=await readManagement(client)
    await runMapCommand(client,ADMIN,'restore',{release_id:null,control_revision:before.control.revision,note:'rollback test'})
    expect((await readLearnerCatalog(client)).status).toBe('builtin')
    const plans=await readManagedPlans(client,A);expect(plans.plans[0].releaseId).toBe(releaseId)
    expect(await saveManagedPlan(client,A,{releaseId,workspaceId:'ws.vocab-context',expectedVersion:0,clientKey:key},'2020-01-01T00:00:00Z')).toEqual({version:1,reused:true})
    await expect(saveManagedPlan(client,A,{releaseId,workspaceId:'ws.central-meaning',expectedVersion:0,clientKey:key},'2020-01-01T00:00:00Z')).rejects.toThrow('같은 요청 키')
    await expect(saveManagedPlan(client,A,{releaseId,workspaceId:'ws.vocab-context',expectedVersion:1,clientKey:'20000000-0000-4000-8000-000000000002'},'2020-01-01T00:00:00Z')).rejects.toThrow('학습 기준이 바뀌었어요')
    expect((await db.query('select id from public.learner_workspace_plan')).rows).toHaveLength(1)
  })
})
