// scripts/db/lcp-story-inherited-illustrations/verify-isolated.ts
// pnpm exec tsx scripts/db/lcp-story-inherited-illustrations/verify-isolated.ts
// In-memory PGlite only. No credentials, environment files or remote services.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
const repo = resolve(__dirname, '../../..')
const requireWeb = createRequire(resolve(repo, 'apps/web/package.json'))
const { PGlite } = requireWeb('@electric-sql/pglite')
const db = new PGlite()
const read = (path: string) => readFileSync(resolve(repo, path), 'utf8').replaceAll('\r\n', '\n')
const fixture = (name: string) =>
  JSON.parse(read(`packages/library-pipeline/src/story/fixtures/gull-rock.${name}.json`))
const ids = {
  producer: '00000000-0000-4000-8000-000000000001',
  reviewer: '00000000-0000-4000-8000-000000000002',
  learner: '00000000-0000-4000-8000-000000000003',
  suspended: '00000000-0000-4000-8000-000000000004',
}
const q = async (sql: string, params: unknown[] = []) => (await db.query(sql, params)).rows
const one = async (sql: string, params: unknown[] = []) => (await q(sql, params))[0]
async function actor(role: string, id: string | null, sql: string, params: unknown[] = []) {
  await q(
    "select set_config('request.jwt.claims',$1,false),set_config('request.jwt.claim.sub',$2,false),set_config('request.jwt.claim.role',$3,false)",
    [JSON.stringify({ role, ...(id ? { sub: id } : {}) }), id ?? '', role]
  )
  await db.exec(`set role ${role}`)
  try {
    return await q(sql, params)
  } finally {
    // A denied statement inside a savepoint needs ROLLBACK TO before role cleanup.
    try {
      await db.exec('reset role')
    } catch (e) {
      if ((e as { code?: string }).code !== '25P02') throw e
      await db.exec('rollback to packet; reset role')
    }
    await q(
      "select set_config('request.jwt.claims','',false),set_config('request.jwt.claim.sub','',false),set_config('request.jwt.claim.role','',false)"
    )
  }
}
const staff = (id: string, sql: string, params: unknown[] = []) =>
  actor('authenticated', id, sql, params)
const anon = (sql: string, params: unknown[] = []) => actor('anon', null, sql, params)
const json = (v: unknown) => JSON.stringify(v)
async function denied(fn: () => Promise<unknown>, pattern: RegExp) {
  await assert.rejects(fn, pattern)
}

async function main() {
  let stage = 'boot'
  try {
    await db.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
grant usage on schema public to anon,authenticated,service_role;
alter default privileges in schema public grant execute on functions to anon,authenticated,service_role;
create schema auth; grant usage on schema auth to anon,authenticated,service_role;
create function auth.uid()returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
create table public.user_profiles(user_id uuid primary key,role text,status text);
create table public.library_books(id uuid primary key,source text,source_id text,status text,copyright_safe_in_kr boolean,published_at timestamptz);
create table public.funnel_events(event text constraint funnel_events_event_check check(event in (\'test\')),meta jsonb);`)
    const beforeFunctions = () =>
      q(`select p.oid, p.proowner, p.proacl::text, pg_get_functiondef(p.oid) as definition
  from pg_proc p join pg_namespace ns on ns.oid=p.pronamespace
  where (ns.nspname='story' or (ns.nspname='public' and p.proname like 'story_%'))
    and p.proname <> 'edition_rights_ok' order by p.oid`)
    let baseline: unknown[] = []
    const captionRollback = read('scripts/db/lcp-story-inherited-illustrations/rollback-caption.sql')
    const slotChecks = () =>
      q(`select conname, convalidated, pg_get_constraintdef(oid) as definition
           from pg_constraint where conrelid='story.edition_slots'::regclass and contype='c'
           order by conname`)
    let beforeCaption: unknown[] = []
    let beforeCaptionChecks: unknown[] = []
    for (const f of [
      '20261025094450_lcp_story_s3_schema',
      '20261025143031_lcp_story_s5_reader_context',
      '20261026110732_lcp_story_u1_guidance',
      '20261026235109_lcp_story_w2_context_notes',
      '20261029030948_story_unit_activity',
      '20261116132700_lcp_story_reader_discovery',
      '20261116132856_lcp_story_measurement_decimal',
      '20261116133152_lcp_story_source_alignment',
      '20261117095308_story_unit_reading_supports',
      '20261120230437_lcp_story_discovery_cached_words',
      '20261129040000_story_caption_illustration_reader',
      '20261220160000_story_inherited_illustrations',
    ]) {
      stage = f
      if (f.startsWith('20261129')) {
        beforeCaption = await beforeFunctions()
        beforeCaptionChecks = await slotChecks()
      }
      if (f.startsWith('20261220')) baseline = await beforeFunctions()
      await db.exec('begin;' + read('supabase/migrations/' + f + '.sql') + 'commit;')
    }
    stage = 'unit lookup'
    const beforeLookup = await beforeFunctions()
    const lookup = read('supabase/migrations/20261220190000_story_reader_unit_lookup.sql')
    await db.exec('begin;' + lookup + 'commit;')
    await db.exec('begin')
    await denied(() => db.exec(lookup), /unit_lookup_definition_drift/)
    await db.exec('rollback')
    stage = 'verify'
    console.log('compiled')
    await db.exec(`    insert into public.user_profiles values
      ('${ids.producer}','curator','active'),('${ids.reviewer}','admin','active'),
      ('${ids.learner}','user','active'),('${ids.suspended}','user','suspended');
  `)

    await db.exec(
      "insert into public.library_books values ('" +
        ids.learner +
        "','standard_ebooks','sample','published',true,now())"
    )
    const source = fixture('snapshot')
    source.synthetic = false
    source.snapshot_id = 'isolated-reader-discovery'
    Object.assign(source.edition, {
      source_kind: 'library_book',
      library_book_id: ids.learner,
      source: 'standard_ebooks',
      source_id: 'sample',
    })
    source.rights = [
      {
        asset: 'source_text',
        status: 'claimed_by_source',
        basis: 'isolated synthetic fixture only',
        evidence_ref: 'test-only',
        checked_by: null,
        checked_at: null,
      },
    ]
    const registered = (
      await staff(ids.producer, 'select * from public.story_admin_register_source($1)', [
        json(source),
      ])
    )[0]
    await staff(
      ids.reviewer,
      "select public.story_admin_record_rights($1,'source_text','confirmed','isolated fixture','test-only')",
      [registered.source_id]
    )
    const slots = await staff(
      ids.producer,
      'select * from public.story_admin_register_policy($1,$2)',
      [registered.source_id, json(fixture('policy'))]
    )
    const slot = slots.find((s: any) => s.edition_key === 'story-b1')!
    const art = fixture('story-b1.edition.out')
    art.review_profile = 'reader-interest-v1'
    art.produced_by = {
      agent: 'codex',
      session_id: 'isolated-producer-fixture',
      provenance: 'ai_generated',
    }
    art.binding = {
      source_sha256: registered.text_sha256,
      source_identity_sha256: registered.identity_sha256,
      policy_sha256: slot.policy_sha256,
      target_sha256: slot.target_sha256,
    }
    const src = registered.source_id
    const submit = async (a: unknown) =>
      (
        await staff(ids.producer, 'select * from public.story_admin_submit_edition($1,$2)', [
          slot.slot_id,
          json(a),
        ])
      )[0].edition_version_id
    const bundle = async (id: string) =>
      (await staff(ids.reviewer, 'select public.story_admin_get_bundle($1) x', [id]))[0].x
    const plain = await submit(art)
    const hash = 'a'.repeat(64),
      asset = {
        kind: 'illustration',
        asset_id: 'test',
        origin: 'newly_produced',
        alignment: 'verified',
        rights_status: 'confirmed',
        rights_evidence_ref: 'fixture',
        unit_ids: [art.units[0].unit_id],
        illustration: {
          url: '/reading-illustrations/' + hash + '.webp',
          sha256: hash,
          alt_ko: '등대',
          width: 720,
          height: 1080,
          role: 'scene',
          after_paragraph: 0,
          character_ids: [],
          stage: 'test',
        },
      }
    art.assets = [asset]
    const fresh = await submit(art)
    asset.origin = 'inherited_from_source'
    const validate = async (a: unknown) =>
      one('select story.require_publishable_illustrations($1)', [json(a)])
    await validate(art)
    await validate({ ...art, assets: [] })
    for (const units of [[], [...art.units, art.units[0]], [{ ...art.units[0], text: null }]]) {
      await denied(() => validate({ ...art, units }), /asset_position_invalid/)
    }
    await denied(
      () => validate({ ...art, assets: [{ ...asset, unit_ids: [...asset.unit_ids, 'missing'] }] }),
      /asset_position_invalid/
    )
    for (const bad of [
      { origin: 'other' },
      { kind: 'audio' },
      { rights_status: 'hold' },
      { alignment: 'unverified' },
      { rights_evidence_ref: ' ' },
      { rights_evidence_ref: '\t' },
      { rights_evidence_ref: 42 },
      { illustration: { ...asset.illustration, url: '/bad.webp' } },
      { illustration: { ...asset.illustration, after_paragraph: 999 } },
    ]) {
      await denied(
        () => validate({ ...art, assets: [{ ...asset, ...bad }] }),
        /assets_not_supported|asset_position_invalid/
      )
    }
    const external = {
      ...source,
      snapshot_id: 'external-draft-test',
      edition: { ...source.edition, source_kind: 'external_file', library_book_id: null },
    }
    const reg2 = (
      await staff(ids.producer, 'select * from public.story_admin_register_source($1)', [
        json(external),
      ])
    )[0]
    const slot2 = (
      await staff(ids.producer, 'select * from public.story_admin_register_policy($1,$2)', [
        reg2.source_id,
        json(fixture('policy')),
      ])
    ).find((s: { edition_key: string }) => s.edition_key === 'story-b1')
    await denied(
      () =>
        staff(ids.producer, 'select * from public.story_admin_submit_edition($1,$2)', [
          slot2.slot_id,
          json({
            ...art,
            binding: { ...art.binding, source_identity_sha256: reg2.identity_sha256 },
          }),
        ]),
      /inherited_illustration_requires_library_book/
    )
    for (const role of ['authenticated', 'anon', 'service_role'])
      assert.equal(
        (
          await one(
            "select has_function_privilege($1,'story.edition_rights_ok(uuid,uuid)','execute') ok",
            [role]
          )
        ).ok,
        false
      )
    const version = (
      await staff(ids.producer, 'select * from public.story_admin_submit_edition($1,$2)', [
        slot.slot_id,
        json(art),
      ])
    )[0]
    // An existing draft must block rollout before any DDL, even without a witness yet.
    await db.exec('begin')
    await denied(
      () => db.exec(read('supabase/migrations/20261220160000_story_inherited_illustrations.sql')),
      /existing_inherited_illustrations_require_revalidation/
    )
    await db.exec('rollback')
    const checks = (await one('select story.required_checks($1) checks', [json(art)])).checks
    const review = {
      schema: 'lcp-story/review@1',
      review_id: 'isolated-review',
      binding: {
        task_id: art.task_id,
        edition_key: art.edition_key,
        ...art.binding,
        edition_sha256: version.edition_sha256,
        activities_sha256: version.activities_sha256,
      },
      reviewer: {
        kind: 'ai_model',
        agent: 'codex',
        session_id: 'isolated-independent-fixture',
        role: 'synthetic SQL test only',
      },
      provenance: 'ai_review',
      checks: checks.map((check: string) => ({
        check,
        verdict: 'pass',
        note: 'synthetic test only',
      })),
      issues: [],
      verdict: 'approve',
      reviewed_at: '2026-11-16T00:00:00Z',
    }
    await staff(ids.reviewer, 'select * from public.story_admin_submit_review($1,$2)', [
      version.edition_version_id,
      json(review),
    ])
    const binding = await one(
      'select story.attestation_binding($1)b,story.current_validator()v,now()::text stamp',
      [version.edition_version_id]
    )
    const attestation = {
      schema: 'lcp-story/validation-attestation@1',
      validator: binding.v,
      checks: { snapshot: 'valid', policy: 'valid', edition: 'valid', reviews: 'valid' },
      validated_at: new Date(binding.stamp).toISOString(),
      binding: binding.b,
    }
    await actor(
      'service_role',
      null,
      'select * from public.story_service_attest_validation($1,$2)',
      [version.edition_version_id, json(attestation)]
    )
    const id = version.edition_version_id
    const rights = async (status: string) =>
      staff(
        ids.reviewer,
        "select public.story_admin_record_rights($1,'illustration',$2,'fixture','fixture')",
        [src, status]
      )
    assert.equal((await bundle(id)).rights_ok, false)
    await denied(
      () => staff(ids.reviewer, 'select * from public.story_admin_publish($1)', [id]),
      /rights_unconfirmed/
    )
    await rights('confirmed')
    await db.exec('update public.library_books set copyright_safe_in_kr=false')
    await denied(
      () => staff(ids.reviewer, 'select * from public.story_admin_publish($1)', [id]),
      /rights_unconfirmed/
    )
    await db.exec('update public.library_books set copyright_safe_in_kr=true')
    assert.equal((await bundle(id)).rights_ok, true)
    const release = (
      await staff(ids.reviewer, 'select * from public.story_admin_publish($1)', [
        version.edition_version_id,
      ])
    )[0]
    const key = release.release_key

    const media = async () => anon('select public.story_unit_media($1,0) m', [key])
    stage = 'reader fingerprints'
    const discovery = () => anon('select public.story_discovery() as shelf')
    const beforeShelf = await discovery()
    const beforeMedia = await media()
    const packetSQL = read('supabase/migrations/20261220220000_story_reader_unit_packet.sql')
    const packetUndo = read('scripts/db/lcp-story-inherited-illustrations/rollback-unit-packet.sql')
    const packet = (uid: string) => staff(uid, 'select public.story_reader_unit_packet($1,0) p', [key])
    const fast = read('supabase/migrations/20261220210000_story_reader_fingerprints.sql')
    const undoFast = read('scripts/db/lcp-story-inherited-illustrations/rollback-fingerprints.sql')
    await db.exec('begin;' + fast)
    assert.deepEqual(await discovery(), beforeShelf)
    assert.deepEqual(await media(), beforeMedia)
    assert.equal((await one(`select bool_and(
      story.reader_edition_sha(ev.id,ev.artifact-'activities')=ev.edition_sha256
      and story.reader_edition_sha(ev.id,ev.artifact-'activities'-'units')<>ev.edition_sha256
      and fp.inherited is true) ok
      from story.edition_versions ev join story.reader_fingerprints fp on fp.version_id=ev.id
      where ev.id=$1`, [version.edition_version_id])).ok, true)
    for (const role of ['anon','authenticated','service_role']) {
      assert.equal((await one("select has_table_privilege($1,'story.reader_fingerprints','select') ok", [role])).ok, false)
    }
    await db.exec('savepoint undo_fast;' + undoFast)
    assert.deepEqual(await discovery(), beforeShelf)
    assert.deepEqual(await media(), beforeMedia)
    await db.exec('rollback to undo_fast')
    const later = await submit({ ...art, assets: [{ ...asset, rights_evidence_ref: 'later-test' }] })
    assert.notEqual(later, version.edition_version_id)
    assert.equal((await one('select inherited from story.reader_fingerprints where version_id=$1', [later])).inherited, true)
    await db.exec('rollback to undo_fast')
    await rights('hold')
    assert.deepEqual(await discovery(), [{ shelf: [] }])
    await db.exec('rollback to undo_fast')
    await db.exec("update public.library_books set status='archived'")
    assert.deepEqual(await discovery(), [{ shelf: [] }])
    await db.exec('rollback to undo_fast')
    stage = 'reader unit packet'
    await db.exec(packetSQL)
    const { p } = (await packet(ids.learner))[0]
    assert.deepEqual(p.story_discovery, beforeShelf[0].shelf)
    assert.deepEqual(p.story_unit_media, beforeMedia[0].m)
    for (const fn of ['story_reader_context','story_unit_context_notes','story_unit_reading_supports','story_release_extras']) {
      const args = fn === 'story_release_extras' ? '$1' : '$1,0'
      assert.deepEqual(p[fn], (await staff(ids.learner, 'select public.'+fn+'('+args+') v', [key]))[0].v)
    }
    assert.deepEqual(p.story_read_unit, await staff(ids.learner,'select * from public.story_read_unit($1,0)',[key]))
    assert.equal((await one("select count(*)::int n from pg_proc where pronamespace='story'::regnamespace and proname like 'packet_%' and has_function_privilege('authenticated',oid,'execute')")).n,0)
    await db.exec('savepoint packet')
    await db.exec(`create or replace function public.story_discovery() returns jsonb language plpgsql
      as $$begin raise exception 'story:discovery_metadata_missing'; end$$`)
    assert.equal((await packet(ids.learner))[0].p, null)
    await db.exec('rollback to packet')
    await denied(() => anon('select public.story_reader_unit_packet($1,0)',[key]), /permission denied/)
    await db.exec('rollback to packet')
    await denied(() => packet(ids.suspended), /account_blocked/)
    await db.exec('rollback to packet')
    await rights('hold')
    await denied(() => packet(ids.learner), /release_unavailable/)
    await db.exec('rollback to packet')
    await db.exec(packetUndo)
    await denied(() => packet(ids.learner), /permission denied/)
    await db.exec('rollback')
    assert.equal((await media())[0].m.illustrations.length, 1)
    assert.equal((await anon('select * from public.story_catalog()')).length, 1)
    await denied(() => anon('select public.story_unit_media($1,1)', [key]), /story:/)
    await rights('hold')
    assert.equal((await bundle(id)).rights_ok, false)
    assert.equal((await bundle(plain)).releases[0].available, false)
    assert.equal((await bundle(plain)).rights_ok, true)
    assert.equal((await bundle(fresh)).rights_ok, true)
    assert.equal((await anon('select * from public.story_catalog()')).length, 0)
    await denied(media, /release_unavailable/)
    for (const rpc of [
      'story_read_unit',
      'story_reader_context',
      'story_unit_context_notes',
      'story_record_position',
      'story_complete_unit',
    ])
      await denied(
        () => staff(ids.learner, 'select * from public.' + rpc + '($1,0)', [key]),
        /release_unavailable/
      )
    await rights('rejected')
    await denied(media, /release_unavailable/)
    await rights('confirmed')
    assert.equal((await media())[0].m.illustrations.length, 1)
    for (const statement of [
      "status='archived'",
      'copyright_safe_in_kr=false',
      'copyright_safe_in_kr=null',
      'published_at=null',
      "source_id='other'",
      "source='other'",
    ]) {
      await db.exec('update public.library_books set ' + statement)
      assert.equal((await bundle(id)).rights_ok, false)
      assert.equal((await bundle(plain)).rights_ok, true)
      assert.equal((await anon('select * from public.story_catalog()')).length, 0)
      await denied(media, /release_unavailable/)
      await db.exec(
        "update public.library_books set status='published',copyright_safe_in_kr=true,published_at=now(),source='standard_ebooks',source_id='sample'"
      )
      assert.equal((await media())[0].m.illustrations.length, 1)
    }
    console.log('checks passed')
    stage = 'recovery'
    await db.exec('begin;' + read('scripts/db/lcp-story-inherited-illustrations/rollback-unit-lookup.sql') + 'commit;')
    assert.deepEqual(await beforeFunctions(), beforeLookup)
    const recover = read('scripts/db/lcp-story-inherited-illustrations/rollback.sql')
    await db.exec('begin')
    await denied(() => db.exec(captionRollback), /caption_recovery_definition_drift/)
    await db.exec('rollback')
    await db.exec('begin;')
    await denied(() => db.exec(recover), /withdraw_inherited_releases_before_recovery/)
    await db.exec('rollback')
    await staff(ids.reviewer, 'select public.story_admin_withdraw($1,$2)', [key, 'test'])
    await db.exec('begin;' + recover + 'commit;')
    await denied(() => validate(art), /assets_not_supported/)
    assert.ok(baseline.length > 0)
    assert.deepEqual(await beforeFunctions(), baseline)
    await db.exec('begin')
    await db.exec(`insert into story.edition_slots
        (policy_id,source_id,work_key,edition_key,kind,transformation,coverage,production,target_sha256)
        select policy_id,source_id,work_key,'source-test','source_reader','source_preservation',
               'excerpt',production,target_sha256 from story.edition_slots limit 1`)
    await denied(() => db.exec(captionRollback), /caption_recovery_incompatible_source_reader_slot/)
    await db.exec('rollback')
    await db.exec('begin;' + captionRollback + 'commit;')
    assert.deepEqual(await beforeFunctions(), beforeCaption)
    assert.deepEqual(await slotChecks(), beforeCaptionChecks)
    console.log('recovery passed')
  } catch (e: any) {
    console.error(stage, e.message, e.detail, e.where?.slice(0, 420))
    process.exitCode = 1
  } finally {
    await db.close()
  }
}
main()
