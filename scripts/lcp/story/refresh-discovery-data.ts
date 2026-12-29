// scripts/lcp/story/refresh-discovery-data.ts
// Existing dev curator password login; append measurement and series revisions.
// Dry-run by default. --commit applies only to the confirmed development project.
import assert from 'node:assert/strict'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { parseEnv } from 'node:util'
import { measureStoryEdition, storyMeasurementWords, type StoryDictionaryRow } from '../../../packages/library-pipeline/src/story/measure'
import { sha256Canonical } from '../../../packages/library-pipeline/src/story/canonical'

const repo = resolve(__dirname, '../../..')
const requireWeb = createRequire(resolve(repo, 'apps/web/package.json'))
const { createClient } = requireWeb('@supabase/supabase-js')
const config = parseEnv(readFileSync('D:/workspace/projects/vocaflow/main/apps/web/.env.local', 'utf8'))
const credentials = parseEnv(readFileSync('D:/workspace/projects/vocaflow/main/.env.lcp-story-dev-e2e.local', 'utf8'))
assert(new URL(config.NEXT_PUBLIC_SUPABASE_URL!).hostname === 'jajenrevcbmrpaliomxv.supabase.co','Development project mismatch')
assert(credentials.VFC_STORY_DEV_COHORT === 'lcp-story-dev-e2e-20261026-01','Development account cohort mismatch')
const client = createClient(config.NEXT_PUBLIC_SUPABASE_URL, config.NEXT_PUBLIC_SUPABASE_ANON_KEY, {auth:{persistSession:false,autoRefreshToken:false}})
const commit = process.argv.includes('--commit')
const versionsIndex = process.argv.indexOf('--versions')
const requestedVersions = versionsIndex >= 0 ? process.argv[versionsIndex + 1]!.split(',') : null
assert(!requestedVersions || requestedVersions.every(id => /^[0-9a-f-]{36}$/.test(id)), 'Invalid version selection')
const reportsIndex = process.argv.indexOf('--reports')
const reportsDirectory = reportsIndex >= 0 ? resolve(repo, process.argv[reportsIndex + 1]!) : null
const measureOnly = process.argv.includes('--measure-only')
const dictionaryRevision = `shared_dictionary/v_level snapshot ${new Date().toISOString().slice(0,10)}`
const must = (result: any, label: string) => { if(result.error)throw Error(`${label}: ${result.error.code ?? 'failed'}`); return result.data }

async function main() {
  try {
    const login = must(await client.auth.signInWithPassword({
      email: credentials.VFC_STORY_DEV_PRODUCER_EMAIL, password: credentials.VFC_STORY_DEV_PRODUCER_PASSWORD,
    }), 'normal curator login')
    assert(login.user.id === credentials.VFC_STORY_DEV_PRODUCER_USER_ID,'Curator identity mismatch')
    const profile = must(await client.from('user_profiles').select('role,status').eq('user_id',login.user.id).single(),'profile')
    assert(profile.status === 'active','Curator inactive')
    assert(profile.role === 'curator','Curator role mismatch')
    const slots = requestedVersions ? requestedVersions.map(id => ({ latest_version_id: id })) : must(await client.rpc('story_admin_list_slots',{}),'slots')
    let measured = 0
    for (const slot of slots) {
      if (!slot.latest_version_id) continue
      const bundle = must(await client.rpc('story_admin_get_bundle',{p_edition_version_id:slot.latest_version_id}),'bundle')
      const artifact = bundle.version.artifact
      const words = storyMeasurementWords(artifact)
      const dictionary: StoryDictionaryRow[] = []
      for(let from=0;from<words.length;from+=150) {
        const rows = must(await client.from('shared_dictionary').select('word,v_level').in('word',words.slice(from,from+150)),'dictionary')
        dictionary.push(...rows)
      }
      const range = bundle.slot.production.target.language
      const report = measureStoryEdition(artifact,dictionary,{v_level_min:range.v_level_min,v_level_max:range.v_level_max},dictionaryRevision)
      if(commit) {
        must(await client.rpc('story_admin_store_measurement',{p_version_id:slot.latest_version_id,p_report:report}),'store measurement')
        assert.deepEqual(must(await client.rpc('story_admin_measurement',{p_version_id:slot.latest_version_id}),'verify measurement'), report, 'Stored report differs')
      }
      if(reportsDirectory) {
        mkdirSync(reportsDirectory,{recursive:true})
        const filename=resolve(reportsDirectory,`${slot.latest_version_id}.${sha256Canonical(report).slice(0,12)}.measurement.json`)
        const body=`${JSON.stringify(report,null,2)}\n`
        try { writeFileSync(filename,body,{flag:'wx'}) } catch(error:any) { if(error.code!=='EEXIST'||readFileSync(filename,'utf8')!==body)throw error }
      }
      measured++
    }
    const catalog = measureOnly ? [] : must(await client.rpc('story_discovery',{}),'discovery')
    let arranged = 0
    for(const release of catalog) {
      if(release.work_key!=='doyle-blue-carbuncle')continue
      if(commit)must(await client.rpc('story_admin_set_series',{
        p_series_key:'sherlock-holmes',p_title:'Sherlock Holmes',p_release_key:release.release_key,p_position:0,
      }),'arrange series')
      arranged++
    }
    const series = must(await client.rpc('story_admin_series',{}),'series verification')
    console.log(JSON.stringify({mode:commit?'applied':'dry_run',development_project_confirmed:true,normal_curator_authenticated:true,
      measurement_versions:measured,series_release_targets:arranged,series:series.map((row:any)=>({series_key:row.series_key,entries:row.entries.length})),
      existing_content_overwritten:false,content_review_approval:false}))
  } finally { await client.auth.signOut({scope:'local'}) }
}
main().catch(error=>{console.error({message:error.message});process.exitCode=1})
