-- supabase/migrations/_quarantine_lcp_story_reader_discovery.sql
-- Recovery for reader discovery: close new RPCs, preserve all stored history.
-- Apply only if recovery is required; restoring grants uses the main migration.
revoke all on function public.story_discovery(),public.story_preview_unit(text,integer),public.story_release_extras(text),
 public.story_reading_totals(),public.story_admin_series(),public.story_admin_set_series(text,text,text,integer),
 public.story_admin_measurement(uuid),public.story_admin_store_measurement(uuid,jsonb) from public,anon,authenticated,service_role;
notify pgrst,'reload schema';
