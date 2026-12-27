-- scripts/db/play-rls-audit/query.sql
-- Play 표·함수 권한 검사(읽기 전용 · 카탈로그만 읽는다 — 행 데이터는 읽지 않는다).
-- 결과: 한 행 · 한 칸(audit jsonb) = { tables: [...], functions: [...] }. 판정은 judge.mjs 가 한다.
-- 실행: run.mjs(직접 접속, READ ONLY 트랜잭션) 또는 Supabase MCP execute_sql 로 이 파일을 그대로 돌리고 결과를 run.mjs --from 으로 판정.
-- 권한은 information_schema 가 아니라 relacl/proacl 을 직접 푼다(보는 역할에 따라 information_schema 가 줄을 숨긴다 · PUBLIC 도 잡는다).
with t as (
  select c.oid, c.relname, c.relkind, c.relrowsecurity, c.relforcerowsecurity, c.relacl
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r', 'p', 'v', 'm', 'f')
    and (c.relname like 'play\_%' or c.relname like 'kids\_%')
), g as (
  select t.oid, case when a.grantee = 0 then 'PUBLIC' else a.grantee::regrole::text end as grantee, a.privilege_type
  from t cross join lateral aclexplode(coalesce(t.relacl, acldefault('r', (select relowner from pg_class where oid = t.oid)))) a
), f as (
  select p.oid, p.proname, p.prosecdef,
    pg_get_function_identity_arguments(p.oid) as args,
    has_function_privilege('anon', p.oid, 'EXECUTE') as anon_exec,
    has_function_privilege('authenticated', p.oid, 'EXECUTE') as auth_exec
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and (p.proname like 'play\_%' or p.proname like 'kids\_%')
)
select jsonb_build_object(
  'tables', coalesce((select jsonb_agg(jsonb_build_object(
      'name', t.relname, 'kind', t.relkind, 'rls', t.relrowsecurity, 'force_rls', t.relforcerowsecurity,
      'grants', coalesce((select jsonb_agg(jsonb_build_object('grantee', g.grantee, 'privilege', g.privilege_type) order by g.grantee, g.privilege_type)
                          from g where g.oid = t.oid and g.grantee in ('anon', 'authenticated', 'PUBLIC')), '[]'::jsonb),
      'policies', coalesce((select jsonb_agg(jsonb_build_object(
                              'name', p.polname, 'cmd', p.polcmd,
                              'roles', (select coalesce(jsonb_agg(case when r = 0 then 'PUBLIC' else r::regrole::text end), '[]'::jsonb) from unnest(p.polroles) r),
                              'qual', pg_get_expr(p.polqual, p.polrelid), 'check', pg_get_expr(p.polwithcheck, p.polrelid)) order by p.polname)
                            from pg_policy p where p.polrelid = t.oid), '[]'::jsonb)
    ) order by t.relname) from t), '[]'::jsonb),
  'functions', coalesce((select jsonb_agg(jsonb_build_object(
      'name', f.proname, 'args', f.args, 'security_definer', f.prosecdef, 'anon_exec', f.anon_exec, 'auth_exec', f.auth_exec
    ) order by f.proname, f.args) from f), '[]'::jsonb)
) as audit;
