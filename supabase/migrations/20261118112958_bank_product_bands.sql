-- supabase/migrations/20261118112958_bank_product_bands.sql
-- 적용됨(작업 A · 2026-11-18 · 개발 DB schema_migrations 20261118112958 bank_product_bands · STATUS_A 21:45 §2 · 적용한 파일 sha256 40d7e59d…5933 = 이 파일의 이 머리 두 줄을 고치기 전 본문).
-- 다시 적용하지 않는다. 옛 이름 _pending_bank_product_bands.sql(S48 에서 이름만 바꿈 · 아래 SQL 무변경).
-- S45 §3 띠 맞춤(작업 B 가 씀). 학습지도가 교재 지문의 실제 시험 띠 분포를 읽는 함수 하나.
-- 왜 함수인가: source_ledger_span_band(20261118150000)는 RLS 켜짐 · 정책 없음 · service_role 만 SELECT 라서 학습자 세션이 직접 못 읽는다.
--   은행의 다른 학습자 함수(bank_products_for 등)와 같이 security definer 로 「열린 품목의 띠 세기」만 내준다(본문 · 판정 근거 · 구간 id 는 주지 않는다).
-- 무엇을 세나: 품목의 꼭지 문항(bank_lesson_item) → bank_item.review_summary.source.span_id(그 문항이 쓴 원장 구간) → 띠(잣대 exam-band-2.1).
--   띠의 span_content_sha256 이 지금 구간 해시와 다르면 띠 없음(null)으로 센다(표 주석: 해시가 같을 때만 유효). 구간 출처가 없는 문항도 null.
-- 영향: 함수 추가만 — 표 · 기존 함수 · 권한 무변경. 화면은 CSAT_MAP_BAND_FIT=1 일 때만 부른다(없으면 학습지도는 띠 없이 지금 그대로).
-- 되돌리기: drop function if exists public.bank_product_bands(uuid[]);
begin;

create or replace function public.bank_product_bands(p_product_ids uuid[])
returns table (product_id uuid, exam_band text, n integer)
language sql
stable
security definer
set search_path to 'public'
as $$
  with pi as (
    select u.product_id, bi.review_summary -> 'source' ->> 'span_id' as sid
    from public.bank_product p
    join public.bank_unit u on u.product_id = p.id
    join public.bank_lesson l on l.unit_id = u.id
    join public.bank_lesson_item li on li.lesson_id = l.id
    join public.bank_item bi on bi.item_id = li.item_id
    where p.state = 'open' and p.id = any(p_product_ids) and cardinality(p_product_ids) <= 100
  )
  select pi.product_id, b.exam_band, count(*)::int
  from pi
  left join public.source_ledger_span s on s.id::text = pi.sid
  left join public.source_ledger_span_band b
    on b.span_id = s.id and b.ruler_version = 'exam-band-2.1' and b.span_content_sha256 = s.span_content_sha256
  group by pi.product_id, b.exam_band
$$;

revoke all on function public.bank_product_bands(uuid[]) from public, anon;
grant execute on function public.bank_product_bands(uuid[]) to authenticated, service_role;

commit;
