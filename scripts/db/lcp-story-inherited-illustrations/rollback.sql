-- scripts/db/lcp-story-inherited-illustrations/rollback.sql
-- Run in a single transaction. Refuse until an administrator withdraws every
-- active inherited release using the existing audited withdrawal RPC.
-- Recovery only after separate approval. Restore existing functions, retain unused private helper.
set local lock_timeout = '3s';
set local statement_timeout = '60s';
set local search_path = pg_catalog, pg_temp;
lock table story.releases in share mode;
do $safety$
begin
  if exists (select 1 from story.releases r join story.edition_versions ev on ev.id=r.edition_version_id
      where r.withdrawn_at is null and ev.artifact->'assets' @> '[{"kind":"illustration","origin":"inherited_from_source"}]'::jsonb)
  then raise exception 'story:withdraw_inherited_releases_before_recovery'; end if;
end $safety$;
do $patch$
declare
  target record;
  definition text;
  signature regprocedure;
begin
  if story.current_validator() is distinct from '{"name":"lcp-story-s2","contract":"lcp-story/s2@2"}'::jsonb
     or strpos(pg_get_functiondef('public.story_unit_media(text,integer)'::regprocedure),
               'perform story.require_publishable_illustrations(artifact);') = 0
     or strpos(pg_get_functiondef('public.story_unit_media(text,integer)'::regprocedure),
               'story.readable_artifact(p_release_key)') = 0
  then raise exception 'story:inheritance_baseline_drift'; end if;

  for target in select * from (values
    ('story.require_publishable_illustrations(jsonb)',
      $old$a->>'origin' is distinct from 'newly_produced'$old$,
      $new$coalesce(a->>'origin','') not in ('newly_produced','inherited_from_source')
      or (a->>'origin' = 'inherited_from_source' and (
        jsonb_typeof(a->'rights_evidence_ref') is distinct from 'string'
        or a->>'rights_evidence_ref' !~ '[^[:space:]]'
      ))$new$),
    ('public.story_admin_submit_edition(uuid,jsonb)',
      $old$v_edition := story.canonical_sha256(p_artifact - 'activities');$old$,
      $new$if p_artifact->'assets' @> '[{"kind":"illustration","origin":"inherited_from_source"}]'::jsonb
     and (v_source.library_book_id is null
       or v_source.correspondence is distinct from 'library_book_id_source_match'
       or v_source.snapshot_meta #>> '{edition,source_kind}' is distinct from 'library_book') then
    raise exception 'story:inherited_illustration_requires_library_book';
  end if;
  v_edition := story.canonical_sha256(p_artifact - 'activities');$new$),
    ('public.story_admin_publish(uuid)',
      $old$from story.required_rights(v_source.id) as rr);$old$,
      $new$from story.required_rights(v_source.id) as rr);
  end if;
  if not story.edition_rights_ok(v_source.id, v_version.id) then
    raise exception 'story:rights_unconfirmed' using detail = 'illustration:unavailable';$new$),
    ('public.story_admin_get_bundle(uuid)',
      'story.source_rights_ok(v_slot.source_id)',
      'story.edition_rights_ok(v_slot.source_id, v_version.id)'),
    ('public.story_admin_get_bundle(uuid)',
      'rl.withdrawn_at is null and v_rights_ok',
      'rl.withdrawn_at is null and story.edition_rights_ok(rl.source_id, rl.edition_version_id)'),
    ('story.readable_artifact(text)',
      'story.source_rights_ok(r.source_id)',
      'story.edition_rights_ok(r.source_id, r.edition_version_id)'),
    ('public.story_catalog()',
      'story.source_rights_ok(rl.source_id)',
      'story.edition_rights_ok(rl.source_id, rl.edition_version_id)'),
    ('public.story_my_progress()',
      'story.source_rights_ok(rl.source_id)',
      'story.edition_rights_ok(rl.source_id, rl.edition_version_id)'),
    ('public.story_release_guidance(text)',
      'story.source_rights_ok(rl.source_id)',
      'story.edition_rights_ok(rl.source_id, rl.edition_version_id)'),
    ('public.story_read_unit(text,integer)',
      'story.source_rights_ok(v_release.source_id)',
      'story.edition_rights_ok(v_release.source_id, v_release.edition_version_id)'),
    ('public.story_record_position(text,integer)',
      'story.source_rights_ok(v_release.source_id)',
      'story.edition_rights_ok(v_release.source_id, v_release.edition_version_id)'),
    ('public.story_complete_unit(text,integer)',
      'story.source_rights_ok(v_release.source_id)',
      'story.edition_rights_ok(v_release.source_id, v_release.edition_version_id)'),
    ('public.story_reader_context(text,integer)',
      'story.source_rights_ok(v_release.source_id)',
      'story.edition_rights_ok(v_release.source_id, v_release.edition_version_id)'),
    ('public.story_unit_context_notes(text,integer)',
      'story.source_rights_ok(v_release.source_id)',
      'story.edition_rights_ok(v_release.source_id, v_release.edition_version_id)'),
    ('public.story_unit_activity(text,text,text)',
      'story.source_rights_ok(v_release.source_id)',
      'story.edition_rights_ok(v_release.source_id, v_release.edition_version_id)')
  ) as edits(name, old_text, new_text)
  loop
    signature := target.name::regprocedure;
    definition := pg_get_functiondef(signature);
    if cardinality(string_to_array(definition, target.new_text)) is distinct from 2 then
      raise exception 'story:inheritance_definition_drift:%', signature;
    end if;
    execute replace(definition, target.new_text, target.old_text);
  end loop;
end $patch$;
