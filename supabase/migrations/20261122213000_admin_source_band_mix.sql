-- supabase/migrations/20261122213000_admin_source_band_mix.sql
-- 원천별 띠 분포(읽기 주문 원천 고르기) — 이미 띠 판정된 원장 구간을 원천 × 띠 × band_fit 으로 센 집계.
-- 잣대 exam-band-2.1 · 구간 해시 일치(admin_source_slot_counts 와 같은 조건). 본문 없음 · 읽기 전용 · 관리자 또는 service_role.
-- 화면은 in · edge 를 그 띠의 「맞는 구간」으로, 원천의 전체 판정 구간 수를 분모(표본)로 쓴다.

create or replace function public.admin_source_band_mix()
returns table(source text, exam_band text, band_fit text, n integer)
language plpgsql stable security definer set search_path = public
set statement_timeout = '30s'
as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' and not public.is_admin_or_curator() then
    raise exception 'forbidden' using errcode = '42501'; end if;
  return query
  select la.source, b.exam_band, b.band_fit, count(*)::int
    from public.source_ledger_span_band b
    join public.source_ledger_span s on s.id = b.span_id and s.span_content_sha256 = b.span_content_sha256
    join public.source_ledger l on l.id = s.ledger_id
    join public.library_articles la on la.id = l.article_id
   where b.ruler_version = 'exam-band-2.1'
   group by 1, 2, 3;
end $$;

revoke all on function public.admin_source_band_mix() from public, anon;
grant execute on function public.admin_source_band_mix() to authenticated, service_role;
