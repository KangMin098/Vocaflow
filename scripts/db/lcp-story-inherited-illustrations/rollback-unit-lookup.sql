-- scripts/db/lcp-story-inherited-illustrations/rollback-unit-lookup.sql
-- One pass per edition. Preserve the full identity, rights and image checks.
set local search_path = pg_catalog,pg_temp;
set local lock_timeout = '3s';
do $patch$
declare
  edit record;
  body text;
  previous_name text;
begin
  for edit in select * from (values
    (1,'story.readable_artifact(text)', $old$    or exists(
      select 1 from story.release_units ru
      left join jsonb_array_elements(ev.artifact->'units') with ordinality as item(value,n)
        on item.n=ru.unit_index+1::bigint
      where ru.release_id=r.id and (
        item.n is null or ru.unit_index >= r.unit_count
        or ru.unit_id is distinct from item.value->>'unit_id'
        or ru.body is distinct from item.value->>'text'
        or ru.unit_title is distinct from item.value->>'title'))$old$, $new$    or exists(select 1 from story.release_units ru where ru.release_id=r.id and (
      ru.unit_index >= r.unit_count
      or ru.unit_id is distinct from ev.artifact->'units'->ru.unit_index->>'unit_id'
      or ru.body is distinct from ev.artifact->'units'->ru.unit_index->>'text'
      or ru.unit_title is distinct from ev.artifact->'units'->ru.unit_index->>'title'))$new$),
    (2,'story.require_publishable_illustrations(jsonb)', $old$uid text; sizes jsonb; position integer;$old$, $new$uid text; u jsonb; position integer;$new$),
    (3,'story.require_publishable_illustrations(jsonb)', $old$  if jsonb_array_length(p_artifact->'assets')=0 then return; end if;
  if jsonb_typeof(p_artifact->'units') is distinct from 'array' then
    raise exception 'story:asset_position_invalid';
  end if;
  select jsonb_object_agg(u->>'unit_id',cardinality(string_to_array(u->>'text',E'\n\n')))
    into sizes from jsonb_array_elements(p_artifact->'units') u
    where jsonb_typeof(u->'unit_id')='string' and jsonb_typeof(u->'text')='string';
  if (select count(*) from jsonb_object_keys(sizes)) <> jsonb_array_length(p_artifact->'units') then
    raise exception 'story:asset_position_invalid';
  end if;
  for a in select value from jsonb_array_elements(p_artifact->'assets') loop$old$, $new$  for a in select value from jsonb_array_elements(p_artifact->'assets') loop$new$),
    (4,'story.require_publishable_illustrations(jsonb)', $old$      if (sizes->>uid) is null or position >= (sizes->>uid)::integer then$old$, $new$      select value into u from jsonb_array_elements(p_artifact->'units') where value->>'unit_id'=uid;
      if not found or position >= cardinality(string_to_array(u->>'text',E'\n\n')) then$new$)
  ) as changes(seq, signature, before_text, after_text) order by seq
  loop
    if previous_name is distinct from edit.signature then
      if previous_name is not null then execute body; end if;
      previous_name := edit.signature;
      body := replace(pg_get_functiondef(edit.signature::regprocedure),chr(13),'');
    end if;
    if cardinality(string_to_array(body, edit.before_text)) is distinct from 2
      or (strpos(edit.before_text,edit.after_text)=0 and strpos(body,edit.after_text) <> 0) then
      raise exception 'story:unit_lookup_definition_drift:%',edit.signature;
    end if;
    body := replace(body,edit.before_text,edit.after_text);
  end loop;
  execute body;
end $patch$;
