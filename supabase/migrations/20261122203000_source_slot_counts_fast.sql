-- supabase/migrations/20261122203000_source_slot_counts_fast.sql
-- admin_source_slot_counts 속도: 칸(64) × 부분질의 3 = 192번 sb 를 훑던 것을 (띠, 유형, 쓰임) 한 번 집계로 바꾼다.
-- 쓰임은 left join 대신 해시 부분질의(in) — 행 수 어림이 1 이라 중첩 반복(2,650만 비교)이 되던 것을 막는다.
-- 반환 꼴 · 값 그대로(같은 조건 · 같은 순서). 쓰임 여부는 bank_item 의 span_id 를 한 번 모은 집합으로 본다.

create or replace function public.admin_source_slot_counts()
returns table(band text, type text, typed_spans integer, all_spans integer, used_spans integer)
language plpgsql stable security definer set search_path = public
set statement_timeout = '30s'
as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' and not public.is_admin_or_curator() then
    raise exception 'forbidden' using errcode = '42501'; end if;
  return query
  with used as (
    select distinct (bi.review_summary -> 'source' ->> 'span_id') as sid
    from public.bank_item bi where bi.review_summary -> 'source' ->> 'span_id' is not null
  ), agg as (
    select b.exam_band as bd, b.as_type, (s.id::text in (select u.sid from used u)) as is_used, count(*)::int as n
    from public.source_ledger_span_band b
    join public.source_ledger_span s on s.id = b.span_id and s.span_content_sha256 = b.span_content_sha256
    where b.ruler_version = 'exam-band-2.1' and b.band_fit in ('in','edge')
    group by 1, 2, 3
  ), typed as (
    select a.bd, public.source_slot_type_of(a.as_type) as t, a.is_used, sum(a.n)::int as n
    from agg a group by 1, 2, 3
  ), band_all as (
    select t.bd, sum(t.n) filter (where not t.is_used)::int as n from typed t group by 1
  ), bands(band, bord) as (values ('hak1', 1), ('hak2', 2), ('top', 3), ('below', 4)),
  types(type, ord) as (select * from unnest(array['topic','main_point','claim','title','summary','blank','implication',
    'content_match','vocab_choice','grammar_choice','irrelevant','order_choice','insert','long_reference','purpose','mood'])
    with ordinality)
  select bd.band, ty.type,
    coalesce((select x.n from typed x where x.bd = bd.band and x.t = ty.type and not x.is_used), 0)::int,
    coalesce((select ba.n from band_all ba where ba.bd = bd.band), 0)::int,
    coalesce((select x.n from typed x where x.bd = bd.band and x.t = ty.type and x.is_used), 0)::int
  from bands bd cross join types ty
  order by bd.bord, ty.ord;
end $$;
