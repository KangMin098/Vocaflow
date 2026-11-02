-- D:/workspace/Vocaflow-AI-Control/runtime/execution-coordinator/r0-trial-link-pilot-prep/db-snapshot.pilot.sql
-- R0-TRIAL-LINK-LOOPBACK-PILOT-20261101-2D3E3440-ISOLATED — READ-ONLY snapshot. SELECT only; no DDL, no DML, no function calls with side effects.
-- Run twice through the existing read-only Supabase MCP execute_sql on project jajenrevcbmrpaliomxv:
--   before the run -> save the single JSON value as before.json ; >= 5 s after the last request -> after.json.
-- Output holds counts, booleans and definition hashes only — no user ids, emails, tokens or row contents.
select jsonb_build_object(
  'snapshot_sql', 'db-snapshot.pilot.sql',
  'taken_at', now(),
  'project_db', current_database(),
  'tables_present', (
    select jsonb_object_agg(t, to_regclass('public.' || t) is not null)
    from unnest(array['fit_trial_chains','fit_trial_tokens','fit_trial_records','fit_trial_pending','fit_trial_claims']) t
  ),
  'fit_trial_functions', (
    select jsonb_build_object(
      'total', count(*),
      'service_role_exec', count(*) filter (where has_function_privilege('service_role', p.oid, 'EXECUTE')),
      'anon_or_authenticated_exec', count(*) filter (where has_function_privilege('anon', p.oid, 'EXECUTE') or has_function_privilege('authenticated', p.oid, 'EXECUTE')),
      'rpcs_service_role', (
        select jsonb_object_agg(f, exists (select 1 from pg_proc q join pg_namespace m on m.oid = q.pronamespace
          where m.nspname = 'public' and q.proname = f and has_function_privilege('service_role', q.oid, 'EXECUTE')))
        from unnest(array['fit_trial_record','fit_trial_prepare','fit_trial_pending_summary','fit_trial_claim','fit_trial_decline','fit_trial_abandon','fit_trial_withdraw','fit_trial_result']) f
      ),
      'internal_not_service_role', (
        select jsonb_object_agg(f, exists (select 1 from pg_proc q join pg_namespace m on m.oid = q.pronamespace
          where m.nspname = 'public' and q.proname = f and not has_function_privilege('service_role', q.oid, 'EXECUTE')))
        from unnest(array['fit_trial_freeze','fit_trial_summary']) f
      )
    )
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname like 'fit\_trial\_%'
  ),
  'd2_link_events_allowed', (
    select coalesce(bool_and(pg_get_constraintdef(c.oid) like '%fit_trial_link_opened%' and pg_get_constraintdef(c.oid) like '%fit_trial_link_action%'), false)
    from pg_constraint c where c.conrelid = 'public.funnel_events'::regclass and c.conname = 'funnel_events_event_check'
  ),
  'funnel_check_sha256', (
    select encode(sha256(convert_to(pg_get_constraintdef(c.oid), 'UTF8')), 'hex') from pg_constraint c
    where c.conrelid = 'public.funnel_events'::regclass and c.conname = 'funnel_events_event_check'
  ),
  'cohort_learners_present', (
    select count(*) from auth.users u
    where u.raw_app_meta_data ->> 'vfc_actor' = 'ai_development' and u.raw_app_meta_data ->> 'vfc_dev_run' = 'lcp-story-dev-e2e-20261026-01'
  ),
  'stats', (
    select jsonb_object_agg(s.relname, jsonb_build_object('ins', s.n_tup_ins, 'upd', s.n_tup_upd, 'del', s.n_tup_del, 'live', s.n_live_tup))
    from pg_stat_user_tables s where s.schemaname = 'public'
  ),
  'fit_trial_rows', jsonb_build_object(
    'chains', (select count(*) from public.fit_trial_chains),
    'records', (select count(*) from public.fit_trial_records),
    'records_owned', (select count(*) from public.fit_trial_records where user_id is not null),
    'claims', (select count(*) from public.fit_trial_claims),
    'claims_withdrawn', (select count(*) from public.fit_trial_claims where withdrawn_at is not null)
  ),
  'funnel_recent_by_event', (
    select coalesce(jsonb_object_agg(event, n), '{}'::jsonb) from (
      select event, count(*) n from public.funnel_events where occurred_at > now() - interval '30 minutes' group by event
    ) x
  )
) as snapshot;
-- NOTE: the 'fit_trial_rows' block fails if the tables are absent. In that case run the query once with that block removed,
--       record tables_present=false and STOP (NOT_READY: proposed.apply.sql is not applied; that needs its own DB approval).
