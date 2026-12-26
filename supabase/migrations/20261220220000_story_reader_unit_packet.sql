-- supabase/migrations/20261220220000_story_reader_unit_packet.sql
-- One statement snapshot. Only the authenticated entry point accepts external inputs.
set local search_path=pg_catalog,pg_temp;
set local lock_timeout='3s';

-- Reuse the deployed allowlists verbatim, passing the already verified artifact privately.
-- Fail on drift instead of copying an unknown function. No input JSON is accepted by the API.
do $patch$
declare spec record; body text;
begin
  for spec in select * from (values
    ('story_unit_media(text,integer)','680abe9e486ee3c368e591fc75fb512d','packet_media','p_release_key text,p_unit_index integer'),
    ('story_unit_reading_supports(text,integer)','d1b3012f01bb5bae21c9362114325283','packet_supports','p_release_key text,p_unit_index integer'),
    ('story_release_extras(text)','81308b93b454bce379b44c94d57356a3','packet_extras','p_release_key text')
  ) t(sig,expected,helper,args) loop
    select replace(prosrc,chr(13),'') into body from pg_proc where oid=('public.'||spec.sig)::regprocedure;
    if md5(body) is distinct from spec.expected or
       cardinality(string_to_array(body,'story.readable_artifact(p_release_key)')) is distinct from 2 then
      raise exception 'story:packet_definition_drift:%',spec.sig;
    end if;
    execute format('create function story.%I(%s,p_verified jsonb) returns jsonb language plpgsql stable security invoker set search_path=pg_catalog,pg_temp as %L',
      spec.helper,spec.args,replace(body,'story.readable_artifact(p_release_key)','p_verified'));
    execute format('revoke all on function story.%I(%s,p_verified jsonb) from public,anon,authenticated,service_role',spec.helper,spec.args);
  end loop;
end $patch$;

create function public.story_reader_unit_packet(p_release_key text,p_unit_index integer)
returns jsonb language plpgsql stable security definer set search_path=pg_catalog,pg_temp as $fn$
declare
  ctx jsonb; units jsonb; artifact jsonb; media jsonb; notes jsonb; supports jsonb; extras jsonb; shelf jsonb;
begin
  perform story.require_learner();
  ctx := public.story_reader_context(p_release_key,p_unit_index);
  select jsonb_agg(to_jsonb(u)) into units from public.story_read_unit(p_release_key,p_unit_index) u;
  artifact := story.readable_artifact(p_release_key);
  media := story.packet_media(p_release_key,p_unit_index,artifact);
  -- Optional projections may be unavailable. Discard the entire packet in that
  -- case and let the original reader recheck rights and load parts separately.
  begin
    notes := public.story_unit_context_notes(p_release_key,p_unit_index);
    supports := story.packet_supports(p_release_key,p_unit_index,artifact);
    extras := story.packet_extras(p_release_key,artifact);
    shelf := public.story_discovery();
  exception
    when insufficient_privilege then raise;
    when others then
      if sqlerrm in ('story:release_unavailable','story:account_blocked','story:auth_required','story:reader_context_mismatch') then raise; end if;
      return null;
  end;
  if not exists(select from jsonb_array_elements(shelf) c where c->>'release_key'=p_release_key) then
    raise exception 'story:release_unavailable';
  end if;
  return jsonb_build_object('story_reader_context',ctx,'story_read_unit',units,
    'story_unit_media',media,'story_unit_context_notes',notes,'story_unit_reading_supports',supports,
    'story_release_extras',extras,'story_discovery',shelf);
end $fn$;
revoke all on function public.story_reader_unit_packet(text,integer) from public,anon,authenticated,service_role;
grant execute on function public.story_reader_unit_packet(text,integer) to authenticated;
