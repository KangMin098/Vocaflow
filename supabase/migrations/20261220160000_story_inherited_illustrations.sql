-- supabase/migrations/20261220160000_story_inherited_illustrations.sql
-- Apply in one transaction after approval. No rows, grants on existing functions,
-- release identities, attestations, review requirements or storage objects change.
set local lock_timeout = '3s';
set local statement_timeout = '60s';
set local search_path = pg_catalog, pg_temp;

-- No draft reviewed under the previous witness may become newly publishable.
-- Hold the writer gate through the transaction so a concurrent insert cannot
-- slip between this check and the publication change.
lock table story.edition_versions in share mode;
do $preflight$
begin
  if exists (
    select 1 from story.edition_versions ev
     where ev.artifact->'assets' @> '[{"kind":"illustration","origin":"inherited_from_source"}]'::jsonb
  ) then raise exception 'story:existing_inherited_illustrations_require_revalidation'; end if;
end $preflight$;

-- Text and translation remain source-wide. Illustration decisions apply only to
-- editions actually reusing a library image. Nothing trusts a snapshot's claim.
create function story.edition_rights_ok(p_source_id uuid, p_version_id uuid)
returns boolean language sql stable set search_path = pg_catalog, pg_temp as $fn$
  select story.source_rights_ok(p_source_id) and exists (
    select 1
      from story.edition_versions ev
      join story.edition_slots es on es.id = ev.slot_id
     where ev.id = p_version_id and es.source_id = p_source_id
       and case
         when not ev.has_assets then true
         when not (ev.artifact->'assets' @> '[{"kind":"illustration","origin":"inherited_from_source"}]'::jsonb) then true
         else exists (
           select 1
             from story.sources s
             join public.library_books lb on lb.id = s.library_book_id
            where s.id = p_source_id
              and s.correspondence = 'library_book_id_source_match'
              and s.snapshot_meta #>> '{edition,source_kind}' = 'library_book'
              and lb.source::text = s.snapshot_meta #>> '{edition,source}'
              and lb.source_id::text = s.snapshot_meta #>> '{edition,source_id}'
              -- Keep in sync with applyBookCatalogGate in library/publish-gate.ts.
              and lb.status = 'published'
              and lb.copyright_safe_in_kr is true
              and lb.published_at is not null
              and (select rd.status
                     from story.rights_decisions rd
                    where rd.source_id = s.id and rd.asset = 'illustration'
                    order by rd.seq desc limit 1) = 'confirmed'
         )
       end
  )
$fn$;
revoke all on function story.edition_rights_ok(uuid,uuid) from public,anon,authenticated,service_role;

-- Preserve the existing authoritative definitions, search paths, locks, ACLs and
-- all non-media checks. Fail atomically if any exact anchor is missing or repeated.
-- No SQL input comes from a client, edition, rights claim or source row.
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
    -- Limit the origin exception to illustrations. All existing media shape,
    -- URL, digest, dimensions, evidence, alignment and unit position checks stay.
    ('story.require_publishable_illustrations(jsonb)',
      $old$a->>'origin' is distinct from 'newly_produced'$old$,
      $new$coalesce(a->>'origin','') not in ('newly_produced','inherited_from_source')
      or (a->>'origin' = 'inherited_from_source' and (
        jsonb_typeof(a->'rights_evidence_ref') is distinct from 'string'
        or a->>'rights_evidence_ref' !~ '[^[:space:]]'
      ))$new$),
    -- Drafts can await a rights decision, but external files cannot claim inheritance.
    ('public.story_admin_submit_edition(uuid,jsonb)',
      $old$v_edition := story.canonical_sha256(p_artifact - 'activities');$old$,
      $new$if p_artifact->'assets' @> '[{"kind":"illustration","origin":"inherited_from_source"}]'::jsonb
     and (v_source.library_book_id is null
       or v_source.correspondence is distinct from 'library_book_id_source_match'
       or v_source.snapshot_meta #>> '{edition,source_kind}' is distinct from 'library_book') then
    raise exception 'story:inherited_illustration_requires_library_book';
  end if;
  v_edition := story.canonical_sha256(p_artifact - 'activities');$new$),
    -- Evaluate after the source lock and existing text/translation gate.
    ('public.story_admin_publish(uuid)',
      $old$from story.required_rights(v_source.id) as rr);$old$,
      $new$from story.required_rights(v_source.id) as rr);
  end if;
  if not story.edition_rights_ok(v_source.id, v_version.id) then
    raise exception 'story:rights_unconfirmed' using detail = 'illustration:unavailable';$new$),
    ('public.story_admin_get_bundle(uuid)',
      'story.source_rights_ok(v_slot.source_id)',
      'story.edition_rights_ok(v_slot.source_id, v_version.id)'),
    -- A slot may have older releases whose media differs from this draft.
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
    if cardinality(string_to_array(definition, target.old_text)) is distinct from 2 then
      raise exception 'story:inheritance_definition_drift:%', signature;
    end if;
    execute replace(definition, target.old_text, target.new_text);
  end loop;
end $patch$;
