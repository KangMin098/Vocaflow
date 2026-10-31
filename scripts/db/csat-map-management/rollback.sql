-- scripts/db/csat-map-management/rollback.sql
-- Quarantine only: preserve definitions, releases, drafts, events and all learner records.
-- Separate approval is required before running this recovery SQL.
begin;
revoke execute on function public.csat_map_command(uuid,text,jsonb) from service_role;
update public.csat_map_control set active_release = null, revision = revision + 1 where singleton;
commit;
