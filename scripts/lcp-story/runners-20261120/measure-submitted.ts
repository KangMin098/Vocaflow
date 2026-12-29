// scripts/lcp-story/runners-20261120/measure-submitted.ts
// 원본: output/lcp-story-redesign-20261116/return-20261120 (2026-11-22 보존 복사). __dirname 기준으로 queue.json·prepared/·production/ 을 읽으므로 책 작업 폴더에 복사해 실행한다.
// Dictionary diagnostics for exact submitted versions. No review, witness or publication.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseEnv } from 'node:util'
import { createRequire } from 'node:module'
import { measureStoryEdition, storyMeasurementWords } from '../../../packages/library-pipeline/src/story/measure'
import { EditionArtifactSchema } from '../../../packages/library-pipeline/src/story/schema'
import { sha256Canonical } from '../../../packages/library-pipeline/src/story/canonical'
const base=__dirname, slug=process.argv[2]; assert(slug && /^[a-z0-9-]+$/.test(slug))
const folder=resolve(base,'production',slug), read=(p:string)=>JSON.parse(readFileSync(p,'utf8'))
function save(file:string,value:any){if(existsSync(file))assert.equal(sha256Canonical(read(file)),sha256Canonical(value));else writeFileSync(file,JSON.stringify(value,null,2)+'\n',{flag:'wx'})}
const env=parseEnv(readFileSync('D:/workspace/projects/vocaflow/main/apps/web/.env.local','utf8'))
const credentials=parseEnv(readFileSync('D:/workspace/projects/vocaflow/main/.env.lcp-story-dev-e2e.local','utf8'))
assert.equal(new URL(env.NEXT_PUBLIC_SUPABASE_URL!).hostname,'jajenrevcbmrpaliomxv.supabase.co')
const {createClient}=createRequire('D:/workspace/projects/vocaflow/main/apps/web/package.json')('@supabase/supabase-js')
const client=createClient(env.NEXT_PUBLIC_SUPABASE_URL,env.NEXT_PUBLIC_SUPABASE_ANON_KEY,{auth:{persistSession:false,autoRefreshToken:false}})
const must=(r:any,label:string)=>{if(r.error)throw Error(label+': '+(r.error.code??'FAILED'));return r.data}
async function main(){try{
 const auth=must(await client.auth.signInWithPassword({email:credentials.VFC_STORY_DEV_PRODUCER_EMAIL,password:credentials.VFC_STORY_DEV_PRODUCER_PASSWORD}),'Normal curator login')
 assert.equal(auth.user.id,credentials.VFC_STORY_DEV_PRODUCER_USER_ID)
 const profile=must(await client.from('user_profiles').select('role,status').eq('user_id',auth.user.id).single(),'Active profile')
 assert.equal(profile.role,'curator');assert.equal(profile.status,'active')
 const artifacts=['easy-b1','story-b2'].map(key=>({key,artifact:EditionArtifactSchema.parse(read(resolve(folder,key+'.edition.out.json')))}))
 const snapshotFile=resolve(folder,'dictionary.snapshot.json');let dictionary:any
 if(existsSync(snapshotFile))dictionary=read(snapshotFile)
 else{
  const words=[...new Set(artifacts.flatMap(x=>storyMeasurementWords(x.artifact)))].sort(),entries:any[]=[]
  for(let from=0;from<words.length;from+=150)entries.push(...must(await client.from('shared_dictionary').select('word,v_level').in('word',words.slice(from,from+150)),'Dictionary read'))
  entries.sort((a,b)=>a.word.localeCompare(b.word));dictionary={revision:'shared_dictionary/v_level snapshot 2026-11-20 C3 '+slug,entries};save(snapshotFile,dictionary)
 }
 const policy=read(resolve(folder,'policy.json'))
 for(const {key,artifact} of artifacts){
  const receipt=read(resolve(folder,key+'.submission.json')), target=policy.production.find((x:any)=>x.edition_key===key).target.language
  const report=measureStoryEdition(artifact,dictionary.entries,{v_level_min:target.v_level_min,v_level_max:target.v_level_max},dictionary.revision)
  assert.equal(report.edition_sha256,receipt.edition_sha256);save(resolve(folder,key+'.measurement.json'),report)
  const bundle=must(await client.rpc('story_admin_get_bundle',{p_edition_version_id:receipt.edition_version_id}),'Stored version')
  assert.equal(bundle.version.edition_sha256,report.edition_sha256)
  const existing=must(await client.rpc('story_admin_measurement',{p_version_id:receipt.edition_version_id}),'Existing measurement')
  if(existing)assert.equal(sha256Canonical(existing),sha256Canonical(report),'Existing diagnostic differs; preserve it')
  else must(await client.rpc('story_admin_store_measurement',{p_version_id:receipt.edition_version_id,p_report:report}),'Append measurement')
  const actual=must(await client.rpc('story_admin_measurement',{p_version_id:receipt.edition_version_id}),'Read stored diagnostic')
  assert.equal(sha256Canonical(actual),sha256Canonical(report))
  save(resolve(folder,key+'.measurement-submission.json'),{edition_version_id:receipt.edition_version_id,edition_sha256:report.edition_sha256,stored_report_matches:true,words:report.totals.words,dictionary_sha256:report.dictionary.sha256,independent_review:'NOT_RUN',publication:'NOT_RUN'})
  console.log(JSON.stringify({slug,key,measurement_stored:true,words:report.totals.words,edition_sha256:report.edition_sha256,independent_review:'NOT_RUN'}))
 }
}finally{await client.auth.signOut({scope:'local'})}}
main().catch(e=>{console.error({message:e.message});process.exitCode=1})
