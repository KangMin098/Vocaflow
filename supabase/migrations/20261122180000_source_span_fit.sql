-- supabase/migrations/20261122180000_source_span_fit.sql
-- 작업 S 2단계 · 구간 × 공장 유형 적합 표시(시범 implication). 더하기만.
-- 값은 span_content_sha256 이 지금 구간과 같을 때만 유효. 기준 정의 = docs/source-admin/FIT_RULES.md(rubric 이름으로 묶음).
create table if not exists public.source_span_fit (
  id uuid primary key default gen_random_uuid(),
  span_id uuid not null references public.source_ledger_span(id) on delete restrict,
  type text not null check (type in ('topic','main_point','claim','title','summary','blank','implication',
    'content_match','vocab_choice','grammar_choice','irrelevant','order_choice','insert','long_reference','purpose','mood')),
  fits text not null check (fits in ('yes','no','unsure')),
  reason_ko text not null check (length(btrim(reason_ko)) > 0),
  anchor_en text,
  span_content_sha256 text not null check (span_content_sha256 ~ '^[0-9a-f]{64}$'),
  rubric text not null check (rubric ~ '^fit-[a-z_]+-[0-9]+$'),
  run_id text not null check (run_id ~ '^[A-Za-z0-9-]{3,64}$'),
  judged_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint source_span_fit_once unique (span_id, type, rubric)
);
create index if not exists source_span_fit_type_idx on public.source_span_fit(type, rubric, fits);
alter table public.source_span_fit enable row level security;
revoke all on public.source_span_fit from public, anon, authenticated;
revoke all on public.source_span_fit from service_role;
grant select, insert on public.source_span_fit to service_role;

-- 유형별 최신 rubric(이름 끝 번호가 가장 큰 것) · 해시 일치 · 안 쓴 띠 안 구간 기준.
create or replace function public.admin_source_slot_fit_counts()
returns table(band text, type text, fit_marked int, fit_yes int)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin_or_curator() then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
  with used as (
    select distinct (bi.review_summary -> 'source' ->> 'span_id') as sid
    from public.bank_item bi where bi.review_summary -> 'source' ->> 'span_id' is not null
  ), latest as (
    select distinct on (f.type) f.type, f.rubric
    from public.source_span_fit f
    order by f.type, (substring(f.rubric from '([0-9]+)$'))::int desc
  ), fx as (
    select b.exam_band, f.type, f.fits
    from public.source_span_fit f
    join latest lt on lt.type = f.type and lt.rubric = f.rubric
    join public.source_ledger_span s on s.id = f.span_id and s.span_content_sha256 = f.span_content_sha256
    join public.source_ledger_span_band b on b.span_id = s.id and b.ruler_version = 'exam-band-2.1'
      and b.span_content_sha256 = s.span_content_sha256 and b.band_fit in ('in','edge')
    where not exists (select 1 from used u where u.sid = s.id::text)
  ), bands(band) as (values ('hak1'),('hak2'),('top'),('below')),
  types(type, ord) as (select * from unnest(array['topic','main_point','claim','title','summary','blank','implication',
    'content_match','vocab_choice','grammar_choice','irrelevant','order_choice','insert','long_reference','purpose','mood'])
    with ordinality)
  select bd.band, ty.type,
    (select count(*) from fx where fx.exam_band = bd.band and fx.type = ty.type)::int,
    (select count(*) from fx where fx.exam_band = bd.band and fx.type = ty.type and fx.fits = 'yes')::int
  from bands bd cross join types ty
  order by array_position(array['hak1','hak2','top','below'], bd.band), ty.ord;
end $$;
revoke all on function public.admin_source_slot_fit_counts() from public, anon;
grant execute on function public.admin_source_slot_fit_counts() to authenticated;
