-- supabase/migrations/20261115000000_csat_analysis_review_fix.sql
--
-- 독립 검수에서 걸려 되돌린 끌리는 구절 판본 고친 새 판본 3건(in_review · 발행은 독립 3인 검수 뒤 별도).
--   2018#29 v10 = v9 + 풀이 3·4단계 고침(정답 밑줄 · 교정어를 미리 알리지 않게)
--   2020#42 v7  = v6 + 풀이 2단계(+on_fail) 고침((d) 를 먼저 짚지 않게)
--   M2109#40 v6 = 발행 중인 v4 + ① trap 「무관」→「부분 사실」(lure_quote 는 넣지 않음 — 지문에 (B) 를 끌어당기는 자리 없음)
--   2020#32 는 새 판본을 만들지 않는다: ② lure_quote 를 빼면 발행 중인 v4 와 같다.
-- 추가만 · 재실행 안전.
-- 복구: delete from public.csat_item_analyses where source = 'review-fix-20261115' and status = 'in_review';

insert into public.csat_item_analyses (item_id, version, measured_ability, design_intent, answer_locus, choice_analysis, solve_procedure, time_budget_sec, difficulty, required_vocab, answer_unknown, body_recovered, status, source, analyst_run, units_version, units_hash)
select a.item_id, 10, a.measured_ability, a.design_intent, a.answer_locus, a.choice_analysis, '[{"step":"발문이 ''적절하지 않은 것''임을 확인하고, 3번 문장의 ''time factor''를 이 글의 논지로 표시한다.","on_fail":"논지를 못 찾으면 ''cannot coexist ~ because of''의 이유 자리에 오는 명사구를 찾는다."},{"step":"4번 문장의 ''Rather incredibly''를 보고, 뒤 주장은 필자가 터무니없다고 보는 주장임을 적는다.","on_fail":"태도 표지를 놓쳤다면 5번 문장 ''On the contrary''가 무엇을 반박하는지에서 거꾸로 4번 문장의 성격을 정한다."},{"step":"밑줄 다섯을 순서대로 하나씩 읽으며, 그 낱말이 들어간 문장이 필자의 태도(시간 요인 논지, ''Rather incredibly''로 비꼬는 주장, ''On the contrary''의 반박)와 같은 방향의 뜻을 만드는지 예/아니오로 적는다.","on_fail":"방향이 헷갈리는 밑줄은 그 낱말을 반대말로 바꿔 넣어 보고, 앞뒤 문장(놀람 표지·반박 표지·수사 의문)과 더 자연스럽게 이어지는 쪽이 어느 것인지 비교한다."},{"step":"''아니오''가 하나만 남는지 세고, 그 밑줄을 반대말로 고친 문장이 바로 뒤 문장의 반례와 반박 관계를 이루는지 확인한다.","on_fail":"둘 이상 남으면 각 후보 문장이 판매 전 짧은 연구 기간을 옹호하는 주장으로 읽히는지만 따진다."}]'::jsonb, a.time_budget_sec, a.difficulty, a.required_vocab, a.answer_unknown, a.body_recovered, 'in_review', 'review-fix-20261115', a.analyst_run, a.units_version, a.units_hash
  from public.csat_item_analyses a where a.item_id = '2018#29' and a.version = 9
   and not exists (select 1 from public.csat_item_analyses x where x.item_id = '2018#29' and x.version = 10);

insert into public.csat_item_analyses (item_id, version, measured_ability, design_intent, answer_locus, choice_analysis, solve_procedure, time_budget_sec, difficulty, required_vocab, answer_unknown, body_recovered, status, source, analyst_run, units_version, units_hash)
select a.item_id, 7, a.measured_ability, a.design_intent, a.answer_locus, a.choice_analysis, '[{"step":"밑줄 다섯을 표시하고, 글이 hands-on 과 minds-on 중 어느 쪽을 부족하다고 하고 어느 쪽을 권하는지 첫 다섯 문장에서 한 줄로 적는다","on_fail":"dangerous phrase · missing ingredient 같은 평가어가 각각 어디에 붙었는지로 정한다"},{"step":"(a)부터 (e)까지 순서대로, 밑줄 낱말이 든 문장이 무엇을 말하는지 한 줄로 적고 그 내용이 앞에서 정한 권장 쪽(minds-on)과 부족한 쪽(hands-on) 중 어디에 연결되는지 표시한다","on_fail":"문장이 길어 헷갈리면 동사(comes from · bring about · extends 등)를 먼저 찾고 그 앞까지를 주어로 묶는다"},{"step":"권장되는 과정이 낳는 결과는 긍정적이어야 하므로 밑줄 낱말의 부호가 맞는지, 나머지 밑줄은 not ... but · far beyond 같은 대비와 같은 방향인지 예/아니오를 적는다","on_fail":"부호가 안 서면 밑줄 낱말을 반대말로 넣어 [5]의 missing ingredient 와 이어 읽는다"},{"step":"「아니오」가 하나만 남는지 세고, 반대말로 고친 문장이 바로 앞 문장(minds-on 지목)과 이어지는지 읽는다","on_fail":"둘이 남으면 각 후보를 not ... but 대비나 결과 동사로 다시 대조한다"}]'::jsonb, a.time_budget_sec, a.difficulty, a.required_vocab, a.answer_unknown, a.body_recovered, 'in_review', 'review-fix-20261115', a.analyst_run, a.units_version, a.units_hash
  from public.csat_item_analyses a where a.item_id = '2020#42' and a.version = 6
   and not exists (select 1 from public.csat_item_analyses x where x.item_id = '2020#42' and x.version = 7);

insert into public.csat_item_analyses (item_id, version, measured_ability, design_intent, answer_locus, choice_analysis, solve_procedure, time_budget_sec, difficulty, required_vocab, answer_unknown, body_recovered, status, source, analyst_run, units_version, units_hash)
select a.item_id, 6, a.measured_ability, a.design_intent, a.answer_locus, (select jsonb_agg(case when (c->>'n')::int = 1 then jsonb_set(c, '{trap}', '"부분 사실"'::jsonb) else c end order by o) from jsonb_array_elements(a.choice_analysis) with ordinality e(c, o)), a.solve_procedure, a.time_budget_sec, a.difficulty, a.required_vocab, a.answer_unknown, a.body_recovered, 'in_review', 'review-fix-20261115', a.analyst_run, a.units_version, a.units_hash
  from public.csat_item_analyses a where a.item_id = 'M2109#40' and a.version = 4
   and not exists (select 1 from public.csat_item_analyses x where x.item_id = 'M2109#40' and x.version = 6);
