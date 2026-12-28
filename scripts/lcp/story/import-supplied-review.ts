// scripts/lcp/story/import-supplied-review.ts
// Record user-supplied independent judgments unchanged; never author or approve a review.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { parseEnv } from 'node:util'
import { validateReview } from '../../../packages/library-pipeline/src/story/validate'

const arg = (key: string) => { const index = process.argv.indexOf(key); assert(index >= 0 && process.argv[index + 1], `${key} required`); return process.argv[index + 1]! }
const repo = resolve(__dirname, '../../..')
const rawBytes = readFileSync(resolve(arg('--review')))
const raw = JSON.parse(rawBytes.toString('utf8'))
const versionId = raw.edition_version_id ?? raw.edition_version_id_reviewed
assert(raw.edition_version_id === undefined || raw.edition_version_id_reviewed === undefined || raw.edition_version_id === raw.edition_version_id_reviewed, 'Conflicting supplied version IDs')
const task = JSON.parse(readFileSync(resolve(arg('--task')), 'utf8'))
const date = arg('--date')
assert(/^\d{4}-\d{2}-\d{2}$/.test(date), 'Review date required, no invented precise review time')
const review = {
  schema: 'lcp-story/review@1', review_id: `external-${createHash('sha256').update(rawBytes).digest('hex').slice(0, 20)}`,
  binding: task.binding, reviewer: raw.reviewer, provenance: raw.provenance,
  checks: raw.checks, issues: raw.issues, verdict: raw.verdict,
  ...(raw.recommendations === undefined ? {} : { recommendations: raw.recommendations }),
  ...(raw.method === undefined ? {} : { method: raw.method }),
  reviewed_at: `${date}T00:00:00+09:00`, review_time_precision: 'day',
  external_source_sha256: createHash('sha256').update(rawBytes).digest('hex'),
}
assert(['approve', 'changes_requested', 'hold', 'reject'].includes(raw.verdict), 'Unsupported supplied verdict')
assert(typeof versionId === 'string', 'Explicit supplied version required')
assert(raw.edition_sha256 === task.binding.edition_sha256 && raw.activities_sha256 === task.binding.activities_sha256, 'Supplied review binding mismatch')
const checked = validateReview(review, { edition_key: task.binding.edition_key, current_binding: task.binding, now: new Date() })
assert(checked.value, `Invalid supplied review envelope: ${checked.errors.map(error => error.code).join(',')}`)
for (const key of ['reviewer', 'provenance', 'checks', 'issues', 'verdict', 'recommendations', 'method'] as const) assert.deepEqual(checked.value.review[key], raw[key], `Supplied ${key} changed`)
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
    const login = must(await client.auth.signInWithPassword({ email: credentials.VFC_STORY_DEV_REVIEWER_EMAIL, password: credentials.VFC_STORY_DEV_REVIEWER_PASSWORD }), 'Normal reviewer account login')
    assert(login.user.id === credentials.VFC_STORY_DEV_REVIEWER_USER_ID, 'Technical recorder identity mismatch')
    const bundle = must(await client.rpc('story_admin_get_bundle', { p_edition_version_id: versionId }), 'Stored version')
    assert(bundle.version.edition_sha256 === raw.edition_sha256 && bundle.version.activities_sha256 === raw.activities_sha256, 'Stored version differs')
    assert(bundle.version.artifact.task_id === task.binding.task_id, 'Stored task differs')
    for (const key of ['source_sha256', 'source_identity_sha256', 'policy_sha256', 'target_sha256']) assert(bundle.version.artifact.binding[key] === task.binding[key], 'Stored source/policy binding differs')
    const response = must(await client.rpc('story_admin_submit_review', { p_edition_version_id: versionId, p_review: checked.value!.review }), 'Record unchanged external review')
    const stored = must(await client.rpc('story_admin_get_bundle', { p_edition_version_id: versionId }), 'Verify review')
    const exact = stored.reviews.find((row: any) => row.review.external_source_sha256 === review.external_source_sha256)
    assert(exact, 'Supplied review was not stored')
    if (raw.verdict !== 'approve') assert(exact.qualifies === false, 'Non-approval must not qualify for publication')
    for (const key of ['reviewer', 'provenance', 'checks', 'issues', 'verdict', 'recommendations', 'method']) assert.deepEqual(exact.review[key], raw[key], `Stored ${key} changed`)
    writeFileSync(resolve(arg('--out')), `${JSON.stringify(checked.value!.review, null, 2)}\n`, { flag: 'wx' })
    console.log(JSON.stringify({ edition_version_id: versionId, review: response, verdict: raw.verdict, qualifies: exact.qualifies, supplied_content_unchanged: true, publication: 'NOT_RUN', reviewed_time_precision: 'day' }))
  } finally { await client.auth.signOut({ scope: 'local' }) }
}
main().catch(error => { console.error({ message: error.message }); process.exitCode = 1 })
