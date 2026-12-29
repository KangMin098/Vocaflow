// scripts/lcp/story/submit-existing-edition.ts
// Submit a structurally checked edition into an existing dev slot, without review or publication.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { parseEnv } from 'node:util'
import { validateSnapshot, validatePolicy, validateEdition } from '../../../packages/library-pipeline/src/story/validate'
import { sha256Canonical } from '../../../packages/library-pipeline/src/story/canonical'

const repo = resolve(__dirname, '../../..')
const requireWeb = createRequire(resolve(repo, 'apps/web/package.json'))
const { createClient } = requireWeb('@supabase/supabase-js')
const work = process.argv[process.argv.indexOf('--work') + 1]
assert(process.argv.includes('--work') && work, '--work directory required')
const folder = resolve(repo, work)
const json = (file: string) => JSON.parse(readFileSync(resolve(folder, file), 'utf8'))
const option = (name: string) => { const index = process.argv.indexOf(name); return index >= 0 ? process.argv[index + 1] : undefined }
const snapshot = validateSnapshot(json('source.snapshot.json'), new Date())
assert(snapshot.value, 'Invalid source snapshot')
const policy = validatePolicy(json('policy.json'), snapshot.value)
assert(policy.value, 'Invalid editorial policy')
const artifact = json(option('--edition') ?? 'easy-b1.edition.out.json')
const checked = validateEdition(artifact, { source: snapshot.value, policy: policy.value, edition_key: artifact.edition_key, task_id: artifact.task_id })
assert(checked.value, 'Structural edition validation failed')
const config = parseEnv(readFileSync('D:/workspace/projects/vocaflow/main/apps/web/.env.local', 'utf8'))
const credentials = parseEnv(readFileSync('D:/workspace/projects/vocaflow/main/.env.lcp-story-dev-e2e.local', 'utf8'))
assert(new URL(config.NEXT_PUBLIC_SUPABASE_URL!).hostname === 'jajenrevcbmrpaliomxv.supabase.co', 'Development project mismatch')
assert(credentials.VFC_STORY_DEV_COHORT === 'lcp-story-dev-e2e-20261026-01', 'Development account cohort mismatch')
const client = createClient(config.NEXT_PUBLIC_SUPABASE_URL, config.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
const must = (result: { data: any; error: { code?: string } | null }, label: string) => { if (result.error) throw Error(`${label}: ${result.error.code ?? 'failed'}`); return result.data }

async function main() {
  try {
    const login = must(await client.auth.signInWithPassword({ email: credentials.VFC_STORY_DEV_PRODUCER_EMAIL, password: credentials.VFC_STORY_DEV_PRODUCER_PASSWORD }), 'Producer login')
    assert(login.user.id === credentials.VFC_STORY_DEV_PRODUCER_USER_ID, 'Producer identity mismatch')
    const slots = must(await client.rpc('story_admin_list_slots', {}), 'Existing slots')
    const candidates = slots.filter((slot: any) => slot.work_key === snapshot.value!.snapshot.work.work_key && slot.edition_key === artifact.edition_key)
    // Resolve the exact existing policy through a published sibling's guarded bundle.
    const siblings = slots.filter((slot: any) => slot.work_key === snapshot.value!.snapshot.work.work_key && slot.latest_version_id)
    let matched: any = null
    if (option('--registration')) {
      const registration = JSON.parse(readFileSync(resolve(repo, option('--registration')!), 'utf8'))
      assert(registration.development_project_confirmed === true && (registration.rights_id || registration.rights_verified_from_version), 'Source-specific rights receipt required')
      assert(registration.source.identity_sha256 === artifact.binding.source_identity_sha256, 'Registered source differs')
      const registered = registration.policies.find((row: any) => row.edition_key === artifact.edition_key && row.target_sha256 === artifact.binding.target_sha256 && row.policy_sha256 === artifact.binding.policy_sha256)
      assert(registered, 'Registered production target differs')
      matched = candidates.find((slot: any) => slot.slot_id === registered.slot_id && slot.policy_id === registered.policy_id && slot.source_id === registration.source.source_id)
    }
    for (const sibling of siblings) {
      if (matched) break
      const bundle = must(await client.rpc('story_admin_get_bundle', { p_edition_version_id: sibling.latest_version_id }), 'Existing policy')
      if (bundle.source.identity_sha256 === artifact.binding.source_identity_sha256 && bundle.policy.policy_sha256 === artifact.binding.policy_sha256) {
        const production = bundle.policy.policy.production.find((item: any) => item.edition_key === artifact.edition_key)
        if (production && sha256Canonical(production) === artifact.binding.target_sha256) {
          matched = candidates.find((slot: any) => slot.policy_id === bundle.policy.id && slot.source_id === bundle.source.id)
          if (matched) break
        }
      }
    }
    assert(matched, 'No exact existing slot; no source or policy will be created')
    const result = must(await client.rpc('story_admin_submit_edition', { p_slot_id: matched.slot_id, p_artifact: artifact }), 'Submit edition')
    const row = Array.isArray(result) ? result[0] : result
    assert(row.edition_sha256 === checked.value!.edition_sha256, 'Stored edition hash mismatch')
    const bundle = must(await client.rpc('story_admin_get_bundle', { p_edition_version_id: row.edition_version_id }), 'Verify submission')
    assert(bundle.reviews.length === 0 && bundle.releases.length === 0, 'Unexpected review or release')
    const receipt = { development_project_confirmed: true, ...row, slot_id: matched.slot_id, rights_ok: bundle.rights_ok, units: artifact.units.length, content_review: 'NOT_RUN', witness: 'NOT_RUN', publication: 'NOT_RUN' }
    writeFileSync(resolve(folder, option('--receipt') ?? 'submission.json'), `${JSON.stringify(receipt, null, 2)}\n`, { flag: 'wx' })
    console.log(JSON.stringify(receipt))
  } finally { await client.auth.signOut({ scope: 'local' }) }
}
main().catch(error => { console.error({ message: error.message }); process.exitCode = 1 })
