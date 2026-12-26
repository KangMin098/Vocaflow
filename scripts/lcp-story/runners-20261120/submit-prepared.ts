// scripts/lcp-story/runners-20261120/submit-prepared.ts
// 원본: output/lcp-story-redesign-20261116/return-20261120 (2026-11-22 보존 복사). __dirname 기준으로 queue.json·prepared/·production/ 을 읽으므로 책 작업 폴더에 복사해 실행한다.
// Serial append-only submissions to registered dev slots; no review approval or publication.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,existsSync,readdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {createRequire} from 'node:module'
import {parseEnv} from 'node:util'
import {validateSnapshot,validatePolicy,validateEdition} from '../../../packages/library-pipeline/src/story/index'
import {sha256Canonical} from '../../../packages/library-pipeline/src/story/canonical'
const base=__dirname,repo=resolve(base,'../../..'),slugs=process.argv.slice(2).filter(a=>!a.startsWith('--')),onlyKey=process.argv.find(a=>a.startsWith('--only='))?.slice(7);assert(slugs.length&&slugs.every(s=>/^[a-z0-9-]+$/.test(s)))
const json=(p:string)=>JSON.parse(readFileSync(p,'utf8'))
const save=(p:string,v:any)=>{if(existsSync(p))assert.equal(sha256Canonical(json(p)),sha256Canonical(v),`Existing receipt preserved: ${p}`);else writeFileSync(p,JSON.stringify(v,null,2)+'\n',{flag:'wx'})}
const {createClient}=createRequire(resolve(repo,'apps/web/package.json'))('@supabase/supabase-js')
const env=parseEnv(readFileSync('D:/workspace/projects/vocaflow/main/apps/web/.env.local','utf8')),creds=parseEnv(readFileSync('D:/workspace/projects/vocaflow/main/.env.lcp-story-dev-e2e.local','utf8'))
assert.equal(new URL(env.NEXT_PUBLIC_SUPABASE_URL!).hostname,'jajenrevcbmrpaliomxv.supabase.co');assert.equal(creds.VFC_STORY_DEV_COHORT,'lcp-story-dev-e2e-20261026-01')
const client=createClient(env.NEXT_PUBLIC_SUPABASE_URL,env.NEXT_PUBLIC_SUPABASE_ANON_KEY,{auth:{persistSession:false,autoRefreshToken:false}})
const must=(r:any,l:string)=>{if(r.error)throw Error(`${l}: ${r.error.code??'failed'}`);return r.data}
async function main(){try{
 const login=must(await client.auth.signInWithPassword({email:creds.VFC_STORY_DEV_PRODUCER_EMAIL,password:creds.VFC_STORY_DEV_PRODUCER_PASSWORD}),'Normal curator login');assert.equal(login.user.id,creds.VFC_STORY_DEV_PRODUCER_USER_ID)
 const profile=must(await client.from('user_profiles').select('role,status').eq('user_id',login.user.id).single(),'Curator profile');assert.equal(profile.role,'curator');assert.equal(profile.status,'active')
 const slots=must(await client.rpc('story_admin_list_slots',{}),'Registered slots')
 for(const slug of slugs){const folder=resolve(base,'production',slug),registration=json(resolve(folder,'registration.json'))
  const sr=validateSnapshot(json(resolve(folder,'source.snapshot.json')),new Date());assert(sr.value);const source=sr.value
  const pr=validatePolicy(json(resolve(folder,'policy.json')),source);assert(pr.value);const policy=pr.value
  assert(registration.development_project_confirmed&&registration.rights_id);assert.equal(registration.source.identity_sha256,source.identity_sha256)
  for(const key of ['easy-b1','story-b2'].filter(k=>!onlyKey||k===onlyKey)){
   const ed=json(resolve(folder,`${key}.edition.out.json`)),checked=validateEdition(ed,{source,policy,edition_key:key,task_id:ed.task_id});assert(checked.value,JSON.stringify(checked.errors))
   const registered=registration.policies.find((p:any)=>p.edition_key===key&&p.policy_sha256===ed.binding.policy_sha256&&p.target_sha256===ed.binding.target_sha256);assert(registered)
   const slot=slots.find((s:any)=>s.slot_id===registered.slot_id&&s.policy_id===registered.policy_id&&s.source_id===registration.source.source_id);assert(slot,'Exact registered slot missing')
   const receiptPath=resolve(folder,`${key}.submission.json`)
   let row:any
   if(existsSync(receiptPath)){row=json(receiptPath);assert.equal(row.edition_sha256,checked.value.edition_sha256)}
   else{
    if(slot.latest_version_id){const prior=must(await client.rpc('story_admin_get_bundle',{p_edition_version_id:slot.latest_version_id}),'Recover already submitted version');if(prior.version.edition_sha256===checked.value.edition_sha256)row={edition_version_id:prior.version.id,seq:prior.version.seq,edition_sha256:prior.version.edition_sha256,activities_sha256:prior.version.activities_sha256}}
    if(!row){const submitted=must(await client.rpc('story_admin_submit_edition',{p_slot_id:registered.slot_id,p_artifact:ed}),'Submit structurally checked Return edition');row=Array.isArray(submitted)?submitted[0]:submitted}
   }
   assert.equal(row.edition_sha256,checked.value.edition_sha256)
   const bundle=must(await client.rpc('story_admin_get_bundle',{p_edition_version_id:row.edition_version_id}),'Verify stored Return edition');assert(bundle.rights_ok);assert.equal(sha256Canonical(bundle.version.artifact),sha256Canonical(ed))
   const receipt={development_project_confirmed:true,...row,slot_id:registered.slot_id,rights_ok:bundle.rights_ok,units:ed.units.length,content_review:'NOT_RUN',witness:'NOT_RUN',publication:'NOT_RUN'}
   if(!existsSync(receiptPath))save(receiptPath,receipt)
   const tasks=readdirSync(folder).filter(f=>f.startsWith(`${key}.review-`)&&f.endsWith('.task.json'));assert.equal(tasks.length,1)
    const task=json(resolve(folder,tasks[0]));assert.equal(task.required_checks.length,13);assert.equal(task.binding.edition_sha256,row.edition_sha256)
   // Existing staff RPCs intentionally omit seq; the parent resolves seq by a separate read-only DB lookup.
   save(resolve(folder,`edition-${row.edition_version_id}.review.task.json`),{...task,edition_version_id:row.edition_version_id,measurement:'Stored separately in story.measurement_reports; use only as a diagnostic',review_instruction:'Use checks[].check exactly as required_checks; production session must not approve its own edition.'})
   console.log(JSON.stringify({slug,key,...receipt,review_task:`production/${slug}/edition-${row.edition_version_id}.review.task.json`}))
  }
 }
}finally{await client.auth.signOut({scope:'local'})}}
main().catch(e=>{console.error({message:e.message});process.exitCode=1})
