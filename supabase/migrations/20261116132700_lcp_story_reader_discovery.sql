-- supabase/migrations/20261116090000_lcp_story_reader_discovery.sql
-- 2026-11-16: additive Story discovery, first-unit preview, series and measurement.
-- Target: vocaflow-dev only. No existing product rows are changed.
-- Recovery: revoke EXECUTE on these new public RPCs (see companion quarantine SQL).
-- Series/measurement revisions and existing releases/progress/reviews remain preserved.
set local lock_timeout = '3s';
set local statement_timeout = '60s';

create table story.series_arrangements (
  seq bigint generated always as identity primary key,
  series_key text not null check (series_key ~ '^[a-z0-9][a-z0-9-]{0,63}$'),
  title text not null check (length(btrim(title)) between 1 and 160),
  release_id uuid not null references story.releases(id) on delete restrict,
  position integer not null check (position between 0 and 9999),
  arranged_by uuid not null,
  arranged_at timestamptz not null default now()
);
create index series_arrangements_current on story.series_arrangements(release_id,seq desc);
create table story.measurement_reports (
  seq bigint generated always as identity primary key,
  edition_version_id uuid not null references story.edition_versions(id) on delete restrict,
  edition_sha256 text not null,
  report_sha256 text not null,
  report jsonb not null check (jsonb_typeof(report) = 'object'),
  measured_by uuid not null,
  measured_at timestamptz not null default now(),
  unique(edition_version_id, report_sha256)
);
alter table story.series_arrangements enable row level security;
alter table story.measurement_reports enable row level security;
revoke all on story.series_arrangements, story.measurement_reports from public,anon,authenticated,service_role;
revoke all on sequence story.series_arrangements_seq_seq,story.measurement_reports_seq_seq from public,anon,authenticated,service_role;
create trigger series_arrangements_immutable before update or delete on story.series_arrangements for each row execute function story.forbid_mutation();
create trigger series_arrangements_no_truncate before truncate on story.series_arrangements for each statement execute function story.forbid_mutation();
create trigger measurement_reports_immutable before update or delete on story.measurement_reports for each row execute function story.forbid_mutation();
create trigger measurement_reports_no_truncate before truncate on story.measurement_reports for each statement execute function story.forbid_mutation();

-- New inserts require the new review profile. Idempotent submission of an
-- already stored legacy edition returns before INSERT, preserving old bindings.
create function story.require_reader_review_profile() returns trigger
language plpgsql set search_path = pg_catalog,pg_temp as $fn$
begin
  if new.artifact->>'review_profile' is distinct from 'reader-interest-v1' then
    raise exception 'story:reader_review_profile_required';
  end if;
  return new;
end $fn$;
revoke all on function story.require_reader_review_profile() from public,anon,authenticated,service_role;
create trigger edition_versions_reader_review_profile before insert on story.edition_versions
  for each row execute function story.require_reader_review_profile();

create or replace function story.required_checks(p_artifact jsonb) returns text[]
language sql stable set search_path = pg_catalog,pg_temp as $fn$
 select array['source_alignment','meaning_preservation','preserve_items','language_target','cognitive_target',
   'background_supports','sensitivity_handling','hook_spoiler_free','naturalness']
  || case when jsonb_array_length(coalesce(p_artifact->'activities','[]'::jsonb))>0 then array['activities']else '{}'::text[]end
  || case when jsonb_array_length(coalesce(p_artifact->'assets','[]'::jsonb))>0 then array['assets']else '{}'::text[]end
  || case when p_artifact->>'review_profile'='reader-interest-v1'
    then array['reader_stopping_points','next_unit_interest','character_voice','clue_preservation']else '{}'::text[]end
$fn$;
revoke all on function story.required_checks(jsonb) from public,anon,authenticated,service_role;

-- All new public release reads use the published, immutable version and recheck
-- rights, the actual source, policy, target, edition and activity hashes.
create function story.readable_artifact(p_release_key text) returns jsonb
language plpgsql stable set search_path = pg_catalog,pg_temp as $fn$
declare
  r story.releases;
  s story.sources;
  es story.edition_slots;
  p story.policies;
  ev story.edition_versions;
begin
  select * into r from story.releases where release_key=p_release_key and withdrawn_at is null;
  if not found or not story.source_rights_ok(r.source_id) then
    raise exception 'story:release_unavailable';
  end if;
  select * into s from story.sources where id=r.source_id;
  select * into es from story.edition_slots where id=r.slot_id;
  select * into p from story.policies where id=es.policy_id;
  select * into ev from story.edition_versions where id=r.edition_version_id;
  if s.id is null or es.id is null or p.id is null or ev.id is null
    or es.source_id is distinct from r.source_id or p.source_id is distinct from r.source_id
    or ev.slot_id is distinct from r.slot_id or es.edition_key is distinct from r.edition_key
    or story.sha256_hex(s.body) is distinct from r.source_text_sha256
    or s.text_sha256 is distinct from r.source_text_sha256
    or story.canonical_sha256(story.source_identity(s.snapshot_meta,s.text_sha256)) is distinct from r.source_identity_sha256
    or s.identity_sha256 is distinct from r.source_identity_sha256
    or story.canonical_sha256(p.policy-'production') is distinct from r.policy_sha256
    or p.policy_sha256 is distinct from r.policy_sha256
    or story.canonical_sha256(es.production) is distinct from r.target_sha256
    or es.target_sha256 is distinct from r.target_sha256
    or ev.edition_sha256 is distinct from r.edition_sha256
    or ev.activities_sha256 is distinct from r.activities_sha256
    or story.canonical_sha256(ev.artifact-'activities') is distinct from r.edition_sha256
    or story.canonical_sha256(ev.artifact->'activities') is distinct from r.activities_sha256
    or ev.unit_count is distinct from r.unit_count
    or jsonb_typeof(ev.artifact->'units') is distinct from 'array'
    or jsonb_array_length(ev.artifact->'units') is distinct from r.unit_count
    or ev.artifact->>'edition_key' is distinct from r.edition_key
    or ev.artifact->>'kind' is distinct from r.kind
    or ev.artifact->'binding' is distinct from jsonb_build_object(
      'source_sha256',r.source_text_sha256,'source_identity_sha256',r.source_identity_sha256,
      'policy_sha256',r.policy_sha256,'target_sha256',r.target_sha256)
  then raise exception 'story:reader_context_mismatch'; end if;
  if (select count(*) from story.release_units where release_id=r.id) <> r.unit_count
    or exists(select 1 from story.release_units ru where ru.release_id=r.id and (
      ru.unit_index >= r.unit_count
      or ru.unit_id is distinct from ev.artifact->'units'->ru.unit_index->>'unit_id'
      or ru.body is distinct from ev.artifact->'units'->ru.unit_index->>'text'
      or ru.unit_title is distinct from ev.artifact->'units'->ru.unit_index->>'title'))
  then raise exception 'story:reader_context_mismatch'; end if;
  return ev.artifact;
end $fn$;
revoke all on function story.readable_artifact(text) from public,anon,authenticated,service_role;

-- Same surface token rule as Story text.ts; calculated from stored body text.
create function story.word_count(p_text text) returns integer
language sql immutable set search_path = pg_catalog,pg_temp as $fn$
  select count(*)::integer from regexp_matches(p_text,'[A-Za-z][A-Za-z''’-]*','g')
$fn$;
revoke all on function story.word_count(text) from public,anon,authenticated,service_role;

create function public.story_discovery() returns jsonb
language plpgsql stable security definer set search_path = pg_catalog,pg_temp as $fn$
declare result jsonb := '[]'; r record; a jsonb; arrangement record;
begin
  for r in select * from public.story_catalog() loop
    a := story.readable_artifact(r.release_key);
    select sa.* into arrangement from story.series_arrangements sa
      join story.releases rl on rl.id=sa.release_id where rl.release_key=r.release_key order by sa.seq desc limit 1;
    result := result || jsonb_build_array(to_jsonb(r) || jsonb_build_object(
      'total_words',(select coalesce(sum(story.word_count(u->>'text')),0)::integer from jsonb_array_elements(a->'units')u),
      'series_key',arrangement.series_key,'series_title',arrangement.title,'series_position',arrangement.position));
  end loop;
  return result;
end $fn$;

-- Dedicated anonymous endpoint, never delegates to or broadens story_read_unit.
-- The index guard runs before any content projection and cannot be omitted/null.
create function public.story_preview_unit(p_release_key text,p_unit_index integer default 0) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog,pg_temp as $fn$
declare r story.releases; s story.sources; a jsonb; u jsonb; context jsonb; toc jsonb; anchors jsonb; title text;
begin
  if p_unit_index is distinct from 0 then raise exception 'story:auth_required' using errcode='42501'; end if;
  if auth.uid() is not null then perform story.require_learner(); end if;
  a := story.readable_artifact(p_release_key);
  select * into r from story.releases where release_key=p_release_key;
  select * into s from story.sources where id=r.source_id;
  u := a->'units'->0;
  anchors := u->'source_anchors';
  if jsonb_typeof(anchors) is distinct from 'array' or jsonb_array_length(anchors)=0
    or exists(select 1 from jsonb_array_elements(anchors)x where x->>'source_sha256' is distinct from r.source_text_sha256
      or jsonb_typeof(x->'quote') is distinct from 'string' or x->>'quote'=''
      or not (x->>'paragraph' ~ '^(0|[1-9][0-9]{0,8})$')
      or not (x->>'start' ~ '^(0|[1-9][0-9]{0,8})$')
      or not (x->>'end' ~ '^[1-9][0-9]{0,8}$'))
  then raise exception 'story:reader_context_mismatch'; end if;
  select unit_title into title from story.release_units where release_id=r.id and unit_index=0;
  select jsonb_agg(jsonb_build_object('unit_index',unit_index,'unit_title',unit_title,'completed',false) order by unit_index)
    into toc from story.release_units where release_id=r.id;
  context := jsonb_build_object(
    'release_key',r.release_key,'work_key',r.work_key,'edition_key',r.edition_key,'kind',r.kind,'coverage',r.coverage,
    'completion_label',r.completion_label,'counts_as_work_completion',r.counts_as_work_completion,
    'counts_as_original_text_completion',false,'title',r.title,'unit_count',r.unit_count,'progress',null,'toc',toc,
    'unit',jsonb_build_object('unit_index',0,'unit_title',title,'offset_unit','utf16_code_unit',
      'anchors',(select jsonb_agg(x-'source_sha256' order by n) from jsonb_array_elements(anchors)with ordinality t(x,n))),
    'source',jsonb_build_object('identity_sha256',s.identity_sha256,'text_sha256',s.text_sha256,
      'title',s.snapshot_meta#>'{work,title}','author',s.snapshot_meta#>'{work,author}',
      'original_language',s.original_language,'text_language',s.text_language,'translator',s.translator,
      'edition_label',s.snapshot_meta#>'{edition,edition_label}','coverage',s.coverage,
      'source_url',s.snapshot_meta#>'{edition,source_url}'));
  return jsonb_build_object('context',context,'body',jsonb_build_object(
    'release_key',r.release_key,'unit_index',0,'unit_count',r.unit_count,'unit_title',title,'unit_text',u->>'text'));
end $fn$;

-- Source paragraph ranges only, no excerpts, unpublished units or answers.
create function public.story_release_extras(p_release_key text) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog,pg_temp as $fn$
declare a jsonb; units jsonb; activities jsonb;
begin
  if auth.uid() is not null then perform story.require_learner(); end if;
  a := story.readable_artifact(p_release_key);
  select jsonb_agg(jsonb_build_object('unit_index',n-1,
    'source_start',(select min((x->>'paragraph')::integer)from jsonb_array_elements(u->'source_anchors')x),
    'source_end',(select max((x->>'paragraph')::integer)from jsonb_array_elements(u->'source_anchors')x))order by n)
    into units from jsonb_array_elements(a->'units')with ordinality t(u,n);
  select coalesce(jsonb_agg(jsonb_build_object('activity_id',act->>'activity_id',
    'after_unit_id',act->>'after_unit_id','after_unit_index',u.n-1)order by t.n),'[]'::jsonb)
    into activities from jsonb_array_elements(a->'activities')with ordinality t(act,n)
    join jsonb_array_elements(a->'units')with ordinality u(unit,n)on unit->>'unit_id'=act->>'after_unit_id'
    where act#>>'{task,interaction}'='choose_evidence' and act#>>'{task,answer,basis}'='factual'
      and jsonb_typeof(act#>'{task,answer,correct}')='array' and jsonb_array_length(act#>'{task,answer,correct}')=1;
  return jsonb_build_object('release_key',p_release_key,'units',units,'activities',activities);
end $fn$;

create function public.story_reading_totals() returns jsonb
language plpgsql stable security definer set search_path = pg_catalog,pg_temp as $fn$
declare actor uuid := story.require_learner(); works integer; words bigint;
begin
  select count(distinct r.work_key)::integer into works from story.reading_progress p
    join story.releases r on r.id=p.release_id
    where p.user_id=actor and p.completed_at is not null and r.counts_as_work_completion;
  select coalesce(sum(story.word_count(u.body)),0) into words from story.reading_unit_completions c
    join story.release_units u on u.release_id=c.release_id and u.unit_index=c.unit_index where c.user_id=actor;
  return jsonb_build_object('completed_stories',works,'read_words',words);
end $fn$;

create function public.story_admin_series() returns jsonb
language plpgsql stable security definer set search_path = pg_catalog,pg_temp as $fn$
declare result jsonb;
begin
  perform story.require_staff('curator');
  with current_rows as(select distinct on(release_id) * from story.series_arrangements order by release_id,seq desc),
  grouped as(select c.series_key,(array_agg(c.title order by c.seq desc))[1] title,
    jsonb_agg(jsonb_build_object('release_key',r.release_key,'position',c.position)order by c.position,r.release_key)entries
    from current_rows c join story.releases r on r.id=c.release_id group by c.series_key)
  select coalesce(jsonb_agg(to_jsonb(g)order by series_key),'[]'::jsonb)into result from grouped g;
  return result;
end $fn$;

create function public.story_admin_set_series(p_series_key text,p_title text,p_release_key text,p_position integer) returns jsonb
language plpgsql security definer set search_path = pg_catalog,pg_temp as $fn$
declare actor uuid := story.require_staff('curator'); r story.releases; previous story.series_arrangements;
begin
  if p_series_key is null or p_series_key !~ '^[a-z0-9][a-z0-9-]{0,63}$' or p_title is null
    or length(btrim(p_title)) not between 1 and 160 or p_position is null or p_position not between 0 and 9999
  then raise exception 'story:invalid_series'; end if;
  -- Serialize arrangements so no two works occupy one position in one series.
  perform pg_advisory_xact_lock(hashtextextended('story:series-arrangements',0));
  perform story.readable_artifact(p_release_key);
  select * into r from story.releases where release_key=p_release_key;
  if exists(select 1 from(select distinct on(release_id)*from story.series_arrangements order by release_id,seq desc)c
    join story.releases other on other.id=c.release_id
    where c.series_key=p_series_key and c.position=p_position and other.work_key<>r.work_key)
  then raise exception 'story:series_position_taken'; end if;
  select * into previous from story.series_arrangements where release_id=r.id order by seq desc limit 1;
  if not found or previous.series_key is distinct from p_series_key or previous.title is distinct from p_title
    or previous.position is distinct from p_position then
    insert into story.series_arrangements(series_key,title,release_id,position,arranged_by)
      values(p_series_key,p_title,r.id,p_position,actor);
  end if;
  return jsonb_build_object('series_key',p_series_key,'release_key',p_release_key,'position',p_position);
end $fn$;

create function public.story_admin_measurement(p_version_id uuid) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog,pg_temp as $fn$
declare result jsonb;
begin
  perform story.require_staff('curator');
  select report into result from story.measurement_reports where edition_version_id=p_version_id order by seq desc limit 1;
  return result;
end $fn$;

create function public.story_admin_store_measurement(p_version_id uuid,p_report jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog,pg_temp as $fn$
declare actor uuid := story.require_staff('curator'); ev story.edition_versions; report_hash text;
begin
  select * into ev from story.edition_versions where id=p_version_id;
  if not found then raise exception 'story:version_not_found'; end if;
  if jsonb_typeof(p_report) is distinct from 'object'
    or p_report->>'schema' is distinct from 'lcp-story/measurement@1'
    or p_report->>'basis' is distinct from 'dictionary_measurement'
    or p_report->>'edition_sha256' is distinct from ev.edition_sha256
  then raise exception 'story:measurement_invalid'; end if;
  report_hash := story.canonical_sha256(p_report);
  insert into story.measurement_reports(edition_version_id,edition_sha256,report_sha256,report,measured_by)
    values(ev.id,ev.edition_sha256,report_hash,p_report,actor)on conflict(edition_version_id,report_sha256)do nothing;
  return jsonb_build_object('version_id',ev.id,'report_sha256',report_hash);
end $fn$;

revoke all on function public.story_discovery(),public.story_preview_unit(text,integer),public.story_release_extras(text),
 public.story_reading_totals(),public.story_admin_series(),public.story_admin_set_series(text,text,text,integer),
 public.story_admin_measurement(uuid),public.story_admin_store_measurement(uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.story_discovery(),public.story_preview_unit(text,integer),public.story_release_extras(text) to anon,authenticated;
grant execute on function public.story_reading_totals(),public.story_admin_series(),public.story_admin_set_series(text,text,text,integer),
 public.story_admin_measurement(uuid),public.story_admin_store_measurement(uuid,jsonb) to authenticated;

-- Existing event names are already permitted. Optional new properties are closed
-- enums, while old events without them remain valid. No existing CHECK is dropped.
alter table public.funnel_events add constraint funnel_events_story_discovery_props check (
 event <> 'story_reader_action' or (
   (not(meta ? 'work') or (jsonb_typeof(meta->'work')='string' and meta->>'work'=any(array['blue_carbuncle','red_headed_league','speckled_band','scandal_bohemia','monkeys_paw','red_chief','open_window','other'])))
   and (not(meta ? 'edition') or (jsonb_typeof(meta->'edition')='string' and meta->>'edition'=any(array['easy-b1','story-b2','other'])))
 ));

notify pgrst,'reload schema';
