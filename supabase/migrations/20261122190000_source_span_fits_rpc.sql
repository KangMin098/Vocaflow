-- supabase/migrations/20261122190000_source_span_fits_rpc.sql
-- 작업 S · 자리 상세 목록의 유형 적합 표시 열(s-ui 계약). 읽기 전용 · 더하기만.
-- 그 유형의 최신 rubric · fit 해시 = 지금 구간 해시 · 띠(exam-band-2.1) 가 p_band 인 구간만. 표시 없는 구간은 행을 내지 않는다.
create or replace function public.admin_source_span_fits(p_band text, p_type text)
returns table(span_id text, fit text, reason text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin_or_curator() then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
  with latest as (
    select f.rubric from public.source_span_fit f where f.type = p_type
    order by (substring(f.rubric from '([0-9]+)$'))::int desc limit 1
  )
  select f.span_id::text, f.fits, f.reason_ko
  from public.source_span_fit f
  join latest lt on lt.rubric = f.rubric
  join public.source_ledger_span s on s.id = f.span_id and s.span_content_sha256 = f.span_content_sha256
  join public.source_ledger_span_band b on b.span_id = s.id and b.ruler_version = 'exam-band-2.1'
    and b.span_content_sha256 = s.span_content_sha256 and b.exam_band = p_band
  where f.type = p_type;
end $$;
revoke all on function public.admin_source_span_fits(text, text) from public, anon;
grant execute on function public.admin_source_span_fits(text, text) to authenticated;
