-- supabase/migrations/20261122195000_source_slot_rpcs_service_role.sql
-- 작업 S · 오늘 만든 원천 자리표 RPC 를 다른 admin 화면과 같은 길(requireAdmin 뒤 서비스 역할 createAdminClient)로 부르게 한다.
--   ① 관리자 검사: 서비스 역할이면 통과, 아니면 is_admin_or_curator() — 본문은 그대로, 검사 줄만 바꿔 create or replace.
--   ② EXECUTE 를 service_role 에 더한다(anon 은 열지 않는다).
-- 대상: public 의 admin_source_% · admin_set_source_% (2026-11-22 작업 S 가 만든 함수만 — 이름으로 고르고 검사 줄이 있는 것만 바꾼다).
-- updated_by(source_demand_plan · source_slot_settings)는 nullable 이라 서비스 역할 호출에서 null 로 남는다.
do $$
declare r record; def text; n int := 0;
begin
  for r in
    select p.oid, p.proname, pg_get_function_identity_arguments(p.oid) as args
    from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
    where ns.nspname = 'public'
      and (p.proname like 'admin\_source\_%' or p.proname like 'admin\_set\_source\_%')
      and p.proname in ('admin_source_slot_counts','admin_source_slot_spans','admin_source_yield','admin_source_ledger_gaps',
        'admin_source_demand_plans','admin_set_source_demand_plan','admin_source_slot_fit_counts','admin_source_span_fits',
        'admin_source_demand_plans_v2','admin_set_source_demand_plan_v2','admin_source_slot_settings',
        'admin_set_source_slot_setting','admin_set_source_slot_reuse_rule')
  loop
    def := pg_get_functiondef(r.oid);
    if position('if not public.is_admin_or_curator() then' in def) > 0 then
      def := replace(def, 'if not public.is_admin_or_curator() then',
        'if coalesce(auth.role(), '''') <> ''service_role'' and not public.is_admin_or_curator() then');
      execute def;
      n := n + 1;
    end if;
    execute format('grant execute on function public.%I(%s) to service_role', r.proname, r.args);
  end loop;
  raise notice 'guard rewritten: %', n;
end $$;
