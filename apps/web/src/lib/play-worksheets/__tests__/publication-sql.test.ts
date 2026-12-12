// apps/web/src/lib/play-worksheets/__tests__/publication-sql.test.ts
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { PGlite } from '@electric-sql/pglite'
import { afterEach,beforeEach,describe,expect,it } from 'vitest'
const sql=readFileSync(resolve(process.cwd(),'../../supabase/migrations/20261208190000_play_worksheet_publication.sql'),'utf8')
let db:PGlite
const colophon={playWorksheet:{units:Array.from({length:30},(_,i)=>({unitId:`unit-${i}`,notes:'Source review '.repeat(300)}))},history:[{retained:true}]}
beforeEach(async()=>{
 db=new PGlite()
 await db.exec(`create role anon; create role authenticated; create role service_role;
 create table textbook_volume_renders(series text,band smallint,items integer,auto_passed integer,auto_total integer,failed_checks text[],brand_fingerprint text,colophon jsonb,status text,status_reason text,published_at timestamptz,primary key(series,band));
 create table csat_pipeline_approvals(stage text,subject_kind text,subject_id text,decision text,reason text,decided_by text,evidence jsonb);
 grant select,update on textbook_volume_renders to service_role;
 grant insert on csat_pipeline_approvals to service_role;`)
 await db.query("insert into textbook_volume_renders values('everyen-play',0,0,1,1,'{}','brand',$1,'rendered',null,null)",[colophon])
 await db.exec(sql)
})
afterEach(async()=>{await db.close()})
async function publish(expected:unknown=colophon,decision='approved',reason:string|null=null){return (await db.query<{ok:boolean}>('select set_play_worksheet_publication($1,$2,$3,$4,$5,$6,$7,$8,$9) as ok',[expected,'brand',1,1,decision,'reviewer@internal.invalid',reason,'2026-12-08T10:00:00Z',{blockers:[],unmeasured:[]}])).rows[0].ok}
async function state(){return {volume:(await db.query('select * from textbook_volume_renders')).rows,approvals:(await db.query('select * from csat_pipeline_approvals')).rows}}
describe('atomic Play publication for oversized colophons',()=>{
 it('publishes the full large source without changing history or body',async()=>{expect(Buffer.byteLength(JSON.stringify(colophon))).toBeGreaterThan(80000);expect(await publish()).toBe(true);const result=await state();expect(result.approvals).toHaveLength(1);expect(result.volume[0]).toMatchObject({status:'published',colophon:{...colophon,publish:expect.objectContaining({status:'published'})}})})
 it('writes neither approval nor status on stale source and repeated old requests',async()=>{expect(await publish({...colophon,history:[]})).toBe(false);expect((await state()).approvals).toHaveLength(0);await publish();const before=await state();expect(await publish()).toBe(false);expect(await state()).toEqual(before)})
 it.each(["brand_fingerprint='changed'","auto_passed=0","auto_total=0","failed_checks=ARRAY['print']","failed_checks=null"] )('rejects changed admission: %s',async change=>{await db.exec(`update textbook_volume_renders set ${change}`);const before=await state();expect(await publish()).toBe(false);expect(await state()).toEqual(before)})
 it('rolls back the approval if the status write fails',async()=>{await db.exec("alter table textbook_volume_renders add constraint forced_failure check(status='rendered')");await expect(publish()).rejects.toThrow();expect((await state()).approvals).toHaveLength(0)})
 it('withdraws invalid print results while preserving the source',async()=>{await db.exec("update textbook_volume_renders set failed_checks=ARRAY['print']");expect(await publish(colophon,'withdrawn','The inspected print layout is invalid.')).toBe(true);expect((await state()).volume[0]).toMatchObject({status:'withdrawn',colophon:{...colophon,publish:expect.objectContaining({status:'withdrawn'})}})})
 it('rejects short withdrawal reasons and unsupported decisions',async()=>{await expect(publish(colophon,'withdrawn','short')).rejects.toThrow();await expect(publish(colophon,'other')).rejects.toThrow();expect((await state()).approvals).toHaveLength(0)})
 it('denies anonymous/authenticated execution and permits only service execution',async()=>{const signature='public.set_play_worksheet_publication(jsonb,text,integer,integer,text,text,text,timestamptz,jsonb)';for(const role of ['anon','authenticated']){expect((await db.query<{allowed:boolean}>('select has_function_privilege($1,$2,\'EXECUTE\') as allowed',[role,signature])).rows[0].allowed).toBe(false)}await db.exec('set role service_role');expect(await publish()).toBe(true)})
})
