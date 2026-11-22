-- supabase/migrations/20261122205000_admin_csat_genre_baseline.sql
-- 기출 갈래 기준(SOURCE_FINAL_GOAL ★★ · 17:24 ①) — 관리자 화면 「원천 자리표 · 갈래 기준」 탭이 부른다.
-- in_scope 기출 문항 × csat_item_genre(없으면 null = 아직 판정 안 됨)를 유형 × mode × field × register × abstraction 으로 묶은 집계만 낸다.
-- 같은 집계: scripts/source-genre/genre-baseline.mjs · docs/source-admin/GENRE_BASELINE.md(in_scope · 판정 안 됨 = 네 열 가운데 null · 낱말 평균 = 낱말 있는 문항만).
-- 지문 · 발문 · 선지 본문은 내지 않는다. 읽기 전용 · 관리자(admin · curator) 또는 service_role 만.

create or replace function public.admin_csat_genre_baseline()
returns table(type_id text, type_name text, retired boolean, mode text, field text, register text, abstraction text, n int, words numeric, words_n int)
language plpgsql stable security definer set search_path = public as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' and not public.is_admin_or_curator() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
  select i.type_id, t.name, coalesce(t.status = 'retired', false), g.mode, g.field, g.register, g.abstraction,
         count(*)::int as n,
         round(avg(g.words), 1) as words,
         count(g.words)::int as words_n
    from public.csat_items i
    left join public.csat_types t on t.id = i.type_id
    left join public.csat_item_genre g on g.item_id = i.id
   where i.in_scope
   group by i.type_id, t.name, t.status, g.mode, g.field, g.register, g.abstraction;
end $$;

revoke all on function public.admin_csat_genre_baseline() from public, anon;
grant execute on function public.admin_csat_genre_baseline() to authenticated, service_role;
