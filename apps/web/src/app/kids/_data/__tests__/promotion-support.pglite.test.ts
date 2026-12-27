// apps/web/src/app/kids/_data/__tests__/promotion-support.pglite.test.ts
// @vitest-environment node
// M7 1 승급 도움 — 20261228090000_play_promotion_support.sql 을 격리된 WASM PostgreSQL 에서 그대로 돌린다(연결된 Supabase 에는 닿지 않는다).
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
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
 // 개발 채널 함수(scripts/play/bundle/dev-channel/functions.sql)의 자리 — 여기서는 기본 채널만 본다.
 await executeExact('active manifest stand-in',"CREATE FUNCTION public.play_active_manifest(p_child uuid) RETURNS jsonb LANGUAGE sql STABLE AS $$SELECT b.manifest FROM public.play_bundle_releases r JOIN public.play_content_bundles b ON b.id=r.bundle_id AND b.revision=r.bundle_revision WHERE r.channel='default'$$")
 await executeExact('promotion support',read('20261228090000_play_promotion_support.sql'))
},120000)
afterAll(async()=>{await db?.close()})

const write=(id:string,op:string,key:string,answers:unknown)=>db.query('SELECT public.play_expansion_write($1,$2,$3,$4,NULL,NULL,$5::jsonb)',[guardian,id,op,key,JSON.stringify(answers)])
const quiz=()=>manifest.quizzes[5]
const key=(n:number)=>`promotion:sound-level-1:${quiz().revision}:${n}`
const wrong=()=>quiz().questions.map(q=>({questionId:q.id,choiceWord:q.choices.find(c=>c.word!==q.answer)!.word}))
const four=()=>quiz().questions.map((q,i)=>({questionId:q.id,choiceWord:i===0?q.choices.find(c=>c.word!==q.answer)!.word:q.answer}))
const one=(i:number,word?:string)=>[{questionId:quiz().questions[i].id,choiceWord:word??quiz().questions[i].answer}]

describe('M7 1 promotion support on isolated PostgreSQL',()=>{
 it('needs one completed help after two failures, then passes an assisted attempt at four',async()=>{
  const id=await child();await priorCourses(id,15)
  await write(id,'assessment',key(1),wrong())
  await expect(write(id,'assessment_support',key(1),one(0))).rejects.toThrow('Promotion support target required')
  await write(id,'assessment',key(2),wrong())
  await expect(write(id,'assessment',key(3),four())).rejects.toThrow('Promotion support required')
  const q0=quiz().questions[0]
  await expect(write(id,'assessment_support',key(2),one(0,q0.choices.find(c=>c.word!==q0.answer)!.word))).rejects.toThrow('Promotion support answer required')
  await expect(write(id,'assessment_support',key(2),one(1))).rejects.toThrow('Promotion support answer required')
  for(let i=0;i<5;i++) await write(id,'assessment_support',key(2),one(i))
  await write(id,'assessment_support',key(2),one(4))
  const second=(await db.query<{n:number;done:boolean}>('SELECT jsonb_array_length(support_answers) n,support_completed_at IS NOT NULL done FROM public.play_assessment_receipts WHERE child_id=$1 AND id=$2',[id,key(2)])).rows[0]
  expect(second).toEqual({n:5,done:true})
  await write(id,'assessment',key(3),four())
  expect((await db.query('SELECT id,score,assisted FROM public.play_assessment_receipts WHERE child_id=$1 ORDER BY created_at',[id])).rows).toEqual([{id:key(1),score:0,assisted:false},{id:key(2),score:0,assisted:false},{id:key(3),score:4,assisted:true}])
  expect((await db.query('SELECT level_id,source FROM public.play_level_assignments WHERE child_id=$1',[id])).rows).toEqual([{level_id:'sound-level-2',source:'promotion'}])
 })
 it('keeps a first-try pass independent and needs no help',async()=>{
  const id=await child();await priorCourses(id,15)
  await write(id,'assessment',key(1),four())
  expect((await db.query('SELECT assisted FROM public.play_assessment_receipts WHERE child_id=$1',[id])).rows).toEqual([{assisted:false}])
 })
})
