-- supabase/migrations/20261122221000_admin_csat_origin_kinds.sql
-- 기출 원천 종류(19:10 ②) — 관리자 화면 「원천 자리표 · 갈래 기준」 탭의 「기출 원천 종류」 절이 부른다.
-- knowledge_csat_origins 가운데 서지가 있는(source_title not null) 행을 집계만 낸다(제목 · 저자 · 기출 문장은 내지 않음).
--   scope = 'all'  : 원천 하나를 한 번 — source_kind × audience_level × oa_status × field × 연대 묶음 수.
--   scope = 'type' : 원천의 item_ids → csat_items.type_id(같은 유형은 한 번 · 장문 세트는 유형마다) — 유형 × 같은 묶음 수.
--                    유형을 못 찾으면 type_id = 'unknown_type'.
-- 같은 셈: scripts/source-genre/origins-summary.mjs(연대 = 1990s 꼴 · 연도 없음 'unknown' · 판정 값 null 은 그대로 null).
-- 읽기 전용 · 관리자(admin · curator) 또는 service_role 만. 20261122220000(source_kind 등 열) 뒤에 적용한다.

create or replace function public.admin_csat_origin_kinds()
returns table(scope text, type_id text, type_name text, source_kind text, audience_level text, oa_status text, field text, decade text, n int)
language plpgsql stable security definer set search_path = public as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' and not public.is_admin_or_curator() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
  with o as (
    select k.passage_sha256, k.item_ids, k.source_kind, k.audience_level, k.oa_status, k.field,
           case when k.source_year is null then 'unknown' else ((k.source_year / 10) * 10)::text || 's' end as decade
      from public.knowledge_csat_origins k
     where k.source_title is not null
  ), ot as (
    select o.source_kind, o.audience_level, o.oa_status, o.field, o.decade, coalesce(t.type_id, 'unknown_type') as type_id
      from o
      left join lateral (
        select distinct i.type_id from unnest(o.item_ids) as x(id) join public.csat_items i on i.id::text = x.id
      ) t on true
  )
  select 'all'::text, null::text, null::text, o.source_kind, o.audience_level, o.oa_status, o.field, o.decade, count(*)::int
    from o group by o.source_kind, o.audience_level, o.oa_status, o.field, o.decade
  union all
  select 'type'::text, ot.type_id, ct.name, ot.source_kind, ot.audience_level, ot.oa_status, ot.field, ot.decade, count(*)::int
    from ot left join public.csat_types ct on ct.id = ot.type_id
   group by ot.type_id, ct.name, ot.source_kind, ot.audience_level, ot.oa_status, ot.field, ot.decade;
end $$;

revoke all on function public.admin_csat_origin_kinds() from public, anon;
grant execute on function public.admin_csat_origin_kinds() to authenticated, service_role;
