-- supabase/migrations/_pending_lcp_story_discovery_cached_words.sql
-- C4 PREPARED ONLY, 2026-11-20. Target: existing vocaflow-dev Story schema.
-- Apply only after explicit approval of this complete SQL and its SHA-256.
-- Run the entire file in ONE transaction. No releases, reviews, rights, progress,
-- existing tables, existing triggers, API grants, or role timeouts are changed.
-- Word totals live in a separate immutable private table, avoiding any exception
-- to releases_guard. Publication writes metadata in the same transaction.
-- Discovery no longer rehashes immutable content; reader/preview integrity checks
-- (readable_artifact and all callers except discovery) remain unchanged.
-- Recovery: scripts/db/lcp-story-discovery-timeout/rollback.sql (no DROP/deletion).
set local lock_timeout = '3s';
set local statement_timeout = '60s';

-- Freeze publication/withdrawal/rights/series for the before/after comparison.
lock table story.releases, story.rights_decisions, story.series_arrangements in share mode;
do $preflight$
begin
  if to_regclass('story.release_discovery_metadata') is not null then
    raise exception 'story:c4_already_present';
  end if;
  if md5(pg_get_functiondef('story.readable_artifact(text)'::regprocedure)) <> 'a7ab88d477fe1f87df05c74f8ae3ef19' then
    raise exception 'story:c4_definition_drift:readable_artifact';
  end if;
  if md5(pg_get_functiondef('story.word_count(text)'::regprocedure)) <> 'b28cef3ebde00ffb1cbd0a0c91829956' then
    raise exception 'story:c4_definition_drift:word_count';
  end if;
  if md5(pg_get_functiondef('public.story_discovery()'::regprocedure)) <> '9adb371aa2a4d240a2562ee48cff9169' then
    raise exception 'story:c4_definition_drift:story_discovery';
  end if;
  if md5(pg_get_functiondef('story.forbid_mutation()'::regprocedure)) <> '5296a4020900efdc9486140e4b432073' then
    raise exception 'story:c4_definition_drift:forbid_mutation';
  end if;
  if md5(pg_get_functiondef('story.guard_release_update()'::regprocedure)) <> '3cad92817505e862b2b5ee7246aab026' then
    raise exception 'story:c4_definition_drift:guard_release_update';
  end if;
  if md5(pg_get_functiondef('public.story_catalog()'::regprocedure)) <> '3029c47ec209182b1ab2c28a326a0a18' then
    raise exception 'story:c4_definition_drift:story_catalog';
  end if;
  if md5(pg_get_functiondef('public.story_admin_publish(uuid)'::regprocedure)) <> 'b3a33820666d043f28b8b19d18330af8' then
    raise exception 'story:c4_definition_drift:story_admin_publish';
  end if;
  if exists (
    select 1 from (values
      ('sources','sources_immutable'), ('policies','policies_immutable'),
      ('edition_slots','edition_slots_immutable'), ('edition_versions','edition_versions_immutable'),
      ('releases','releases_guard'), ('release_units','release_units_immutable')
    ) expected(table_name, trigger_name)
    where not exists (
      select 1 from pg_trigger t join pg_class c on c.oid=t.tgrelid
        join pg_namespace n on n.oid=c.relnamespace
       where n.nspname='story' and c.relname=expected.table_name
         and t.tgname=expected.trigger_name and not t.tgisinternal
         and t.tgenabled='O'
         and t.tgfoid=case when expected.table_name='releases'
           then 'story.guard_release_update()'::regprocedure
           else 'story.forbid_mutation()'::regprocedure end
    )
  ) then raise exception 'story:c4_missing_guard'; end if;
  if exists (
    select 1 from pg_trigger t join pg_class c on c.oid=t.tgrelid
      join pg_namespace n on n.oid=c.relnamespace
     where n.nspname='story'
       and c.relname in ('sources','policies','edition_slots','edition_versions','releases','release_units')
       and not t.tgisinternal and t.tgenabled <> 'O'
  ) then raise exception 'story:c4_disabled_guard'; end if;
end $preflight$;

-- The old function validates every currently visible release once. Any mismatch
-- aborts before caching. Withdrawn/rights-held releases are cached from their
-- immutable edition versions without making them publicly visible.
create temporary table _story_discovery_c4_baseline on commit drop as
select public.story_discovery() as discovery,
       (select md5(coalesce(string_agg(to_jsonb(r)::text, '' order by r.id), '')) from story.releases r) as releases_md5,
       (select jsonb_object_agg(p.oid::text, jsonb_build_object('owner',p.proowner,'acl',p.proacl::text))
          from pg_proc p join pg_namespace n on n.oid=p.pronamespace
         where n.nspname='story' or (n.nspname='public' and p.proname like 'story_%')) as function_permissions;

create table story.release_discovery_metadata (
  release_id uuid primary key references story.releases(id) on delete restrict,
  total_words integer not null check (total_words >= 0)
);
alter table story.release_discovery_metadata enable row level security;
revoke all on story.release_discovery_metadata from public, anon, authenticated, service_role;
create trigger release_discovery_metadata_immutable
  before update or delete on story.release_discovery_metadata
  for each row execute function story.forbid_mutation();
create trigger release_discovery_metadata_no_truncate
  before truncate on story.release_discovery_metadata
  for each statement execute function story.forbid_mutation();

insert into story.release_discovery_metadata (release_id, total_words)
select rl.id, (
  select coalesce(sum(story.word_count(u ->> 'text')), 0)::integer
    from pg_catalog.jsonb_array_elements(ev.artifact -> 'units') u
)
from story.releases rl
join story.edition_versions ev on ev.id = rl.edition_version_id;

CREATE OR REPLACE FUNCTION public.story_admin_publish(p_edition_version_id uuid)
 RETURNS TABLE(release_id uuid, release_key text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
declare
  v_actor uuid := story.require_staff('admin');
  v_version story.edition_versions;
  v_slot story.edition_slots;
  v_source story.sources;
  v_policy story.policies;
  v_latest uuid;
  v_review_ids uuid[];
  v_review_shas text[];
  v_binding jsonb;
  v_binding_sha text;
  v_attestation uuid;
  v_identity jsonb;
  v_key text;
  v_full boolean;
  v_id uuid;
begin
  perform story.require_read_committed();
  select * into v_version from story.edition_versions ev where ev.id = p_edition_version_id;
  if not found then
    raise exception 'story:edition_version_not_found';
  end if;
  -- 잠금 순서: 원천 → 판본 자리. 같은 원천의 권리 결정 · 같은 자리의 판 제출 · 검수 · 검증 증명 · 발행 · 철회가 한 줄로 선다.
  select * into v_slot from story.edition_slots es where es.id = v_version.slot_id;
  select * into v_source from story.sources s where s.id = v_slot.source_id for update;
  select * into v_slot from story.edition_slots es where es.id = v_version.slot_id for update;
  select * into v_policy from story.policies p where p.id = v_slot.policy_id;

  -- 현재 판 = 판본 자리 잠금을 쥔 채 계산한 max(seq).
  select ev.id into v_latest from story.edition_versions ev where ev.slot_id = v_slot.id order by ev.seq desc limit 1;
  if v_latest is distinct from v_version.id then
    raise exception 'story:not_latest_version';
  end if;
  -- 발행자 = admin(require_staff) 이고 판본 제출 계정이 아니다. 검수 계정과는 같아도 된다.
  if v_version.submitted_by = v_actor then
    raise exception 'story:publisher_is_producer';
  end if;
  if v_version.has_assets then
    raise exception 'story:assets_not_supported';
  end if;
  if (v_source.snapshot_meta -> 'synthetic') is distinct from 'false'::jsonb
     or v_version.producer_claim ->> 'provenance' = 'synthetic_fixture' then
    raise exception 'story:synthetic_not_allowed';
  end if;

  -- 본문을 이루는 권리(원문 + 필요하면 번역)의 최신 인증 결정이 모두 confirmed — 열람 게이트와 같은 판정.
  if not story.source_rights_ok(v_source.id) then
    raise exception 'story:rights_unconfirmed' using detail = (
      select pg_catalog.string_agg(rr.asset || ':' || coalesce(rr.status, 'missing'), ',' order by rr.asset)
        from story.required_rights(v_source.id) as rr);
  end if;

  if not exists (select 1 from story.reviews r where r.edition_version_id = v_version.id) then
    raise exception 'story:review_missing';
  end if;
  if exists (select 1 from story.reviews r where r.edition_version_id = v_version.id and not r.qualifies) then
    raise exception 'story:review_not_qualifying';
  end if;
  -- 같은 원천 · 같은 판본 키의 살아 있는 발행본은 하나(다른 기준 등록으로 생긴 다른 자리 포함). 원천 잠금 아래라 같은 원천의 발행끼리 한 줄로 선다.
  if exists (select 1 from story.releases rl
              where rl.source_id = v_source.id and rl.edition_key = v_slot.edition_key and rl.withdrawn_at is null) then
    raise exception 'story:live_release_exists';
  end if;

  -- 검증 증명: 지금 저장값에서 다시 계산한 결속 + 현재 검증기 판(story.current_validator())의 증명이 있어야 한다.
  -- 증명 뒤에 검수가 더해지면 결속이 바뀌어 다시 증명해야 하고, 검증기 판이 오르면 옛 증명은 발행을 허가하지 않는다.
  -- 백엔드 검증 증인이 없는 배포는 여기서 막힌다(fail closed).
  v_binding := story.attestation_binding(v_version.id);
  v_binding_sha := story.canonical_sha256(v_binding);
  select va.id into v_attestation from story.validation_attestations va
   where va.edition_version_id = v_version.id and va.binding_sha256 = v_binding_sha
     and va.validator = story.current_validator();
  if not found then
    raise exception 'story:validation_attestation_missing' using detail = v_binding_sha;
  end if;

  select pg_catalog.array_agg(r.id order by r.review_sha256 collate "C"),
         pg_catalog.array_agg(r.review_sha256 order by r.review_sha256 collate "C")
    into v_review_ids, v_review_shas
    from story.reviews r where r.edition_version_id = v_version.id;

  -- S2 plan.ts decideEdition 의 발행 키 정체와 같다.
  v_identity := pg_catalog.jsonb_build_object(
    'work_key', v_source.work_key,
    'edition_key', v_slot.edition_key,
    'source_identity_sha256', v_source.identity_sha256,
    'source_text_sha256', v_source.text_sha256,
    'policy_sha256', v_policy.policy_sha256,
    'target_sha256', v_slot.target_sha256,
    'edition_sha256', v_version.edition_sha256,
    'activities_sha256', v_version.activities_sha256,
    'review_sha256s', pg_catalog.to_jsonb(v_review_shas),
    'quality_contract', 'lcp-story/quality@1');
  v_key := 'lsr_' || pg_catalog.left(story.canonical_sha256(v_identity), 32);
  if exists (select 1 from story.releases rl where rl.release_key = v_key) then
    raise exception 'story:release_key_exists' using detail = v_key;
  end if;
  v_full := v_slot.coverage = 'complete_work' and v_source.coverage = 'complete_work';

  insert into story.releases (release_key, slot_id, edition_version_id, source_id, validation_attestation_id, work_key,
                              edition_key, kind, coverage, completion_label, counts_as_work_completion,
                              source_identity_sha256, source_text_sha256, policy_sha256, target_sha256, edition_sha256,
                              activities_sha256, review_ids, review_sha256s, title, hook_text, unit_count, target_cefr,
                              published_by)
  values (v_key, v_slot.id, v_version.id, v_source.id, v_attestation, v_source.work_key, v_slot.edition_key, v_slot.kind,
          v_slot.coverage, case when v_full then 'adapted_full_work' else 'adapted_partial' end, v_full,
          v_source.identity_sha256, v_source.text_sha256, v_policy.policy_sha256, v_slot.target_sha256,
          v_version.edition_sha256, v_version.activities_sha256, v_review_ids, v_review_shas, v_version.artifact ->> 'title',
          v_version.artifact #>> '{hook,text}', v_version.unit_count, v_slot.production #>> '{target,language,cefr}', v_actor)
  returning id into v_id;
  insert into story.release_units (release_id, unit_index, unit_id, unit_title, body)
  select v_id, (u.i - 1)::integer, u.e ->> 'unit_id', u.e ->> 'title', u.e ->> 'text'
    from pg_catalog.jsonb_array_elements(v_version.artifact -> 'units') with ordinality as u(e, i);
  -- Release-time immutable metadata; a failed cache insert rolls back the publication.
  insert into story.release_discovery_metadata (release_id, total_words)
  select v_id, coalesce(sum(story.word_count(u ->> 'text')), 0)::integer
    from pg_catalog.jsonb_array_elements(v_version.artifact -> 'units') u;
  insert into story.action_log (action, actor, target_id, detail)
  values ('publish', v_actor, v_id,
          pg_catalog.jsonb_build_object('release_key', v_key, 'validation_attestation_id', v_attestation,
                                        'binding_sha256', v_binding_sha));
  return query select v_id, v_key;
end
$function$;

CREATE OR REPLACE FUNCTION public.story_discovery()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
declare
  result jsonb := '[]';
  r record;
  words integer;
  arrangement record;
begin
  -- Catalog retains live withdrawal and source-rights checks, and its original order.
  -- Bodies and answer-bearing artifacts are never read by discovery.
  for r in select * from public.story_catalog() loop
    select dm.total_words into words
      from story.release_discovery_metadata dm
      join story.releases rl on rl.id = dm.release_id
     where rl.release_key = r.release_key;
    if not found then
      raise exception 'story:discovery_metadata_missing';
    end if;
    select sa.* into arrangement from story.series_arrangements sa
      join story.releases rl on rl.id = sa.release_id
     where rl.release_key = r.release_key order by sa.seq desc limit 1;
    result := result || jsonb_build_array(to_jsonb(r) || jsonb_build_object(
      'total_words', words,
      'series_key', arrangement.series_key, 'series_title', arrangement.title,
      'series_position', arrangement.position));
  end loop;
  return result;
end
$function$;

-- CREATE OR REPLACE retains the exact prior function owners and ACLs.
do $verify$
declare b record;
begin
  select * into b from pg_temp._story_discovery_c4_baseline;
  if public.story_discovery() is distinct from b.discovery then
    raise exception 'story:c4_discovery_changed';
  end if;
  if (select count(*) from story.release_discovery_metadata) <> (select count(*) from story.releases) then
    raise exception 'story:c4_cache_incomplete';
  end if;
  if (select md5(coalesce(string_agg(to_jsonb(r)::text, '' order by r.id), '')) from story.releases r)
       is distinct from b.releases_md5 then
    raise exception 'story:c4_releases_changed';
  end if;
  if (select jsonb_object_agg(p.oid::text, jsonb_build_object('owner',p.proowner,'acl',p.proacl::text))
        from pg_proc p join pg_namespace n on n.oid=p.pronamespace
       where n.nspname='story' or (n.nspname='public' and p.proname like 'story_%'))
       is distinct from b.function_permissions then
    raise exception 'story:c4_permissions_changed';
  end if;
end $verify$;
notify pgrst, 'reload schema';

