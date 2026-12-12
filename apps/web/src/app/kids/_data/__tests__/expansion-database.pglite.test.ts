// apps/web/src/app/kids/_data/__tests__/expansion-database.pglite.test.ts
// @vitest-environment node
// Exact proposed migrations run only in isolated WASM PostgreSQL, never connected Supabase.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createHash } from 'node:crypto'
import { PGlite } from '@electric-sql/pglite'
import { afterAll,beforeAll,describe,expect,it,vi } from 'vitest'
vi.mock('server-only',()=>({}))
import { buildIslandOne } from '@/lib/play-content/island-one'

const root=resolve(process.cwd(),'../..'),manifest=buildIslandOne()
const read=(name:string)=>readFileSync(resolve(root,'supabase/migrations',name),'utf8')
const schema=read('20261208090000_play_expansion.sql'),words=read('20261208100000_play_word_reviews.sql'),seed=read('20261208110000_play_island_one_seed.sql')
const guardian='11111111-1111-4111-8111-111111111111',other='99999999-9999-4999-8999-999999999999',legacy='22222222-2222-4222-8222-222222222222'
let db:PGlite,serial=3
async function executeExact(name:string,sql:string) {
 try {await db.exec(sql)} catch(error) {
  const postgres=error as {message?:string;code?:string;where?:string;internalQuery?:string}
  throw new Error(`${name}: ${postgres.code??''} ${postgres.message??'SQL failed'}; ${postgres.where??''}; ${postgres.internalQuery??''}`)
 }
}
async function child() { const id=`${String(serial++).padStart(8,'0')}-0000-4000-8000-000000000000`;await db.query('INSERT INTO public.kids_child_profiles(id,guardian_id) VALUES($1,$2)',[id,guardian]);return id }
const correctAnswers=(unit:number)=>manifest.quizzes[unit].questions.map(question=>({questionId:question.id,choiceWord:question.answer}))
async function writeCourse(id:string,ordinal:number,index:number) {
 const course=manifest.courses[ordinal],activity=course.activities[index-1]
 const response={activityId:activity.id,kind:activity.kind,firstResponse:null,assisted:false,correct:null}
 return db.query('SELECT public.play_curriculum_write($1,$2,$3,$4,$5,$6,NULL,$7::jsonb,NULL)',[guardian,id,'course',ordinal,course.revision,index,JSON.stringify(response)])
}
async function priorCourses(id:string,count:number) {
 for(let ordinal=0;ordinal<count;ordinal++) {
  const course=manifest.courses[ordinal]
  await db.query("INSERT INTO public.kids_curriculum_progress(child_id,guardian_id,ordinal,course_id,revision,activity_index,activity_count,completed_at) VALUES($1,$2,$3,$4,$5,$6,$6,date_trunc('day',clock_timestamp())-($7::integer*interval '1 day'))",[id,guardian,ordinal,course.id,course.revision,course.activities.length,count-ordinal+1])
 }
 for(let unit=0;unit<Math.floor(count/5);unit++) await db.query('INSERT INTO public.kids_curriculum_quiz_receipts(child_id,guardian_id,unit_id,revision,attempt_no,answers,score,assisted) VALUES($1,$2,$3,$4,1,$5::jsonb,5,false)',[id,guardian,manifest.units[unit].id,manifest.quizzes[unit].revision,JSON.stringify(correctAnswers(unit))])
}
beforeAll(async()=>{
 db=new PGlite()
 await db.exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role;CREATE SCHEMA auth;
 CREATE TABLE auth.users(id uuid PRIMARY KEY);
 CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT nullif(current_setting('test.uid',true),'')::uuid$$;
 CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$SELECT current_setting('test.role',true)$$;
 GRANT USAGE ON SCHEMA auth TO anon,authenticated,service_role;
 CREATE TABLE public.user_profiles(user_id uuid PRIMARY KEY,role text,status text);
 CREATE TABLE public.shared_dictionary(word text PRIMARY KEY,kid_safe boolean);
 CREATE TABLE public.dictionary_kid_core(word text PRIMARY KEY,kid_v_level integer);
 CREATE TABLE public.kids_child_profiles(id uuid PRIMARY KEY,guardian_id uuid NOT NULL,UNIQUE(id,guardian_id));
 CREATE TABLE public.kids_course_progress(child_id uuid,guardian_id uuid,course_id text,revision text,activity_index smallint,updated_at timestamptz);
 INSERT INTO auth.users VALUES('${guardian}'),('${other}');
 INSERT INTO public.user_profiles VALUES('${guardian}','admin','active');
 INSERT INTO public.kids_child_profiles VALUES('${legacy}','${guardian}');
 INSERT INTO public.kids_course_progress VALUES('${legacy}','${guardian}','sun-moon-v0-01','1',3,'2026-12-07T00:00:00Z');
 SELECT set_config('test.uid','${guardian}',false);SELECT set_config('test.role','service_role',false);`)
 const payload=JSON.parse(seed.match(/\$payload\$([\s\S]*?)\$payload\$/)![1]) as {words:{word:string}[]}
 for(const word of new Set(payload.words.map(word=>word.word))) {
  await db.query('INSERT INTO public.dictionary_kid_core VALUES($1,0)',[word])
  await db.query('INSERT INTO public.shared_dictionary VALUES($1,$2)',[word,word==='sun'||word==='moon'?true:null])
 }
 await db.exec(read('20261207200000_kids_curriculum.sql'))
 await db.exec(read('20261207210000_kids_rewards_guardian.sql'))
 await executeExact('expansion schema',schema)
 await executeExact('word review',words)
 await executeExact('island seed',seed)
},120000)
afterAll(async()=>{await db?.close()})

describe('exact expansion SQL on isolated PostgreSQL',()=>{
 it('executes all DDL and restores the exact 30/150 seed while preserving the legacy cursor',async()=>{
  const actual=await db.query<{manifest:unknown}>('SELECT manifest FROM public.play_content_bundles')
  expect(actual.rows[0].manifest).toEqual(manifest)
  expect((await db.query('SELECT course_id,revision,activity_index,activity_count FROM public.kids_curriculum_progress WHERE child_id=$1',[legacy])).rows).toEqual([{course_id:'sun-moon-v0-01',revision:'1',activity_index:3,activity_count:5}])
  expect(createHash('sha256').update(schema).digest('hex')).toMatch(/^[a-f0-9]{64}$/)
  await executeExact('idempotent island seed',seed)
  expect((await db.query<{n:number}>('SELECT count(*)::integer n FROM public.play_content_bundles')).rows[0].n).toBe(1)
 },120000)
 it('denies direct answer-key reads and learner writes while retaining owner SELECT policies',async()=>{
  const result=await db.query<{bundle:boolean;release:boolean;write:boolean;execute:boolean}>(`SELECT has_table_privilege('authenticated','play_content_bundles','SELECT') bundle,has_table_privilege('authenticated','play_bundle_releases','SELECT') release,has_table_privilege('authenticated','play_activity_receipts','INSERT') write,has_function_privilege('authenticated','play_curriculum_write(uuid,uuid,text,integer,text,integer,integer,jsonb,integer)','EXECUTE') execute`)
  expect(result.rows[0]).toEqual({bundle:false,release:true,write:false,execute:false})
  const policies=await db.query<{n:number}>("SELECT count(*)::integer n FROM pg_policies WHERE tablename IN('play_activity_receipts','play_praise','play_assessment_receipts','play_level_assignments')")
  expect(policies.rows[0].n).toBe(4)
 })
 it('preserves an existing false review when the exact NULL-only word migration is replayed',async()=>{
  await db.exec("UPDATE public.shared_dictionary SET kid_safe=false WHERE word='bag'")
  try {
   await executeExact('NULL-only review replay',words)
   expect((await db.query("SELECT kid_safe FROM public.shared_dictionary WHERE word='bag'")).rows).toEqual([{kid_safe:false}])
  } finally {await db.exec("UPDATE public.shared_dictionary SET kid_safe=true WHERE word='bag'")}
 })
 it('enforces owner isolation under the actual authenticated PostgreSQL role',async()=>{
  const mine=await child(),foreign='88888888-8888-4888-8888-888888888888'
  await db.query('INSERT INTO public.kids_child_profiles VALUES($1,$2)',[foreign,other])
  await db.query("INSERT INTO public.play_praise(id,child_id,guardian_id,kind) VALUES('77777777-7777-4777-8777-777777777777',$1,$2,'heart'),('66666666-6666-4666-8666-666666666666',$3,$4,'sun')",[mine,guardian,foreign,other])
  try {
   await db.exec('SET ROLE authenticated')
   expect((await db.query('SELECT child_id FROM public.play_praise')).rows).toEqual([{child_id:mine}])
   await expect(db.query("SELECT manifest FROM public.play_content_bundles")).rejects.toThrow('permission denied')
   await db.query("SELECT set_config('test.uid',$1,false)",[other])
   expect((await db.query('SELECT child_id FROM public.play_praise')).rows).toEqual([{child_id:foreign}])
  } finally {await db.exec('RESET ROLE');await db.query("SELECT set_config('test.uid',$1,false)",[guardian])}
 })
 it('saves one immutable activity receipt, rejects duplicate advancement and enforces the KST daily boundary',async()=>{
  const id=await child()
  await writeCourse(id,0,1);await writeCourse(id,0,1)
  expect((await db.query<{n:number}>('SELECT count(*)::integer n FROM public.play_activity_receipts WHERE child_id=$1',[id])).rows[0].n).toBe(1)
  await expect(writeCourse(id,0,3)).rejects.toThrow('sequence')
  for(let index=2;index<=5;index++) await writeCourse(id,0,index)
  await expect(writeCourse(id,1,1)).rejects.toThrow('One course per KST day')
  await db.query("UPDATE public.kids_curriculum_progress SET completed_at=clock_timestamp()-interval '1 day' WHERE child_id=$1 AND ordinal=0",[id])
  await writeCourse(id,1,1)
  expect((await db.query('SELECT activity_index FROM public.kids_curriculum_progress WHERE child_id=$1 AND ordinal=1',[id])).rows).toEqual([{activity_index:1}])
 })
 it('server-grades canonical unit answers and rejects forged caller scores and changed first responses',async()=>{
  const id=await child();await priorCourses(id,5)
  await db.query('DELETE FROM public.kids_curriculum_quiz_receipts WHERE child_id=$1',[id])
  const args=[guardian,id,'quiz',4,'1',null,1,JSON.stringify(correctAnswers(0)),4]
  await expect(db.query('SELECT public.play_curriculum_write($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9)',args)).rejects.toThrow('Server grade mismatch')
  args[8]=5
  await db.query('SELECT public.play_curriculum_write($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9)',args)
  await db.query('SELECT public.play_curriculum_write($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9)',args)
  expect((await db.query<{n:number}>('SELECT count(*)::integer n FROM public.kids_curriculum_quiz_receipts WHERE child_id=$1',[id])).rows[0].n).toBe(1)
  const changed=correctAnswers(0);changed[0].choiceWord=manifest.quizzes[0].questions[0].choices.find(choice=>choice.word!==changed[0].choiceWord)!.word
  args[7]=JSON.stringify(changed);args[8]=4
  await expect(db.query('SELECT public.play_curriculum_write($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9)',args)).rejects.toThrow('Immutable')
 })
 it('accepts a six-activity published course without prematurely marking index five complete',async()=>{
  const id=await child();await priorCourses(id,20)
  for(let index=1;index<=5;index++) await writeCourse(id,20,index)
  expect((await db.query('SELECT activity_index,activity_count,completed_at FROM public.kids_curriculum_progress WHERE child_id=$1 AND ordinal=20',[id])).rows).toEqual([{activity_index:5,activity_count:6,completed_at:null}])
  await writeCourse(id,20,6)
  expect((await db.query<{completed:boolean}>('SELECT completed_at IS NOT NULL completed FROM public.kids_curriculum_progress WHERE child_id=$1 AND ordinal=20',[id])).rows[0].completed).toBe(true)
 })
 it('requires ordered correct support before an assisted retry and preserves the first failed receipt',async()=>{
  const id=await child();await priorCourses(id,5)
  await db.query('DELETE FROM public.kids_curriculum_quiz_receipts WHERE child_id=$1',[id])
  const first=correctAnswers(0)
  for(let index=0;index<2;index++) first[index].choiceWord=manifest.quizzes[0].questions[index].choices.find(choice=>choice.word!==first[index].choiceWord)!.word
  await db.query('SELECT public.play_curriculum_write($1,$2,$3,4,$4,NULL,1,$5::jsonb,3)',[guardian,id,'quiz','1',JSON.stringify(first)])
  await expect(db.query('SELECT public.play_curriculum_write($1,$2,$3,4,$4,NULL,2,$5::jsonb,5)',[guardian,id,'quiz','1',JSON.stringify(correctAnswers(0))])).rejects.toThrow('Support before retry')
  await expect(db.query('SELECT public.play_curriculum_write($1,$2,$3,4,$4,1,1,$5::jsonb,NULL)',[guardian,id,'support','1',JSON.stringify(first[0])])).rejects.toThrow('Authored support')
  for(let index=0;index<5;index++) await db.query('SELECT public.play_curriculum_write($1,$2,$3,4,$4,$5,1,$6::jsonb,NULL)',[guardian,id,'support','1',index+1,JSON.stringify(correctAnswers(0)[index])])
  await db.query('SELECT public.play_curriculum_write($1,$2,$3,4,$4,NULL,2,$5::jsonb,5)',[guardian,id,'quiz','1',JSON.stringify(correctAnswers(0))])
  expect((await db.query('SELECT attempt_no,score,assisted,jsonb_array_length(support_answers) support FROM public.kids_curriculum_quiz_receipts WHERE child_id=$1 ORDER BY attempt_no',[id])).rows).toEqual([{attempt_no:1,score:3,assisted:false,support:5},{attempt_no:2,score:5,assisted:true,support:0}])
 })
 it('requires three perfect independent units for the early promotion path and never fabricates skipped course completions',async()=>{
  const id=await child();await priorCourses(id,10)
  const args=[guardian,id,'assessment','promotion:sound-level-1:1:1',JSON.stringify(correctAnswers(5))]
  await expect(db.query('SELECT public.play_expansion_write($1,$2,$3,$4,NULL,NULL,$5::jsonb)',args)).rejects.toThrow('fast path evidence')
  const eligible=await child();await priorCourses(eligible,15);args[1]=eligible
  await db.query('SELECT public.play_expansion_write($1,$2,$3,$4,NULL,NULL,$5::jsonb)',args)
  expect((await db.query('SELECT level_id,start_ordinal FROM public.play_level_assignments WHERE child_id=$1',[eligible])).rows).toEqual([{level_id:'sound-level-2',start_ordinal:30}])
  expect((await db.query<{n:number}>('SELECT count(*)::integer n FROM public.kids_curriculum_progress WHERE child_id=$1',[eligible])).rows[0].n).toBe(15)
  await writeCourse(eligible,30,1)
  expect((await db.query<{n:number}>('SELECT count(*)::integer n FROM public.kids_curriculum_progress WHERE child_id=$1 AND ordinal BETWEEN 15 AND 29',[eligible])).rows[0].n).toBe(0)
 })
 it('writes owner-bound favorites, replay-safe praise and guardian level adjustments without deleting history',async()=>{
  const id=await child(),request='33333333-3333-4333-8333-333333333333',adjustment='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
  const write=(operation:string,key:string|null,reference:string|null,value:boolean|null)=>db.query('SELECT public.play_expansion_write($1,$2,$3,$4,$5,$6,NULL)',[guardian,id,operation,key,reference,value])
  await write('favorite','my-room',null,true);await write('favorite','my-room',null,false)
  expect((await db.query('SELECT book_id,favorite FROM public.play_book_favorites WHERE child_id=$1',[id])).rows).toEqual([{book_id:'my-room',favorite:false}])
  await write('praise','heart',request,null);await write('praise','heart',request,null)
  await expect(write('praise','sun',request,null)).rejects.toThrow('Immutable praise conflict')
  await write('praise_open',null,request,null)
  expect((await db.query('SELECT kind,opened_at IS NOT NULL opened FROM public.play_praise WHERE child_id=$1',[id])).rows).toEqual([{kind:'heart',opened:true}])
  await write('level','sound-level-3',adjustment,null);await write('level','sound-level-3',adjustment,null)
  expect((await db.query('SELECT level_id,source,start_ordinal FROM public.play_level_assignments WHERE child_id=$1',[id])).rows).toEqual([{level_id:'sound-level-3',source:'guardian',start_ordinal:60}])
  await expect(db.query('SELECT public.play_expansion_write($1,$2,$3,$4,NULL,true,NULL)',[other,id,'favorite','my-room'])).rejects.toThrow('Child ownership')
 })
 it('records the last-level promotion without creating a nonexistent next-level assignment',async()=>{
  const id=await child();await priorCourses(id,150)
  await db.query('SELECT public.play_expansion_write($1,$2,$3,$4,NULL,NULL,$5::jsonb)',[guardian,id,'assessment','promotion:sound-level-5:1:1',JSON.stringify(correctAnswers(29))])
  expect((await db.query('SELECT level_id,score FROM public.play_assessment_receipts WHERE child_id=$1',[id])).rows).toEqual([{level_id:'sound-level-5',score:5}])
  expect((await db.query<{n:number}>('SELECT count(*)::integer n FROM public.play_level_assignments WHERE child_id=$1',[id])).rows[0].n).toBe(0)
 })
 it('runs dynamic course entry, independent three-page books, usage, limits and receipt-backed room purchases',async()=>{
  const id=await child(),bookId='55555555-5555-4555-8555-555555555555',session='44444444-4444-4444-8444-444444444444'
  const reward=(operation:string,key:string|null=null,revision:string|null=null,reference:string|null=null,index:number|null=null,active:boolean|null=null)=>db.query('SELECT public.play_rewards_write($1,$2,$3,$4,$5,$6,$7,$8)',[guardian,id,operation,key,revision,reference,index,active])
  await reward('course_begin',manifest.courses[0].id,'1');await reward('course_begin',manifest.courses[0].id,'1')
  await reward('book_begin',manifest.courses[20].id,'1',bookId)
  for(let page=0;page<3;page++) await reward('book_page',manifest.courses[20].id,'1',bookId,page)
  await reward('book_page',manifest.courses[20].id,'1',bookId,2)
  expect((await db.query('SELECT book_id,page_count,jsonb_array_length(page_receipts) pages FROM public.kids_book_reads WHERE child_id=$1',[id])).rows).toEqual([{book_id:'my-room',page_count:3,pages:3}])
  await reward('usage_begin',null,null,session);await reward('usage_tick',null,null,session,1,false);await reward('usage_tick',null,null,session,1,false)
  await expect(reward('usage_tick',null,null,session,1,true)).rejects.toThrow('replay conflict')
  await reward('usage_tick',null,null,session,2,true)
  await reward('limit',null,null,null,15)
  await expect(reward('purchase','shell-seat')).rejects.toThrow('Not enough earned stars')
  for(let index=1;index<=5;index++) await writeCourse(id,0,index)
  await reward('purchase','shell-seat');await reward('purchase','shell-seat');await reward('equip','shell-seat','seat')
  expect((await db.query('SELECT daily_limit,equipped FROM public.kids_guardian_settings WHERE child_id=$1',[id])).rows).toEqual([{daily_limit:15,equipped:{seat:'shell-seat'}}])
  expect((await db.query<{n:number}>('SELECT count(*)::integer n FROM public.kids_room_purchases WHERE child_id=$1',[id])).rows[0].n).toBe(1)
 },30000)
 it('runs factory CAS, partial WebKit preview and guarded immutable publication in PostgreSQL',async()=>{
  const next={...manifest,id:'pglite-source-reviewed-release',courses:manifest.courses.map((course,index)=>index===0?{...course,revision:'2'}:course)},hash=createHash('sha256').update(JSON.stringify(next)).digest('hex')
  const save=await db.query<{draft:{id:string;revision:number}}>('SELECT public.play_factory_save($1,NULL,0,$2::jsonb,$3::jsonb,$4) draft',[guardian,'{}',JSON.stringify(next),hash])
  const draft=save.rows[0].draft
  const review={kind:'ai_review',model:'PGlite contract fixture',manifest_sha256:hash,checks:{word_picture:true,audio:true,unique_answers:true,child_safety:true,character_style:true}}
  await db.query('SELECT public.play_factory_review($1,$2,$3,$4::jsonb)',[guardian,draft.id,draft.revision,JSON.stringify(review)])
  await expect(db.query('SELECT public.play_factory_review($1,$2,$3,$4::jsonb)',[guardian,draft.id,draft.revision,JSON.stringify(review)])).rejects.toThrow('revision conflict')
  const preview={kind:'ipad_webkit_full_course_quiz',manifest_sha256:hash,landscape:true,portrait:false,courses:5,quiz:true}
  await db.query('SELECT public.play_factory_preview($1,$2,2,$3::jsonb)',[guardian,draft.id,JSON.stringify(preview)])
  await expect(db.query('SELECT public.play_factory_publish($1,$2,3)',[guardian,draft.id])).rejects.toThrow('Reviewed preview')
  await db.query('SELECT public.play_factory_preview($1,$2,3,$3::jsonb)',[guardian,draft.id,JSON.stringify({...preview,portrait:true})])
  await db.query('SELECT public.play_factory_publish($1,$2,4)',[guardian,draft.id])
  expect((await db.query('SELECT bundle_id FROM public.play_bundle_releases')).rows).toEqual([{bundle_id:next.id}])
  expect((await db.query<{revision:string}>('SELECT public.play_resolve_course($1,$2,$3)->>\'revision\' revision',[legacy,manifest.courses[0].id,'1'])).rows[0].revision).toBe('1')
  await writeCourse(legacy,0,4)
  expect((await db.query('SELECT revision,activity_index FROM public.kids_curriculum_progress WHERE child_id=$1',[legacy])).rows).toEqual([{revision:'1',activity_index:4}])
  const newChild=await child()
  expect((await db.query<{revision:string}>('SELECT public.play_resolve_course($1,$2,$3)->>\'revision\' revision',[newChild,manifest.courses[0].id,'2'])).rows[0].revision).toBe('2')
  await expect(db.query('SELECT public.play_resolve_course($1,$2,$3)',[legacy,manifest.courses[0].id,'2'])).rejects.toThrow('immutable')
  await expect(db.query("UPDATE public.play_content_bundles SET manifest=manifest||'{\"title\":\"changed\"}'::jsonb WHERE id=$1",[next.id])).rejects.toThrow('immutable')
 },120000)
})
