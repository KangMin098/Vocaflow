-- supabase/migrations/20261114230000_csat_analysis_lure_quote_pilot.sql
-- 「가장 많이 고른 오답」 의 지문 자리를 골격이 못 찾던 문항 10건에 「끌리는 구절」(lure_quote)을 보탠 새 판본을 추가한다
-- (트랙 A · A8 다 · 시범 · 2026-11-14). 개발 DB(jajenrevcbmrpaliomxv) 전용.
--
-- 근거: 정답률 60% 미만 평가원 문항 가운데 주 오답의 자리를 못 찾은 33문항을 갈라 보니 15문항은 설명 글에 지문 인용이 없었다
--       (나머지 18문항은 인용이 있는데 굽는 쪽의 공개 분량 예산 등에서 빠진 것 — 이 파일의 대상이 아니다).
--       그 15문항 중 10문항에 lure_quote 를 정했다: 지문에 글자 그대로 한 번만 나오는 20~35자 구절 · 정답 근거 인용과 겹치지 않음.
--       굽는 규칙(locateChoice → 공개 분량 예산) 그대로 예행해 10/10 자리가 잡히고 다른 선지의 자리가 밀려나지 않음을 확인했다.
-- 방식: 문항의 최신 발행 판본을 복사해 그 선지 항목에 lure_quote 키 **하나만 더한** 행을 status 'in_review' · source 'lure-quote-20261114' 로 추가한다.
--       선지 항목의 다른 키 · 다른 선지 · 다른 칸은 그대로다(통째로 덮지 않는다). 기존 판본 행은 바꾸지 않는다. 발행 전환 없음.
-- 재실행 안전: 같은 source 의 행이 그 문항에 있으면 넣지 않는다. 그 선지 항목에 이미 lure_quote 가 있으면 넣지 않는다.
-- 복구: delete from public.csat_item_analyses where source = 'lure-quote-20261114' and status = 'in_review';  -- 이번에 추가한 행만 · 실행은 별도 승인

insert into public.csat_item_analyses
  (item_id, version, status, source, measured_ability, design_intent, answer_locus, choice_analysis, solve_procedure,
   time_budget_sec, difficulty, required_vocab, answer_unknown, body_recovered, analyst_run, units_version, units_hash)
select b.item_id,
       (select max(v.version) + 1 from public.csat_item_analyses v where v.item_id = b.item_id),
       'in_review', 'lure-quote-20261114',
       b.measured_ability, b.design_intent, b.answer_locus,
       (select jsonb_agg(case when (e.elem->>'n')::int = f.n then e.elem || jsonb_build_object('lure_quote', f.lure_quote) else e.elem end order by e.ord)
          from jsonb_array_elements(b.choice_analysis) with ordinality as e(elem, ord)),
       b.solve_procedure, b.time_budget_sec, b.difficulty, b.required_vocab, b.answer_unknown, b.body_recovered, b.analyst_run, b.units_version, b.units_hash
  from (values
         ('2018#29', 3, 'catalog all the finds from'),
         ('2018#31', 1, 'the worst aspects of civilisation'),
         ('2020#32', 2, 'stopping times by stopping points'),
         ('2020#42', 3, 'missing ingredient is the'),
         ('2022#30', 4, 'fewer people are willing to do'),
         ('2022#33', 2, 'the use and care of resources'),
         ('2023#30', 4, 'the one that must ④ adapt to us'),
         ('M2106#33', 1, 'our brain automatically'),
         ('M2109#30', 3, 'unrelated to the suppressed ones'),
         ('M2109#40', 1, 'satisfaction of their social needs')
       ) as f(item_id, n, lure_quote)
  join public.csat_item_analyses b
    on b.item_id = f.item_id
   and b.status = 'published'
   and b.version = (select max(p.version) from public.csat_item_analyses p where p.item_id = f.item_id and p.status = 'published')
 where exists (select 1 from jsonb_array_elements(b.choice_analysis) x where (x->>'n')::int = f.n and not (x ? 'lure_quote'))
   and not exists (select 1 from public.csat_item_analyses x where x.item_id = b.item_id and x.source = 'lure-quote-20261114');
