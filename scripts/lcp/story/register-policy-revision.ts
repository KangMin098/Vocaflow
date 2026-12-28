// scripts/lcp/story/register-policy-revision.ts
// Add a policy revision for the exact source of an existing authenticated bundle.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { parseEnv } from 'node:util'
import { validateSnapshot, validatePolicy } from '../../../packages/library-pipeline/src/story/validate'
const arg = (key: string) => { const index = process.argv.indexOf(key); assert(index >= 0 && process.argv[index + 1], `${key} required`); return process.argv[index + 1]! }
const repo = resolve(__dirname, '../../..')
const folder = resolve(repo, arg('--work'))
const baseVersion = arg('--base-version')
assert(/^[0-9a-f-]{36}$/.test(baseVersion), 'Invalid base version')
assert(!existsSync(resolve(folder, 'registration.json')), 'Revision receipt already exists')
const source = validateSnapshot(JSON.parse(readFileSync(resolve(folder, 'source.snapshot.json'), 'utf8')), new Date())
assert(source.value, 'Invalid source snapshot')
const policy = JSON.parse(readFileSync(resolve(folder, 'policy.json'), 'utf8'))
const checked = validatePolicy(policy, source.value)
assert(checked.value, 'Invalid policy revision')
const requireWeb = createRequire(resolve(repo, 'apps/web/package.json'))
const { createClient } = requireWeb('@supabase/supabase-js')
const config = parseEnv(readFileSync('D:/workspace/projects/vocaflow/main/apps/web/.env.local', 'utf8'))
const credentials = parseEnv(readFileSync('D:/workspace/projects/vocaflow/main/.env.lcp-story-dev-e2e.local', 'utf8'))
assert(new URL(config.NEXT_PUBLIC_SUPABASE_URL!).hostname === 'jajenrevcbmrpaliomxv.supabase.co', 'Development project mismatch')
assert(credentials.VFC_STORY_DEV_COHORT === 'lcp-story-dev-e2e-20261026-01', 'Development cohort mismatch')
const client = createClient(config.NEXT_PUBLIC_SUPABASE_URL, config.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
const must = (result: any, label: string) => { if (result.error) throw Error(`${label}: ${result.error.code ?? 'failed'}`); return result.data }
async function main() {
  try {
    const login = must(await client.auth.signInWithPassword({ email: credentials.VFC_STORY_DEV_PRODUCER_EMAIL, password: credentials.VFC_STORY_DEV_PRODUCER_PASSWORD }), 'Normal producer login')
    assert(login.user.id === credentials.VFC_STORY_DEV_PRODUCER_USER_ID, 'Producer identity differs')
    const bundle = must(await client.rpc('story_admin_get_bundle', { p_edition_version_id: baseVersion }), 'Exact base bundle')
    assert(bundle.rights_ok === true, 'Source rights not confirmed')
    assert(bundle.source.identity_sha256 === source.value!.identity_sha256 && bundle.source.text_sha256 === source.value!.sha256, 'Revision is for a different source')
    const policies = must(await client.rpc('story_admin_register_policy', { p_source_id: bundle.source.id, p_policy: policy }), 'Add policy revision')
    assert(policies.every((row: any) => row.policy_sha256 === checked.value!.policy_sha256), 'Stored revision hash differs')
    const receipt = { development_project_confirmed: true, source: { source_id: bundle.source.id, identity_sha256: bundle.source.identity_sha256, text_sha256: bundle.source.text_sha256, created: false }, policies, rights_verified_from_version: baseVersion, content_review: 'NOT_RUN', publication: 'NOT_RUN' }
    writeFileSync(resolve(folder, 'registration.json'), `${JSON.stringify(receipt, null, 2)}\n`, { flag: 'wx' })
    console.log(JSON.stringify(receipt))
  } finally { await client.auth.signOut({ scope: 'local' }) }
}
main().catch(error => { console.error({ message: error.message }); process.exitCode = 1 })
