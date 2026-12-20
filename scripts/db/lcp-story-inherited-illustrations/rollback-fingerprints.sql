-- scripts/db/lcp-story-inherited-illustrations/rollback-fingerprints.sql
set local search_path=pg_catalog,pg_temp;
set local lock_timeout='3s';
set local statement_timeout='100s';
lock table story.edition_versions in share row exclusive mode;
-- Preserve all rows and leave private helpers dormant.
alter table story.edition_versions disable trigger edition_reader_fingerprint;

do $patch$
declare edit record; def text; before_rows jsonb := public.story_discovery();
begin
  for edit in select * from (values
    ('story.edition_rights_ok(uuid,uuid)',$old$coalesce((select fp.inherited from story.reader_fingerprints fp where fp.version_id=ev.id),ev.artifact->'assets' @> '[{"kind":"illustration","origin":"inherited_from_source"}]'::jsonb)$old$,$new$ev.artifact->'assets' @> '[{"kind":"illustration","origin":"inherited_from_source"}]'::jsonb$new$),
    ('story.readable_artifact(text)',$old$story.reader_edition_sha(ev.id,ev.artifact-'activities')$old$,$new$story.canonical_sha256(ev.artifact-'activities')$new$),
    ('public.story_unit_context_notes(text,integer)',$old$story.reader_edition_sha(v_release.edition_version_id,v_artifact - 'activities')$old$,$new$story.canonical_sha256(v_artifact - 'activities')$new$),
    ('public.story_discovery()',$old$
declare result jsonb; missing boolean;
begin
  select coalesce(jsonb_agg((to_jsonb(c)-'ordinality') || jsonb_build_object(
      'total_words',dm.total_words,'series_key',a.series_key,'series_title',a.title,
      'series_position',a.position) order by c.ordinality),'[]'::jsonb),bool_or(dm.release_id is null)
    into result,missing
    from public.story_catalog() with ordinality c
    left join story.releases r on r.release_key=c.release_key
    left join story.release_discovery_metadata dm on dm.release_id=r.id
    left join lateral (select series_key,title,position from story.series_arrangements
      where release_id=r.id order by seq desc limit 1) a on true;
  if missing then raise exception 'story:discovery_metadata_missing'; end if;
  return result;
end $old$,$new$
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
$new$)
  ) as changes(signature,src,dst) loop
    def:=replace(pg_get_functiondef(edit.signature::regprocedure),chr(13),'');
    if cardinality(string_to_array(def,edit.src)) is distinct from 2 or strpos(def,edit.dst)>0 and strpos(edit.src,edit.dst)=0 then
      raise exception 'story:fingerprint_definition_drift:%',edit.signature;
    end if;
    execute replace(def,edit.src,edit.dst);
  end loop;
  if public.story_discovery() is distinct from before_rows then raise exception 'story:discovery_changed'; end if;
end $patch$;
