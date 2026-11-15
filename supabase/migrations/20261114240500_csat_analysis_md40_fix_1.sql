-- supabase/migrations/20261114240500_csat_analysis_md40_fix_1.sql
--
-- 주 오답 설명 검수 정답률 40~60% 첫 60문항(_a12/md40/batch1) — 두 검수자가 함께 R4(사실 불일치) fail 한 1건만 고친 새 판본(in_review · 세 명 검수 뒤 발행).
--   2026#42 v4 → v5: ③ how_to_reject 「앞 문장 fluid rather than static 과」 → 「두 문장 앞(4번 문장)의 fluid rather than static 과」
--   (그 구절은 4번 문장 · (c) 가 있는 6번 문장의 바로 앞은 5번 문장)
-- 추가만 · 재실행 안전.
-- 복구: delete from public.csat_item_analyses where item_id = '2026#42' and source = 'md40-fix-20261114' and status = 'in_review';

insert into public.csat_item_analyses (item_id, version, measured_ability, design_intent, answer_locus, choice_analysis, solve_procedure, time_budget_sec, difficulty, required_vocab, answer_unknown, body_recovered, status, source, analyst_run, units_version, units_hash)
select a.item_id, 5, a.measured_ability, a.design_intent, a.answer_locus,
       (select jsonb_agg(case when (c->>'n')::int = 3 then jsonb_set(c, '{how_to_reject}', to_jsonb(replace(c->>'how_to_reject', '앞 문장 fluid rather than static 과', '두 문장 앞(4번 문장)의 fluid rather than static 과'))) else c end order by o)
          from jsonb_array_elements(a.choice_analysis) with ordinality e(c, o)),
       a.solve_procedure, a.time_budget_sec, a.difficulty, a.required_vocab, a.answer_unknown, a.body_recovered, 'in_review', 'md40-fix-20261114', a.analyst_run, a.units_version, a.units_hash
  from public.csat_item_analyses a
 where a.item_id = '2026#42' and a.version = 4
   and not exists (select 1 from public.csat_item_analyses x where x.item_id = '2026#42' and x.version = 5);
