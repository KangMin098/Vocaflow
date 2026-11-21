-- supabase/migrations/20261116133000_lcp_story_measurement_decimal.sql
-- Decimal coverage ratios are measurements, not integer-only edition content.
-- Hash PostgreSQL's deterministic JSONB representation for report idempotency.
-- Existing source/edition/review canonical hashes and all stored rows unchanged.
-- Recovery: quarantine the new Story RPCs; preserve all reports and editions.
create or replace function public.story_admin_store_measurement(p_version_id uuid,p_report jsonb) returns jsonb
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
  report_hash := story.sha256_hex(p_report::text);
  insert into story.measurement_reports(edition_version_id,edition_sha256,report_sha256,report,measured_by)
    values(ev.id,ev.edition_sha256,report_hash,p_report,actor)on conflict(edition_version_id,report_sha256)do nothing;
  return jsonb_build_object('version_id',ev.id,'report_sha256',report_hash);
end $fn$;
revoke all on function public.story_admin_store_measurement(uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.story_admin_store_measurement(uuid,jsonb) to authenticated;
notify pgrst,'reload schema';
