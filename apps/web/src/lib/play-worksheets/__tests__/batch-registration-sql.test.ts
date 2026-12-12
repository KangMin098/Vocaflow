// apps/web/src/lib/play-worksheets/__tests__/batch-registration-sql.test.ts
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { PGlite } from '@electric-sql/pglite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { parsePlayWorksheetEntries,validatePlayWorksheetHtml } from '../model'
const root=resolve(process.cwd(),'../..')
const read=(file:string)=>readFileSync(resolve(root,file),'utf8')
const sql=read('scripts/kids/expansion/worksheet-batch-registration.sql'),rollback=read('scripts/kids/expansion/worksheet-batch-registration-rollback.sql')
const seed=read('scripts/kids/expansion/worksheet-registration.sql')
const original=JSON.parse(read('scripts/kids/expansion/island-one.bundle.json'))
const proposal=JSON.parse(read('scripts/kids/expansion/worksheet-batch-proposal.json'))
let db:PGlite
beforeEach(async()=>{
 db=new PGlite()
 await db.exec(`create table textbook_volume_renders(series text,band smallint,step smallint,volume_title text,school_band text,units smallint,items smallint,auto_passed smallint,auto_total smallint,failed_checks text[],explained_batch smallint,explained_rule smallint,brand_fingerprint text,colophon jsonb,out_path text,status text,status_reason text,primary key(series,band));
 create table play_content_bundles(id text,revision text,status text,manifest jsonb,manifest_sha256 text,review jsonb,created_by uuid,primary key(id,revision));
 create table play_bundle_releases(channel text primary key,bundle_id text,bundle_revision text,foreign key(bundle_id,bundle_revision) references play_content_bundles(id,revision));
 create table protected_learning_records(id integer primary key,body jsonb);
 insert into protected_learning_records values(1,'{"cursor":3,"firstResponse":["wrong"],"revision":"1"}');
 create function immutable_bundle() returns trigger language plpgsql as $$ begin raise exception 'immutable'; end $$;
 create trigger immutable_bundle before update or delete on play_content_bundles for each row execute function immutable_bundle();`)
 await db.query("insert into play_content_bundles values('sound-island-launch','1','published',$1,'40c47676c49b5e4c4b9543b0c489f22e92ca469176fea529d9f4695c3fcbaaae','{}',null)",[original])
 await db.exec("insert into play_bundle_releases values('default','sound-island-launch','1')")
 await db.exec(seed)
})
afterEach(async()=>{await db.close()})
async function state(){return {
 rows:(await db.query<{colophon:unknown;status:string;units:number}>('select colophon,status,units from textbook_volume_renders')).rows,
 bundles:(await db.query<{revision:string;manifest:typeof original;manifest_sha256:string}>('select revision,manifest,manifest_sha256 from play_content_bundles order by revision')).rows,
 release:(await db.query<{bundle_revision:string}>('select bundle_revision from play_bundle_releases')).rows[0].bundle_revision,
 learning:(await db.query('select * from protected_learning_records order by id')).rows,
}}
describe('new exact-scope batch registration and data-preserving recovery',()=>{
 it('keeps 30 independently reviewed entries bound to their actual private bytes',()=>{
  const entries=parsePlayWorksheetEntries(JSON.parse(read('apps/web/content/play-worksheets/island-one-s1-r2.reviewed.json')))
  expect(entries).toHaveLength(30)
  for(const entry of entries){expect(entry.review.producerId).not.toBe(entry.review.reviewerId);expect(entry.review.notes).not.toMatch(/\?{3,}|\uFFFD/);validatePlayWorksheetHtml(entry,read(`apps/web/content/play-worksheets/${entry.unitId}-s1-r2.html`))}
 })
 it('registers 30 reviewed units without publishing worksheets or changing course bodies',async()=>{
  const before=await state();await db.exec(sql);const after=await state()
  expect(after.rows[0]).toMatchObject({status:'rendered',units:30,colophon:proposal.nextColophon})
  expect(after.bundles).toHaveLength(3);expect(after.release).toBe('3');expect(after.learning).toEqual(before.learning)
  const next=after.bundles[2].manifest,prior=before.bundles[1].manifest
  expect(next.courses).toEqual(prior.courses);expect(next.quizzes).toEqual(prior.quizzes);expect(next.units).toEqual(prior.units);expect(next.islands).toEqual(prior.islands)
  expect(next.sourceRefs).toHaveLength(30);expect(new Set(next.sourceRefs.map((ref:{unitId:string})=>ref.unitId)).size).toBe(30)
  expect(after.bundles[2].manifest_sha256).toBe(proposal.nextBundle.sha256)
 })
 it('reruns byte-equivalent registration without duplicating or changing the result',async()=>{
  await db.exec(sql);const first=await state();await db.exec(sql);expect(await state()).toEqual(first)
 })
 it('recovers the previous active sheet while retaining all 30 new reviews and immutable bundles',async()=>{
  await db.exec(sql);const before=await state();await db.exec(rollback);const recovered=await state()
  expect(recovered.rows[0]).toMatchObject({status:'rendered',units:1,colophon:proposal.recoveredColophon})
  expect(recovered.release).toBe('2');expect(recovered.bundles).toEqual(before.bundles);expect(recovered.learning).toEqual(before.learning)
  await db.exec(rollback);expect(await state()).toEqual(recovered)
  await db.exec(sql);expect(await state()).toEqual(before)
 })
 it.each(["status='published'","brand_fingerprint='changed'","failed_checks=ARRAY['layout']","step=2","colophon=colophon||'{\"other\":true}'::jsonb"] )('refuses an independently changed worksheet row: %s',async change=>{
  await db.exec(`update textbook_volume_renders set ${change}`);const before=await state()
  await expect(db.exec(sql)).rejects.toThrow('Worksheet source changed');await db.exec('rollback');expect(await state()).toEqual(before)
 })
 it('does not revert a separately published worksheet',async()=>{
  await db.exec(sql);await db.exec("update textbook_volume_renders set status='published'");const before=await state()
  await expect(db.exec(rollback)).rejects.toThrow('already published');await db.exec('rollback');expect(await state()).toEqual(before)
 })
 it('refuses a changed active release',async()=>{
  await db.exec("update play_bundle_releases set bundle_revision='1'");const before=await state()
  await expect(db.exec(sql)).rejects.toThrow('Active release changed');await db.exec('rollback');expect(await state()).toEqual(before)
 })
 it('rejects a recovered worksheet paired with the newer active release',async()=>{
  await db.exec(sql);await db.exec(rollback);await db.exec("update play_bundle_releases set bundle_revision='3'");const before=await state()
  for(const command of [sql,rollback]){await expect(db.exec(command)).rejects.toThrow('Worksheet source changed');await db.exec('rollback');expect(await state()).toEqual(before)}
 })
 it('rejects new worksheet metadata paired with the older active release',async()=>{
  await db.exec(sql);await db.exec("update play_bundle_releases set bundle_revision='2'");const before=await state()
  await expect(db.exec(sql)).rejects.toThrow('Worksheet source changed');await db.exec('rollback');expect(await state()).toEqual(before)
 })
 it('refuses a preexisting conflicting immutable revision before changing worksheet metadata',async()=>{
  await db.query("insert into play_content_bundles values('sound-island-launch','3','published',$1,'conflict','{}',null)",[original]);const before=await state()
  await expect(db.exec(sql)).rejects.toThrow('Immutable target revision differs');await db.exec('rollback');expect(await state()).toEqual(before)
 })
 it('contains no structural, permission or data deletion statements',()=>{
  expect(sql+'\n'+rollback).not.toMatch(/^\s*(DELETE\s+FROM|DROP\s|TRUNCATE\s|CREATE\s|ALTER\s|GRANT\s|REVOKE\s)/im)
  expect(sql).toContain('LOCK TABLE');expect(sql).toContain('BEGIN;');expect(sql.trim()).toMatch(/COMMIT;$/)
 })
})
