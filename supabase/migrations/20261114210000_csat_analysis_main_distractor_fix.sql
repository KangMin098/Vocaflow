-- supabase/migrations/20261114210000_csat_analysis_main_distractor_fix.sql
-- 주 오답 설명의 사실 오류 2건을 고친 새 판본을 추가한다(트랙 A · A8 다 ① · 2026-11-14). 개발 DB(jajenrevcbmrpaliomxv) 전용.
--
-- 근거: 「오답이 정답보다 많이 골라진」 평가원 23문항의 주 오답 설명을 두 검수자가 독립으로 판정(다섯 기준 · 일치 114/115).
--       두 검수자가 함께 「사실 불일치」 로 본 것이 이 2건이다.
--   2020#33 ② : 「마지막 문장의 주어는 supplies 이고」 — 그 문장의 주어는 we 이고 supplies 는 without 구 안에 있다.
--   M2506#34 ①: 「differences 가 앞 문단에 여러 번 나오고」 — 지문에 differences 라는 낱말은 없다(different 1회 · disagreements 1회 · 선지에만 있음).
-- 방식: 문항의 최신 발행 판본을 복사해 그 구절만 바꾼 행을 status 'in_review' · source 'main-distractor-review-20261114' 로 **추가**한다.
--       기존 판본 행은 바꾸지 않는다. 발행 전환은 하지 않는다(화면은 최신 발행 판본을 읽는다 — 학습자 화면은 그대로다).
-- 재실행 안전: 같은 source 의 행이 그 문항에 이미 있으면 넣지 않는다. 최신 발행 판본에 그 구절이 없으면(이미 고쳐졌으면) 넣지 않는다.
-- 복구: delete from public.csat_item_analyses where source = 'main-distractor-review-20261114' and status = 'in_review';  -- 이번에 추가한 행만 · 실행은 별도 승인

insert into public.csat_item_analyses
  (item_id, version, status, source, measured_ability, design_intent, answer_locus, choice_analysis, solve_procedure,
   time_budget_sec, difficulty, required_vocab, answer_unknown, body_recovered, analyst_run, units_version, units_hash)
select b.item_id,
       (select max(v.version) + 1 from public.csat_item_analyses v where v.item_id = b.item_id),
       'in_review', 'main-distractor-review-20261114',
       b.measured_ability, b.design_intent, b.answer_locus,
       replace(b.choice_analysis::text, f.old_text, f.new_text)::jsonb,
       b.solve_procedure, b.time_budget_sec, b.difficulty, b.required_vocab, b.answer_unknown, b.body_recovered, b.analyst_run, b.units_version, b.units_hash
  from (values
         ('2020#33',  '마지막 문장의 주어는 supplies 이고', '마지막 문장이 내건 조건은 supplies 이고'),
         ('M2506#34', 'differences 가 앞 문단에 여러 번 나오고', '앞부분에 different 와 disagreements 가 나와 차이를 다루는 글처럼 읽히고')
       ) as f(item_id, old_text, new_text)
  join public.csat_item_analyses b
    on b.item_id = f.item_id
   and b.status = 'published'
   and b.version = (select max(p.version) from public.csat_item_analyses p where p.item_id = f.item_id and p.status = 'published')
 where position(f.old_text in b.choice_analysis::text) > 0
   and not exists (select 1 from public.csat_item_analyses x where x.item_id = b.item_id and x.source = 'main-distractor-review-20261114');
