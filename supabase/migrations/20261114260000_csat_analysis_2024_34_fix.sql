-- supabase/migrations/20261114260000_csat_analysis_2024_34_fix.sql
--
-- 2024#34 분석 새 판본 v6(in_review · 발행하지 않음 — 독립 검수 뒤 발행). 기준: v5(main-distractor-review-20261114).
--   ① answer_locus.sentence_index [2,9] → [2,8] (지문 8문장)
--   ② 선지 ① how_to_reject: 「그 장면의 서술은」 → 「그 장면(4번 문장)을 앞에서 그린 3번 문장의 서술은」 ·
--      「같은 문장이 배제 근거가 된다」 → 「3번 문장이 배제 근거가 된다」
-- 추가만 · 재실행 안전(같은 source 의 v6 가 있으면 넣지 않는다).
-- 복구: delete from public.csat_item_analyses where item_id = '2024#34' and source = 'distractor-fix-2-20261114' and status = 'in_review';

insert into public.csat_item_analyses
  (item_id, version, measured_ability, design_intent, answer_locus, choice_analysis, solve_procedure, time_budget_sec,
   difficulty, required_vocab, answer_unknown, body_recovered, status, source, analyst_run, units_version, units_hash)
select a.item_id, 6, a.measured_ability, a.design_intent,
       jsonb_set(a.answer_locus, '{sentence_index}', '[2,8]'::jsonb),
       (select jsonb_agg(case when (c->>'n')::int = 1 then jsonb_set(c, '{how_to_reject}', to_jsonb(
                replace(replace(c->>'how_to_reject', '그 장면의 서술은', '그 장면(4번 문장)을 앞에서 그린 3번 문장의 서술은'),
                        '같은 문장이 배제 근거가 된다', '3번 문장이 배제 근거가 된다'))) else c end order by o)
          from jsonb_array_elements(a.choice_analysis) with ordinality as e(c, o)),
       a.solve_procedure, a.time_budget_sec, a.difficulty, a.required_vocab, a.answer_unknown, a.body_recovered,
       'in_review', 'distractor-fix-2-20261114', a.analyst_run, a.units_version, a.units_hash
  from public.csat_item_analyses a
 where a.item_id = '2024#34' and a.version = 5
   and a.answer_locus->'sentence_index' = '[2,9]'::jsonb
   and not exists (select 1 from public.csat_item_analyses x where x.item_id = '2024#34' and x.version = 6);
