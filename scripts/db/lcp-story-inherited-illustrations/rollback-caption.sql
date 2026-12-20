-- scripts/db/lcp-story-inherited-illustrations/rollback-caption.sql
-- Recovery for 20261129040000 ONLY. Revert inherited illustrations first if enabled.
-- Separate approval required. Run this entire file in ONE transaction.
-- Removes the two functions introduced by 20261129040000 and replaces two CHECKs.
-- No data, release, evidence, user progress or storage deletion. No CASCADE.
set local lock_timeout = '3s';
set local statement_timeout = '60s';

-- Block new slots and releases across the compatibility check and DDL.
lock table story.edition_slots in access exclusive mode;
lock table story.releases in share mode;

do $recover$
declare
  publish_sql text := pg_catalog.pg_get_functiondef('public.story_admin_publish(uuid)'::regprocedure);
begin
  -- This is not a rollback for any later change to these functions.
  if pg_catalog.md5(publish_sql) is distinct from '00d1890b8be972862f78ed14f35e575d'
     or pg_catalog.md5(pg_catalog.pg_get_functiondef('story.current_validator()'::regprocedure)) is distinct from 'c659f6210adeb2f8c0dcac810182902a'
     or pg_catalog.md5(pg_catalog.pg_get_functiondef('public.story_unit_media(text,integer)'::regprocedure)) is distinct from '84caede0c48ce072d18c99843a1d2bd7'
     or pg_catalog.md5(pg_catalog.pg_get_functiondef('story.require_publishable_illustrations(jsonb)'::regprocedure)) is distinct from '33147d1382e3c7ebbf6319d27b070745'
     or story.current_validator() is distinct from '{"name":"lcp-story-s2","contract":"lcp-story/s2@2"}'::jsonb
     or (select count(*) from pg_catalog.pg_constraint c where c.conrelid='story.edition_slots'::regclass
           and c.convalidated and c.contype='c'
           and (c.conname, pg_catalog.pg_get_constraintdef(c.oid)) in (
             ('edition_slots_kind_check', $kind$CHECK ((kind = ANY (ARRAY['story_edition'::text, 'easy_reader'::text, 'source_reader'::text])))$kind$),
             ('edition_slots_kind_transformation', $transform$CHECK ((((kind = 'story_edition'::text) AND (transformation = 'language_modernization'::text)) OR ((kind = 'easy_reader'::text) AND (transformation = 'level_adaptation'::text)) OR ((kind = 'source_reader'::text) AND (transformation = 'source_preservation'::text) AND (coverage = 'excerpt'::text))))$transform$)
           )) <> 2
  then raise exception 'story:caption_recovery_definition_drift'; end if;

  -- Source reader slots are immutable. Never delete or rewrite one for recovery.
  if exists (select 1 from story.edition_slots where kind = 'source_reader') then
    raise exception 'story:caption_recovery_incompatible_source_reader_slot';
  end if;
  if exists (
    select 1 from story.releases r
      join story.edition_versions v on v.id = r.edition_version_id
     where r.withdrawn_at is null and v.has_assets
  ) then raise exception 'story:caption_recovery_active_media_release'; end if;

  -- Restore the sole changed block of the 20261120230437 publisher in place.
  execute pg_catalog.replace(publish_sql,
    $was$perform story.require_publishable_illustrations(v_version.artifact);$was$,
    $prior$if v_version.has_assets then
    raise exception 'story:assets_not_supported';
  end if;$prior$);
end $recover$;

create or replace function story.current_validator()
returns jsonb
language sql
immutable
set search_path = pg_catalog, pg_temp
as $fn$
  select '{"name": "lcp-story-s2", "contract": "lcp-story/s2@1"}'::jsonb
$fn$;

alter table story.edition_slots
  drop constraint edition_slots_kind_check,
  drop constraint edition_slots_kind_transformation,
  add constraint edition_slots_kind_check check (kind in ('story_edition', 'easy_reader')),
  add constraint edition_slots_kind_transformation check (
    (kind = 'story_edition' and transformation = 'language_modernization')
    or (kind = 'easy_reader' and transformation = 'level_adaptation'));

drop function public.story_unit_media(text,integer) restrict;
drop function story.require_publishable_illustrations(jsonb) restrict;

do $verify$
begin
  if pg_catalog.md5(pg_catalog.pg_get_functiondef('public.story_admin_publish(uuid)'::regprocedure)) is distinct from 'd95d6e2537c40237f0a7357a626a6dc7'
     or pg_catalog.md5(pg_catalog.pg_get_functiondef('story.current_validator()'::regprocedure)) is distinct from '9705d7753f597f1a15db4c125fbf37b7'
     or story.current_validator() is distinct from '{"name":"lcp-story-s2","contract":"lcp-story/s2@1"}'::jsonb
     or pg_catalog.to_regprocedure('public.story_unit_media(text,integer)') is not null
     or pg_catalog.to_regprocedure('story.require_publishable_illustrations(jsonb)') is not null
  then raise exception 'story:caption_recovery_verification_failed'; end if;
end $verify$;
notify pgrst,'reload schema';
