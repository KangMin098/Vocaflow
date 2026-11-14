-- supabase/migrations/20261114240000_csat_analysis_publish_renumber_lure.sql
--
-- 분석 새 판본 15건 발행(사용자 승인 2026-11-14 · 개발 DB 만).
--   renumber-skeleton-20261114 5건(글 속 문장 번호만 정정 · renumber-validate 통과)
--   + lure-quote-20261114 10건(선지 항목에 lure_quote 키 하나만 추가 · 분석 글 동일).
--   사실 오류를 고친 main-distractor-review-20261114 4건(2020#33 · 2024#34 · M2306#34 · M2506#34)은 넣지 않는다 —
--   탐구 자료 독립 재검수 통과 뒤 별도 마이그레이션으로 발행한다.
--
-- ① 발행 가드(csat_guard_published)는 판본마다 서로 다른 페르소나 3인의 pass 를 요구한다. 새 판본은 위 차이만 있으므로
--    직전 발행 판본의 3인 pass 를 **승계 판정**으로 새 판본에 추가한다(findings 첫 줄에 「승계 — 새 독립 검수 아님」 명시).
--    기존 검수 행은 건드리지 않는다(추가만).
-- ② 그 뒤 발행 전환.
-- 같은 묶음: scripts/csat/inquiry-rebind-renumber.mjs --write · compare-v3-build.
-- 재실행 안전: 승계 행은 그 판본에 같은 페르소나 행이 없을 때만 넣고, 발행은 in_review 인 대상 행만 바꾼다.
--
-- 복구:
--   update public.csat_item_analyses set status = 'in_review', updated_at = now()
--    where source in ('renumber-skeleton-20261114', 'lure-quote-20261114') and status = 'published';
--   delete from public.csat_analysis_reviews r using public.csat_item_analyses a
--    where r.analysis_id = a.id and a.source in ('renumber-skeleton-20261114', 'lure-quote-20261114')
--      and r.findings->>0 like '승계 —%';

with n as (
  select a.id, a.item_id, a.version, a.source
    from public.csat_item_analyses a
   where a.status = 'in_review' and a.source in ('renumber-skeleton-20261114', 'lure-quote-20261114')
), prev as (
  select n.id as new_id, n.source, p.id as prev_id, p.version as prev_version
    from n
    join public.csat_item_analyses p
      on p.item_id = n.item_id and p.status = 'published'
     and p.version = (select max(b.version) from public.csat_item_analyses b where b.item_id = n.item_id and b.status = 'published')
)
insert into public.csat_analysis_reviews (analysis_id, persona, verdict, findings, checked)
select distinct on (prev.new_id, r.persona)
       prev.new_id, r.persona, 'pass',
       jsonb_build_array(
         case prev.source
           when 'renumber-skeleton-20261114' then '승계 — 새 독립 검수 아님: 직전 발행 판본 v' || prev.prev_version || ' 의 pass 를 옮김. 차이는 글 속 문장 번호뿐(renumber-validate 통과 · 번호+인용 쌍 일치)'
           else '승계 — 새 독립 검수 아님: 직전 발행 판본 v' || prev.prev_version || ' 의 pass 를 옮김. 차이는 주 오답 선지 항목의 lure_quote 키 하나(지문에 한 번만 나오는 구절 · 분석 글 동일)'
         end
       ) || r.findings,
       r.checked
  from prev
  join public.csat_analysis_reviews r on r.analysis_id = prev.prev_id and r.verdict = 'pass'
 where not exists (select 1 from public.csat_analysis_reviews x where x.analysis_id = prev.new_id and x.persona = r.persona)
 order by prev.new_id, r.persona, r.reviewed_at desc;

update public.csat_item_analyses
   set status = 'published', updated_at = now()
 where status = 'in_review'
   and source in ('renumber-skeleton-20261114', 'lure-quote-20261114');
