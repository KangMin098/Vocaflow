-- supabase/migrations/20261117095000_story_unit_reading_supports.sql
-- Read approved, unit-bound learner wording only. No edition/review/release row changes.
create function public.story_unit_reading_supports(p_release_key text, p_unit_index integer)
returns jsonb
language plpgsql stable security definer
set search_path = pg_catalog, pg_temp
as $function$
declare
  artifact jsonb;
  unit jsonb;
  glossary jsonb;
  notes jsonb;
begin
  if auth.uid() is null then
    if p_unit_index is distinct from 0 then
      raise exception 'story:auth_required' using errcode = '42501';
    end if;
  else
    perform story.require_learner();
  end if;
  if p_unit_index is null or p_unit_index < 0 then
    raise exception 'story:unit_not_found' using errcode = '22023';
  end if;
  artifact := story.readable_artifact(p_release_key);
  unit := artifact->'units'->p_unit_index;
  if unit is null or jsonb_typeof(unit) is distinct from 'object' then
    raise exception 'story:unit_not_found' using errcode = '22023';
  end if;
  with bound as (
    select entry, ordinal,
      row_number() over (
        partition by (entry->>'operation'='gloss'), entry->>'learner_note' order by ordinal
      ) as same_wording
    from jsonb_array_elements(artifact->'change_log') with ordinality changes(entry, ordinal)
    where jsonb_typeof(entry->'learner_note') = 'string'
      and btrim(entry->>'learner_note') <> ''
      and entry->'unit_ids' ? (unit->>'unit_id')
  )
  select
    coalesce(jsonb_agg(jsonb_build_object('id',entry->>'change_id','text',entry->>'learner_note') order by ordinal)
      filter (where entry->>'operation'='gloss' and same_wording=1),'[]'::jsonb),
    coalesce(jsonb_agg(jsonb_build_object('id',entry->>'change_id','text',entry->>'learner_note') order by ordinal)
      filter (where entry->>'operation'<>'gloss' and same_wording=1),'[]'::jsonb)
    into glossary, notes
  from bound;
  return jsonb_build_object('release_key',p_release_key,'unit_index',p_unit_index,
    'glosses',glossary,'context_notes',notes);
end;
$function$;

revoke all on function public.story_unit_reading_supports(text,integer) from public, anon, authenticated, service_role;
grant execute on function public.story_unit_reading_supports(text,integer) to anon, authenticated;
comment on function public.story_unit_reading_supports(text,integer) is
  'Approved per-unit gloss and context wording; anonymous preview only at index zero, guarded learner access afterward.';
