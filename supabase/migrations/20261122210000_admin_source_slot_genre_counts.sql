-- supabase/migrations/20261122210000_admin_source_slot_genre_counts.sql
-- 자리표 갈래 차원(17:45) — 자리(띠 × 유형)마다 아직 안 쓴 원장 띠 안 구간의 지금 genre 수.
-- 셈은 admin_source_slot_counts(20261122203000)와 같다: 잣대 exam-band-2.1 · band_fit in/edge · 구간 해시 일치 · bank_item 이 쓴 구간 뺌 ·
-- 유형 = source_slot_type_of(as_type). type '*' = 그 띠 전체(어휘 · 어법처럼 아무 설명문으로 서는 유형용).
-- scripts/source-genre/genre-shortfall.mjs 의 「보유」와 같은 값. 집계만 반환(본문 없음) · 읽기 전용 · 관리자 또는 service_role.

create or replace function public.admin_source_slot_genre_counts()
returns table(band text, type text, genre text, n integer)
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
    select b.exam_band as bd, public.source_slot_type_of(b.as_type) as t, s.genre as g, count(*)::int as c
    from public.source_ledger_span_band b
    join public.source_ledger_span s on s.id = b.span_id and s.span_content_sha256 = b.span_content_sha256
    where b.ruler_version = 'exam-band-2.1' and b.band_fit in ('in','edge')
      and s.id::text not in (select u.sid from used u)
    group by 1, 2, 3
  )
  select a.bd, a.t, a.g, sum(a.c)::int from agg a where a.t is not null group by 1, 2, 3
  union all
  select a.bd, '*'::text, a.g, sum(a.c)::int from agg a group by 1, 3;
end $$;

revoke all on function public.admin_source_slot_genre_counts() from public, anon;
grant execute on function public.admin_source_slot_genre_counts() to authenticated, service_role;
