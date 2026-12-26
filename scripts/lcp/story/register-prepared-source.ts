// scripts/lcp/story/register-prepared-source.ts
// Register a fixed, source-specific rights dossier through existing dev staff RPCs.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { parseEnv } from 'node:util'
import { validateSnapshot, validatePolicy } from '../../../packages/library-pipeline/src/story/validate'

const arg = (key: string) => { const index = process.argv.indexOf(key); assert(index >= 0 && process.argv[index + 1], `${key} required`); return process.argv[index + 1]! }
const repo = resolve(__dirname, '../../..')
const folder = resolve(repo, arg('--work'))
const dossierPath = resolve(repo, arg('--dossier'))
const source = JSON.parse(readFileSync(resolve(folder, 'source.snapshot.json'), 'utf8'))
const policy = JSON.parse(readFileSync(resolve(folder, 'policy.json'), 'utf8'))
const now = new Date()
const checked = validateSnapshot(source, now)
assert(checked.value && !source.synthetic, 'A valid real source is required')
const pol = validatePolicy(policy, checked.value)
assert(pol.value, 'Invalid source policy')
const dossier = readFileSync(dossierPath)
assert(source.work.author === 'Arthur Conan Doyle' && source.work.original_language === 'en' && source.edition.text_language === 'en' && source.edition.translator === null, 'This rights recorder is limited to Doyle original English text')
assert(dossier.toString('utf8').includes(checked.value.identity_sha256), 'Dossier is not bound to this exact source')
const dossierSha = createHash('sha256').update(dossier).digest('hex')
const receiptPath = resolve(folder, 'registration.json')
assert(!existsSync(receiptPath), 'Registration receipt already exists; inspect it before repeating rights entry')
if (!process.argv.includes('--commit')) { console.log(JSON.stringify({ prepared: true, work_key: source.work.work_key, source_identity_sha256: checked.value.identity_sha256, dossier_sha256: dossierSha })); process.exit(0) }
const requireWeb = createRequire(resolve(repo, 'apps/web/package.json'))
const { createClient } = requireWeb('@supabase/supabase-js')
const config = parseEnv(readFileSync('D:/workspace/projects/vocaflow/main/apps/web/.env.local', 'utf8'))
const credentials = parseEnv(readFileSync('D:/workspace/projects/vocaflow/main/.env.lcp-story-dev-e2e.local', 'utf8'))
assert(new URL(config.NEXT_PUBLIC_SUPABASE_URL!).hostname === 'jajenrevcbmrpaliomxv.supabase.co', 'Development project mismatch')
assert(credentials.VFC_STORY_DEV_COHORT === 'lcp-story-dev-e2e-20261026-01', 'Development cohort mismatch')
const client = createClient(config.NEXT_PUBLIC_SUPABASE_URL, config.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
const must = (result: any, label: string) => { if (result.error) throw Error(`${label}: ${result.error.code ?? 'failed'}`); return result.data }
const first = (data: any) => Array.isArray(data) ? data[0] : data
async function login(prefix: string) {
  const result = must(await client.auth.signInWithPassword({ email: credentials[`${prefix}_EMAIL`], password: credentials[`${prefix}_PASSWORD`] }), 'Normal staff login')
  assert(result.user.id === credentials[`${prefix}_USER_ID`], 'Staff identity mismatch')
}
async function main() {
  try {
    await login('VFC_STORY_DEV_PRODUCER')
    const registeredSource = first(must(await client.rpc('story_admin_register_source', { p_snapshot: source }), 'Register source'))
    assert(registeredSource.identity_sha256 === checked.value!.identity_sha256 && registeredSource.text_sha256 === checked.value!.sha256, 'Source hashes differ')
    const registeredPolicy = must(await client.rpc('story_admin_register_policy', { p_source_id: registeredSource.source_id, p_policy: policy }), 'Register policy')
    assert(registeredPolicy.every((row: any) => row.policy_sha256 === pol.value!.policy_sha256), 'Policy hashes differ')
    await client.auth.signOut({ scope: 'local' })
    await login('VFC_STORY_DEV_REVIEWER')
    const basis = `User authorization 2026-11-16 for this fixed source, technically recorded by AI dev admin; source-specific dossier SHA256 ${dossierSha}. Arthur Conan Doyle died 1930-07-07; original English text term and fixed Standard Ebooks CC0 textual contribution assessed separately. English text/adaptation only; no translation, image, audio, font or trademark license asserted. No content review approval.`
    const rights = must(await client.rpc('story_admin_record_rights', { p_source_id: registeredSource.source_id, p_asset: 'source_text', p_status: 'confirmed', p_basis: basis, p_evidence_ref: `${arg('--dossier')}#sha256=${dossierSha};source_identity=${checked.value!.identity_sha256}` }), 'Record source-specific rights')
    const receipt = { development_project_confirmed: true, source: registeredSource, policies: registeredPolicy, rights_id: rights, dossier_sha256: dossierSha, content_review: 'NOT_RUN', publication: 'NOT_RUN' }
    writeFileSync(receiptPath, `${JSON.stringify(receipt, null, 2)}\n`, { flag: 'wx' })
    console.log(JSON.stringify(receipt))
  } finally { await client.auth.signOut({ scope: 'local' }) }
}
main().catch(error => { console.error({ message: error.message }); process.exitCode = 1 })
