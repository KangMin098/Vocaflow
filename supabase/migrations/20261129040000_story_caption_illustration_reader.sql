-- supabase/migrations/20261129040000_story_caption_illustration_reader.sql
-- Add exact-source CC and reviewed new illustrations to the existing Story pipeline.
-- No content, progress, reviews or existing releases are updated/deleted.
set local lock_timeout = '3s';
set local statement_timeout = '60s';

-- Stop if another writer changed the exact function/validator being extended.
do $preflight$
begin
  if md5(pg_get_functiondef('public.story_admin_publish(uuid)'::regprocedure)) is distinct from 'd95d6e2537c40237f0a7357a626a6dc7'
    or story.current_validator() is distinct from '{"name":"lcp-story-s2","contract":"lcp-story/s2@1"}'::jsonb
    or (select count(*) from pg_constraint where conrelid='story.edition_slots'::regclass
      and conname in ('edition_slots_kind_check','edition_slots_kind_transformation'))<>2
  then raise exception 'story:caption_media_baseline_drift'; end if;
end $preflight$;

-- Expand two CHECK constraints only; preserve every existing row and immutable guard.
alter table story.edition_slots drop constraint edition_slots_kind_check;
alter table story.edition_slots add constraint edition_slots_kind_check check (kind in ('story_edition','easy_reader','source_reader'));
alter table story.edition_slots drop constraint edition_slots_kind_transformation;
alter table story.edition_slots add constraint edition_slots_kind_transformation check (
  (kind='story_edition' and transformation='language_modernization') or
  (kind='easy_reader' and transformation='level_adaptation') or
  (kind='source_reader' and transformation='source_preservation' and coverage='excerpt'));

create or replace function story.current_validator() returns jsonb language sql immutable
set search_path=pg_catalog,pg_temp as $fn$
 select '{"name":"lcp-story-s2","contract":"lcp-story/s2@2"}'::jsonb
$fn$;

create function story.require_publishable_illustrations(p_artifact jsonb) returns void
language plpgsql immutable set search_path=pg_catalog,pg_temp as $fn$
declare a jsonb; image jsonb; uid text; u jsonb; position integer;
begin
  if jsonb_typeof(p_artifact->'assets') is distinct from 'array' then raise exception 'story:assets_not_supported'; end if;
  for a in select value from jsonb_array_elements(p_artifact->'assets') loop
    image := a->'illustration';
    if a->>'kind' is distinct from 'illustration' or a->>'origin' is distinct from 'newly_produced'
      or a->>'rights_status' is distinct from 'confirmed' or nullif(btrim(a->>'rights_evidence_ref'),'') is null
      or a->>'alignment' is distinct from 'verified' or jsonb_typeof(image) is distinct from 'object'
      or coalesce(image->>'sha256','') !~ '^[0-9a-f]{64}$'
      or image->>'url' is distinct from '/reading-illustrations/'||(image->>'sha256')||'.webp'
      or nullif(btrim(image->>'alt_ko'),'') is null or length(image->>'alt_ko')>600
      or coalesce(image->>'role','') not in ('cover','character_reference','scene')
      or coalesce(image->>'width','') !~ '^[0-9]{3,4}$' or coalesce(image->>'height','') !~ '^[0-9]{3,4}$'
      or coalesce(image->>'after_paragraph','') !~ '^(-1|0|[1-9][0-9]{0,5})$'
      or jsonb_typeof(image->'character_ids') is distinct from 'array'
      or nullif(btrim(image->>'stage'),'') is null
      or jsonb_typeof(a->'unit_ids') is distinct from 'array'
    then raise exception 'story:assets_not_supported'; end if;
    if (image->>'width')::integer not between 256 and 4096 or (image->>'height')::integer not between 256 and 4096
      or jsonb_array_length(a->'unit_ids')=0
    then raise exception 'story:assets_not_supported'; end if;
    position := (image->>'after_paragraph')::integer;
    for uid in select jsonb_array_elements_text(a->'unit_ids') loop
      select value into u from jsonb_array_elements(p_artifact->'units') where value->>'unit_id'=uid;
      if not found or position >= cardinality(string_to_array(u->>'text',E'\n\n')) then
        raise exception 'story:asset_position_invalid';
      end if;
    end loop;
  end loop;
end $fn$;
revoke all on function story.require_publishable_illustrations(jsonb) from public,anon,authenticated,service_role;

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
  perform story.require_publishable_illustrations(v_version.artifact);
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

-- Return only media bound to the readable immutable release and requested unit.
-- No current raw source, full artifact, future-unit media, review or answer payload.
create function public.story_unit_media(p_release_key text,p_unit_index integer) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,pg_temp as $fn$
declare artifact jsonb; unit jsonb; policy jsonb; illustrations jsonb; cues jsonb; captions jsonb;
begin
  if auth.uid() is null then
    if p_unit_index is distinct from 0 then raise exception 'story:auth_required' using errcode='42501'; end if;
  else perform story.require_learner(); end if;
  if p_unit_index is null or p_unit_index<0 then raise exception 'story:unit_not_found' using errcode='22023'; end if;
  artifact := story.readable_artifact(p_release_key);
  unit := artifact->'units'->p_unit_index;
  if jsonb_typeof(unit) is distinct from 'object' then raise exception 'story:unit_not_found' using errcode='22023'; end if;
  perform story.require_publishable_illustrations(artifact);
  select coalesce(jsonb_agg(jsonb_build_object(
    'asset_id',a->>'asset_id','url',a#>>'{illustration,url}','sha256',a#>>'{illustration,sha256}',
    'alt_ko',a#>>'{illustration,alt_ko}','width',a#>'{illustration,width}','height',a#>'{illustration,height}',
    'role',a#>>'{illustration,role}','after_paragraph',a#>'{illustration,after_paragraph}') order by n),'[]'::jsonb)
    into illustrations from jsonb_array_elements(artifact->'assets')with ordinality t(a,n)
    where a->'unit_ids' ? (unit->>'unit_id');
  cues := '[]'::jsonb;
  if artifact->>'kind'='source_reader' then
    select p.policy into policy from story.releases r join story.edition_slots es on es.id=r.slot_id
      join story.policies p on p.id=es.policy_id where r.release_key=p_release_key;
    captions := policy->'source_captions';
    if captions->>'format' is distinct from 'ebu_stl' or captions->>'fps' is distinct from '25'
      or jsonb_typeof(captions->'cues') is distinct from 'array'
      or nullif(btrim(captions->>'attribution'),'') is null
    then raise exception 'story:reader_context_mismatch'; end if;
    select coalesce(jsonb_agg(jsonb_build_object('cue',c->'cue','timecode_in',c->>'timecode_in',
      'timecode_out',c->>'timecode_out','text',a->>'quote') order by n),'[]'::jsonb)
      into cues from jsonb_array_elements(unit->'source_anchors')with ordinality t(a,n)
      join jsonb_array_elements(captions->'cues') c on c->'paragraph'=a->'paragraph';
    if jsonb_array_length(cues)<>jsonb_array_length(unit->'source_anchors')
      or (select string_agg(c->>'text',E'\n\n' order by n) from jsonb_array_elements(cues)with ordinality t(c,n)) is distinct from unit->>'text'
    then raise exception 'story:reader_context_mismatch'; end if;
  end if;
  return jsonb_build_object('release_key',p_release_key,'unit_index',p_unit_index,
    'format',case when artifact->>'kind'='source_reader' then 'timed_captions' else null end,
    'fps',captions->'fps','attribution',captions->>'attribution','cues',cues,'illustrations',illustrations);
end $fn$;
revoke all on function public.story_unit_media(text,integer) from public,anon,authenticated,service_role;
grant execute on function public.story_unit_media(text,integer) to anon,authenticated;
comment on function public.story_unit_media(text,integer) is 'Current-unit exact-source caption clock and reviewed new illustrations; first-unit anonymous preview only; same release/hash/rights gates as text.';
notify pgrst,'reload schema';
