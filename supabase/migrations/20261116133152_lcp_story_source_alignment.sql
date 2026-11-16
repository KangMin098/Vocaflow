-- supabase/migrations/20261116134000_lcp_story_source_alignment.sql
-- Source paragraph positions are comparable only for the same source text hash.
-- Add the published source text hash to answer-free extras; no stored row writes.
-- Recovery: quarantine the new Story RPCs, preserving all content and history.
create or replace function public.story_release_extras(p_release_key text) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog,pg_temp as $fn$
declare a jsonb; units jsonb; activities jsonb; source_hash text;
begin
  if auth.uid() is not null then perform story.require_learner(); end if;
  a := story.readable_artifact(p_release_key);
  select source_text_sha256 into source_hash from story.releases where release_key=p_release_key;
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
  return jsonb_build_object('release_key',p_release_key,'source_text_sha256',source_hash,'units',units,'activities',activities);
end $fn$;
revoke all on function public.story_release_extras(text) from public,anon,authenticated,service_role;
grant execute on function public.story_release_extras(text) to anon,authenticated;
notify pgrst,'reload schema';
