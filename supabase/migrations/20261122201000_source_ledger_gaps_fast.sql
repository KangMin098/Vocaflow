-- supabase/migrations/20261122201000_source_ledger_gaps_fast.sql
-- 작업 S · admin_source_ledger_gaps 가 statement timeout(6.7초 · 줄마다 행별 EXISTS 를 다시 돌림)에 걸렸다.
-- 같은 반환 · 같은 줄 · 같은 뜻으로, 원장 · 구간 · 띠를 한 번씩만 훑어 글별 집계 하나로 바꾼다. 함수 안 statement_timeout 30s(안전판).
create or replace function public.admin_source_ledger_gaps()
returns table(label text, expected int, loaded int, missing int)
language plpgsql stable security definer set search_path = public set statement_timeout = '30s' as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' and not public.is_admin_or_curator() then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
  with la as (
    select a.id, a.source = 'wikinews' as wn from public.library_articles a where a.status <> 'archived'
  ), led as (
    select distinct l.article_id from public.source_ledger l
  ), sp as (   -- 지문 구간마다 띠 판정(해시 일치) 여부
    select s.id, s.ledger_id,
      exists (select 1 from public.source_ledger_span_band b where b.span_id = s.id and b.ruler_version = 'exam-band-2.1'
              and b.span_content_sha256 = s.span_content_sha256) as banded_sha,
      exists (select 1 from public.source_ledger_span_band b where b.span_id = s.id and b.ruler_version = 'exam-band-2.1') as banded
    from public.source_ledger_span s where s.passage
  ), art as (  -- 제외 아닌 원장 글마다: 지문 구간 있음 · 띠 행 있음
    select l.article_id, bool_or(sp.id is not null) as has_passage, coalesce(bool_or(sp.banded), false) as has_band
    from public.source_ledger l left join sp on sp.ledger_id = l.id
    where l.decision <> 'exclude'
    group by l.article_id
  ), a1 as (
    select count(*) filter (where la.wn) as wn_all, count(*) filter (where la.wn and led.article_id is not null) as wn_led,
           count(*) as all_n, count(led.article_id) as all_led
    from la left join led on led.article_id = la.id
  ), a2 as (
    select count(*) as sp_n, count(*) filter (where banded_sha) as sp_banded from sp
  ), a3 as (
    select count(*) as art_n, count(*) filter (where has_band) as art_banded,
           count(*) filter (where not has_passage) as no_passage,
           count(*) filter (where has_passage and not has_band) as passage_no_band
    from art
  )
  select x.label, x.e::int, x.l::int, x.m::int from a1, a2, a3, lateral (values
    (1, '위키뉴스 원장', a1.wn_all, a1.wn_led, a1.wn_all - a1.wn_led),
    (2, '전체 원장(비보관 글)', a1.all_n, a1.all_led, a1.all_n - a1.all_led),
    (3, '지문 구간 띠 판정', a2.sp_n, a2.sp_banded, a2.sp_n - a2.sp_banded),
    (4, '띠 판정 글(제외 아닌 원장 글)', a3.art_n, a3.art_banded, a3.art_n - a3.art_banded),
    (5, '└ 원인: 지문 구간 없는 글(문장 재료만 · 띠 대상 아님)', a3.no_passage, a3.no_passage, 0::bigint),
    (6, '└ 원인: 지문 구간 있는데 띠 행 없음(적재 빠짐)', a3.passage_no_band, 0::bigint, a3.passage_no_band),
    (7, '└ 원인: 위키뉴스 판정 없음(판정 실패 · 미착수)', a1.wn_all - a1.wn_led, 0::bigint, a1.wn_all - a1.wn_led)
  ) as x(ord, label, e, l, m)
  order by x.ord;
end $$;
revoke all on function public.admin_source_ledger_gaps() from public, anon;
grant execute on function public.admin_source_ledger_gaps() to authenticated, service_role;

-- 느린 곳(explain analyze): library_articles 전체 seq scan(비보관 글 9만 행 · 본문 때문에 힙이 커 2초+ · 콜드면 더).
-- 상태 · 원천 · id 만 읽도록 덮는 색인(index-only scan) — 더하기만.
create index if not exists library_articles_status_source_id_idx on public.library_articles(status, source, id);
