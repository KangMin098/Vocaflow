// scripts/db/lcp-story-redesign/verify-isolated.ts
// PGlite isolated regression only. No environment, credentials or remote DB.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'

const repo = resolve(__dirname, '../../..')
const requireWeb = createRequire(resolve(repo, 'apps/web/package.json'))
const { PGlite } = requireWeb('@electric-sql/pglite')
const db = new PGlite()
const read = (path: string) => readFileSync(resolve(repo, path), 'utf8')
const fixture = (name: string) => JSON.parse(read(`packages/library-pipeline/src/story/fixtures/gull-rock.${name}.json`))
const ids = {
  producer: '00000000-0000-4000-8000-000000000001',
  reviewer: '00000000-0000-4000-8000-000000000002',
  learner: '00000000-0000-4000-8000-000000000003',
  suspended: '00000000-0000-4000-8000-000000000004',
}
const results: string[] = []
const q = async (sql: string, params: unknown[] = []) => (await db.query(sql, params)).rows
const one = async (sql: string, params: unknown[] = []) => (await q(sql, params))[0]
async function actor(role: string, id: string | null, sql: string, params: unknown[] = []) {
  await q("select set_config('request.jwt.claims',$1,false),set_config('request.jwt.claim.sub',$2,false),set_config('request.jwt.claim.role',$3,false)",
    [JSON.stringify({ role, ...(id ? { sub: id } : {}) }), id ?? '', role])
  await db.exec(`set role ${role}`)
  try { return await q(sql, params) } finally {
    await db.exec('reset role')
    await q("select set_config('request.jwt.claims','',false),set_config('request.jwt.claim.sub','',false),set_config('request.jwt.claim.role','',false)")
  }
}
const staff = (id: string, sql: string, params: unknown[] = []) => actor('authenticated', id, sql, params)
const anon = (sql: string, params: unknown[] = []) => actor('anon', null, sql, params)
const json = (v: unknown) => JSON.stringify(v)
async function check(name: string, fn: () => Promise<void>) { await fn(); results.push(name) }
async function denied(fn: () => Promise<unknown>, pattern: RegExp) { await assert.rejects(fn, pattern) }

async function main() {
try {
  await db.exec(`
    create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
    grant usage on schema public to anon,authenticated,service_role;
    alter default privileges in schema public grant execute on functions to anon,authenticated,service_role;
    create schema auth; grant usage on schema auth to anon,authenticated,service_role;
    create function auth.uid()returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    create table public.user_profiles(user_id uuid primary key,role text,status text);
    create table public.library_books(id uuid primary key,source text,source_id text,status text);
    create table public.funnel_events(event text,meta jsonb);
    insert into public.user_profiles values
      ('${ids.producer}','curator','active'),('${ids.reviewer}','admin','active'),
      ('${ids.learner}','user','active'),('${ids.suspended}','user','suspended');
  `)
  await db.exec(`begin;${read('supabase/migrations/20261025094450_lcp_story_s3_schema.sql')}commit;`)
  const source = fixture('snapshot')
  source.synthetic = false
  source.snapshot_id = 'isolated-reader-discovery'
  source.edition.source_kind = 'external_file'
  source.rights = [{ asset: 'source_text', status: 'claimed_by_source', basis: 'isolated synthetic fixture only', evidence_ref: 'test-only', checked_by: null, checked_at: null }]
  const registered = (await staff(ids.producer, 'select * from public.story_admin_register_source($1)', [json(source)]))[0]
  await staff(ids.reviewer, "select public.story_admin_record_rights($1,'source_text','confirmed','isolated fixture','test-only')", [registered.source_id])
  const slots = await staff(ids.producer, 'select * from public.story_admin_register_policy($1,$2)', [registered.source_id, json(fixture('policy'))])
  const slot = slots.find((s: any) => s.edition_key === 'story-b1')!
  const art = fixture('story-b1.edition.out')
  art.produced_by = {agent:'codex',session_id:'isolated-producer-fixture',provenance:'ai_generated'}
  art.binding = { source_sha256: registered.text_sha256, source_identity_sha256: registered.identity_sha256, policy_sha256: slot.policy_sha256, target_sha256: slot.target_sha256 }
  const version = (await staff(ids.producer, 'select * from public.story_admin_submit_edition($1,$2)', [slot.slot_id, json(art)]))[0]
  const checks = (await one('select story.required_checks($1) checks', [json(art)])).checks
  const review = {
    schema: 'lcp-story/review@1', review_id: 'isolated-review',
    binding: { task_id: art.task_id, edition_key: art.edition_key, ...art.binding, edition_sha256: version.edition_sha256, activities_sha256: version.activities_sha256 },
    reviewer: { kind: 'ai_model', agent: 'codex', session_id: 'isolated-independent-fixture', role: 'synthetic SQL test only' },
    provenance: 'ai_review', checks: checks.map((check: string) => ({ check, verdict: 'pass', note: 'synthetic test only' })),
    issues: [], verdict: 'approve', reviewed_at: '2026-11-16T00:00:00Z',
  }
  await staff(ids.reviewer, 'select * from public.story_admin_submit_review($1,$2)', [version.edition_version_id, json(review)])
  const binding = await one('select story.attestation_binding($1)b,story.current_validator()v,now()::text stamp', [version.edition_version_id])
  const attestation = { schema: 'lcp-story/validation-attestation@1', validator: binding.v,
    checks: { snapshot: 'valid', policy: 'valid', edition: 'valid', reviews: 'valid' }, validated_at: new Date(binding.stamp).toISOString(), binding: binding.b }
  await actor('service_role', null, 'select * from public.story_service_attest_validation($1,$2)', [version.edition_version_id, json(attestation)])
  const release = (await staff(ids.reviewer, 'select * from public.story_admin_publish($1)', [version.edition_version_id]))[0]
  const key = release.release_key
  const before = await one(`select md5(string_agg(t::text,''order by t::text))fingerprint from(
    select 'release'kind,to_jsonb(r)r from story.releases r union all select 'review',to_jsonb(r)from story.reviews r
    union all select 'attest',to_jsonb(r)from story.validation_attestations r)t`)
  await db.exec(`begin;${read('supabase/migrations/20261116132700_lcp_story_reader_discovery.sql')}commit;`)
  await db.exec(`begin;${read('supabase/migrations/20261116132856_lcp_story_measurement_decimal.sql')}commit;`)
  await db.exec(`begin;${read('supabase/migrations/20261116133152_lcp_story_source_alignment.sql')}commit;`)
  await check('existing release/review/attestation preserved', async () => {
    assert.deepEqual(await one(`select md5(string_agg(t::text,''order by t::text))fingerprint from(
      select 'release'kind,to_jsonb(r)r from story.releases r union all select 'review',to_jsonb(r)from story.reviews r
      union all select 'attest',to_jsonb(r)from story.validation_attestations r)t`), before)
  })
  await check('anonymous first unit only; no answers or other unit bodies', async () => {
    const preview = (await anon('select public.story_preview_unit($1,0)p', [key]))[0].p
    assert.equal(preview.body.unit_text, art.units[0].text)
    assert.equal(preview.context.progress, null)
    assert.equal(preview.context.toc.length, art.units.length)
    assert(!json(preview).includes(art.units[1].text))
    assert(!json(preview).includes('correct'))
    for (const index of [1, 2, -1, null]) await denied(() => anon('select public.story_preview_unit($1,$2)', [key, index]), /story:auth_required/)
    await denied(() => anon('select * from public.story_read_unit($1,0)', [key]), /permission denied/)
  })
  await check('anonymous catalog and ranges contain no bodies or answer key', async () => {
    const rows = (await anon('select public.story_discovery()d'))[0].d
    assert.equal(rows.length, 1)
    assert(rows[0].total_words > 0)
    const extras = (await anon('select public.story_release_extras($1)e', [key]))[0].e
    assert.equal(extras.source_text_sha256,registered.text_sha256)
    assert.equal(extras.units.length, art.units.length)
    assert(!json(extras).includes(art.units[0].text))
    assert(!json(extras).includes('correct'))
  })
  await check('source/edition/release-body tampering fails closed (rolled-back isolated fixtures)', async () => {
    for(const mutation of [
      {sql:"update story.sources set body=body||' changed' where id=$1",id:registered.source_id},
      {sql:"update story.edition_versions set artifact=jsonb_set(artifact,'{title}','\"tampered\"')where id=$1",id:version.edition_version_id},
      {sql:"update story.release_units set body=body||' changed' where release_id=(select id from story.releases where release_key=$1)and unit_index=0",id:key},
    ]) {
      await db.exec('begin;set local session_replication_role=replica;')
      try {
        await q(mutation.sql,[mutation.id])
        await db.exec('set local role anon;')
        await denied(()=>q('select public.story_preview_unit($1,0)',[key]),/story:reader_context_mismatch/)
      } finally { await db.exec('rollback') }
    }
  })
  await check('suspended account and nonstaff access denied', async () => {
    await denied(() => staff(ids.suspended, 'select public.story_preview_unit($1,0)', [key]), /story:account_blocked/)
    await denied(() => staff(ids.learner, 'select public.story_admin_series()'), /story:staff_required/)
    await denied(() => anon('select public.story_admin_series()'), /permission denied/)
    await denied(() => anon('select * from story.measurement_reports'), /permission denied/)
  })
  await check('series stores append-only revisions; repeat is idempotent', async () => {
    for (let i = 0; i < 2; i++) await staff(ids.producer, 'select public.story_admin_set_series($1,$2,$3,$4)', ['fixture-series', 'Fixture Series', key, 0])
    assert.equal((await one('select count(*)::int n from story.series_arrangements')).n, 1)
    await staff(ids.producer, 'select public.story_admin_set_series($1,$2,$3,$4)', ['fixture-series', 'Fixture Series', key, 1])
    assert.equal((await one('select count(*)::int n from story.series_arrangements')).n, 2)
    const series = (await staff(ids.producer, 'select public.story_admin_series()s'))[0].s
    assert.equal(series[0].entries[0].position, 1)
    const rows = (await anon('select public.story_discovery()d'))[0].d
    assert.equal(rows[0].series_key, 'fixture-series')
  })
  await check('measurement must bind actual edition hash; append-only/idempotent', async () => {
    const report = { schema: 'lcp-story/measurement@1', basis: 'dictionary_measurement', edition_sha256: version.edition_sha256,
      totals: {words:100,sentences:6,mean_sentence_words:16.67},coverage:{within_range_ratio:0.8571} }
    await denied(() => staff(ids.producer, 'select public.story_admin_store_measurement($1,$2)', [version.edition_version_id, json({ ...report, edition_sha256: '0'.repeat(64) })]), /story:measurement_invalid/)
    for (let i = 0; i < 2; i++) await staff(ids.producer, 'select public.story_admin_store_measurement($1,$2)', [version.edition_version_id, json(report)])
    assert.equal((await one('select count(*)::int n from story.measurement_reports')).n, 1)
    assert.deepEqual((await staff(ids.producer, 'select public.story_admin_measurement($1)m', [version.edition_version_id]))[0].m, report)
  })
  await check('new edition requires reader profile; identical legacy resubmit preserved', async () => {
    const legacy = (await staff(ids.producer, 'select * from public.story_admin_submit_edition($1,$2)', [slot.slot_id, json(art)]))[0]
    assert.equal(legacy.created, false)
    const updated = { ...art, title: `${art.title} revised` }
    await denied(() => staff(ids.producer, 'select * from public.story_admin_submit_edition($1,$2)', [slot.slot_id, json(updated)]), /story:reader_review_profile_required/)
    const next = { ...updated, review_profile: 'reader-interest-v1' }
    const inserted = (await staff(ids.producer, 'select * from public.story_admin_submit_edition($1,$2)', [slot.slot_id, json(next)]))[0]
    assert.equal(inserted.created, true)
    const required = (await one('select story.required_checks($1)c', [json(next)])).c
    assert.equal(required.length, checks.length + 4)
    const oldReviewForNew = {...review,review_id:'missing-reader-checks',binding:{...review.binding,
      edition_sha256:inserted.edition_sha256,activities_sha256:inserted.activities_sha256}}
    const reviewed=(await staff(ids.reviewer,'select * from public.story_admin_submit_review($1,$2)',[inserted.edition_version_id,json(oldReviewForNew)]))[0]
    assert.equal(reviewed.qualifies,false)
  })
  await check('reading totals count explicit unit completions only', async () => {
    assert.deepEqual((await staff(ids.learner, 'select public.story_reading_totals()t'))[0].t, { completed_stories: 0, read_words: 0 })
    await staff(ids.learner, 'select * from public.story_record_position($1,1)', [key])
    assert.equal((await staff(ids.learner, 'select public.story_reading_totals()t'))[0].t.read_words, 0)
    await staff(ids.learner, 'select * from public.story_complete_unit($1,0)', [key])
    const expected = (art.units[0].text.match(/[A-Za-z][A-Za-z'’-]*/g) ?? []).length
    assert.equal((await staff(ids.learner, 'select public.story_reading_totals()t'))[0].t.read_words, expected)
    for (let i = 1; i < art.units.length; i++) await staff(ids.learner, 'select * from public.story_complete_unit($1,$2)', [key, i])
    assert.equal((await staff(ids.learner, 'select public.story_reading_totals()t'))[0].t.completed_stories, 1)
    assert.deepEqual((await staff(ids.reviewer, 'select public.story_reading_totals()t'))[0].t, { completed_stories: 0, read_words: 0 })
  })
  await check('rights hold closes anonymous preview and discovery', async () => {
    await staff(ids.reviewer, "select public.story_admin_record_rights($1,'source_text','hold','isolated hold',null)", [registered.source_id])
    await denied(() => anon('select public.story_preview_unit($1,0)', [key]), /story:release_unavailable/)
    assert.deepEqual((await anon('select public.story_discovery()d'))[0].d, [])
    await staff(ids.reviewer, "select public.story_admin_record_rights($1,'source_text','confirmed','isolated fixture','test-only')", [registered.source_id])
  })
  await check('withdrawal closes preview, preserves reading totals', async () => {
    await staff(ids.reviewer, "select * from public.story_admin_withdraw($1,'isolated withdrawal')", [key])
    await denied(() => anon('select public.story_preview_unit($1,0)', [key]), /story:release_unavailable/)
    assert.equal((await staff(ids.learner, 'select public.story_reading_totals()t'))[0].t.completed_stories, 1)
  })
  await check('event props reject unlisted strings and JSON null', async () => {
    await db.exec(`insert into public.funnel_events values('story_reader_action','{"work":"blue_carbuncle","edition":"easy-b1"}'),('story_reader_action','{}')`)
    await denied(() => db.exec(`insert into public.funnel_events values('story_reader_action','{"work":"free-string"}')`), /check constraint/)
    await denied(() => db.exec(`insert into public.funnel_events values('story_reader_action','{"work":null}')`), /check constraint/)
  })
  console.log(JSON.stringify({ passed: results.length, failed: 0, checks: results, not_run: ['real PostgREST/Auth and browser (root session)'] }, null, 2))
} finally { await db.close() }
}
main().catch(error => { console.error({message:error.message,detail:error.detail,where:error.where}); process.exitCode = 1 })
