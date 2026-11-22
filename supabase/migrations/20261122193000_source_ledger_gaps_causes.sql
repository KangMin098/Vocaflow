-- supabase/migrations/20261122193000_source_ledger_gaps_causes.sql
-- 작업 S · admin_source_ledger_gaps 에 원인별 줄을 더한다(같은 반환형 · create or replace).
-- 2026-11-22 조사: 「띠 판정 글」 의 빠진 글 2,507편은 전부 지문 구간이 없는 글(문장 재료만 · 띠 판정 대상 아님)이었다.
--   위키뉴스 미판정 315편 = 짝 표본(triage-check) 판정 파일 300편 + wikinews-1 판정 파일 13편이 DB 에 안 들어가 있었고(같은 날 적재),
--   2편은 판정 자체가 실패(판정 파일 없음)다. 파일 쪽 대조는 SQL 로 못 하므로 「판정 없음」 줄은 원장 없는 글 수 그대로다.
create or replace function public.admin_source_ledger_gaps()
returns table(label text, expected int, loaded int, missing int)
language plpgsql stable security definer set search_path = public as $$
declare v_e int; v_l int;
begin
  if not public.is_admin_or_curator() then raise exception 'forbidden' using errcode = '42501'; end if;
  select count(*), count(*) filter (where exists (select 1 from public.source_ledger l where l.article_id = la.id))
    into v_e, v_l from public.library_articles la where la.source = 'wikinews' and la.status <> 'archived';
  label := '위키뉴스 원장'; expected := v_e; loaded := v_l; missing := v_e - v_l; return next;

  select count(*), count(*) filter (where exists (select 1 from public.source_ledger l where l.article_id = la.id))
    into v_e, v_l from public.library_articles la where la.status <> 'archived';
  label := '전체 원장(비보관 글)'; expected := v_e; loaded := v_l; missing := v_e - v_l; return next;

  select count(*), count(*) filter (where exists (select 1 from public.source_ledger_span_band b
      where b.span_id = s.id and b.ruler_version = 'exam-band-2.1' and b.span_content_sha256 = s.span_content_sha256))
    into v_e, v_l from public.source_ledger_span s where s.passage;
  label := '지문 구간 띠 판정'; expected := v_e; loaded := v_l; missing := v_e - v_l; return next;

  select count(distinct l.article_id), count(distinct l.article_id) filter (where exists (
      select 1 from public.source_ledger_span s join public.source_ledger_span_band b on b.span_id = s.id
      where s.ledger_id = l.id and b.ruler_version = 'exam-band-2.1'))
    into v_e, v_l from public.source_ledger l where l.decision <> 'exclude';
  label := '띠 판정 글(제외 아닌 원장 글)'; expected := v_e; loaded := v_l; missing := v_e - v_l; return next;

  -- 원인 ① 지문 구간이 없는 글(문장 재료만) — 띠 판정 대상이 아니다(설계). 빠짐이 아니므로 missing 0.
  select count(*) into v_e from (
    select l.article_id from public.source_ledger l where l.decision <> 'exclude'
    group by l.article_id
    having not bool_or(exists (select 1 from public.source_ledger_span s where s.ledger_id = l.id and s.passage))) x;
  label := '└ 원인: 지문 구간 없는 글(문장 재료만 · 띠 대상 아님)'; expected := v_e; loaded := v_e; missing := 0; return next;

  -- 원인 ② 지문 구간이 있는데 띠 행이 없는 글 — 실제 적재 빠짐(띠 판정 파일을 넣어야 한다).
  select count(*) into v_e from (
    select l.article_id from public.source_ledger l
    join public.source_ledger_span s on s.ledger_id = l.id and s.passage
    where l.decision <> 'exclude'
    group by l.article_id
    having not bool_or(exists (select 1 from public.source_ledger_span_band b where b.span_id = s.id and b.ruler_version = 'exam-band-2.1'))) x;
  label := '└ 원인: 지문 구간 있는데 띠 행 없음(적재 빠짐)'; expected := v_e; loaded := 0; missing := v_e; return next;

  -- 원인 ③ 위키뉴스 원장 없는 글 — 판정 파일이 없다(판정 실패 · 미착수). 파일 있는데 DB 없는 것은 2026-11-22 에 모두 넣었다.
  select count(*) into v_e from public.library_articles la
    where la.source = 'wikinews' and la.status <> 'archived'
      and not exists (select 1 from public.source_ledger l where l.article_id = la.id);
  label := '└ 원인: 위키뉴스 판정 없음(판정 실패 · 미착수)'; expected := v_e; loaded := 0; missing := v_e; return next;
end $$;
revoke all on function public.admin_source_ledger_gaps() from public, anon;
grant execute on function public.admin_source_ledger_gaps() to authenticated;
