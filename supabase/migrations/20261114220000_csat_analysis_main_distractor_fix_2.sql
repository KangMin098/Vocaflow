-- supabase/migrations/20261114220000_csat_analysis_main_distractor_fix_2.sql
-- 주 오답 설명의 사실 오류 2건을 고친 새 판본을 추가한다(트랙 A · A8 다 ① 둘째 묶음 · 2026-11-14). 개발 DB(jajenrevcbmrpaliomxv) 전용.
--
-- 근거: 정답률 40% 미만 평가원 문항 33개(먼저 본 23문항 제외)의 주 오답 설명을 두 검수자가 독립으로 판정(다섯 기준 · 일치 165/165).
--       두 검수자가 함께 「사실 불일치」 로 본 것이 이 2건이다 — 둘 다 문장 위치를 틀리게 말한 것.
--   2024#34 ② : 「그 앞 문장에서는 주차 몇 자리 때문에」 — 주차 서술은 마지막 문장의 바로 앞이 아니라 두 문장 앞에 있다.
--   M2306#34 ①: 「2번 문장의 complicated · intricate development 가」 — complicated 는 1번 문장에 있고 2번 문장에는 intricate development 만 있다.
-- 방식 · 재실행 안전 · 복구는 20261114210000_csat_analysis_main_distractor_fix.sql 과 같다(같은 source — 문항이 다르다).
--   최신 발행 판본을 복사해 그 구절만 바꾼 행을 status 'in_review' 로 추가. 기존 판본 행은 바꾸지 않는다. 발행 전환 없음.
-- 복구: delete from public.csat_item_analyses where source = 'main-distractor-review-20261114' and status = 'in_review' and item_id in ('2024#34', 'M2306#34');  -- 실행은 별도 승인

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
         ('2024#34',  '그 앞 문장에서는 주차 몇 자리 때문에', '그보다 두 문장 앞에서는 주차 몇 자리 때문에'),
         ('M2306#34', '2번 문장의 complicated · intricate development 가', '1번 문장의 complicated 와 2번 문장의 intricate development 가')
       ) as f(item_id, old_text, new_text)
  join public.csat_item_analyses b
    on b.item_id = f.item_id
   and b.status = 'published'
   and b.version = (select max(p.version) from public.csat_item_analyses p where p.item_id = f.item_id and p.status = 'published')
 where position(f.old_text in b.choice_analysis::text) > 0
   and not exists (select 1 from public.csat_item_analyses x where x.item_id = b.item_id and x.source = 'main-distractor-review-20261114');
