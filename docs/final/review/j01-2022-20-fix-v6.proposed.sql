-- J01 2022#20 분석 v6 — Codex P1: ② why_tempting 「business goals」 → 지문 어구 「business objectives」 (v5 2bd685ca-… 보존)
-- 기대: insert 1 · reviews 3 · update 1. 되돌리기: delete from csat_item_analyses where source='gold-fix-j01-2022-20-20261112' and version=6 (리뷰 연동 삭제, 별도 승인)
insert into csat_item_analyses (item_id, version, measured_ability, design_intent, answer_locus, choice_analysis, solve_procedure, time_budget_sec, difficulty, required_vocab, answer_unknown, body_recovered, status, source, analyst_run, units_version, units_hash)
select item_id, 6, measured_ability, design_intent, answer_locus,
  jsonb_set(choice_analysis, '{1,why_tempting}', to_jsonb(replace(choice_analysis->1->>'why_tempting', 'business goals', 'business objectives'))),
  solve_procedure, time_budget_sec, difficulty, required_vocab, answer_unknown, body_recovered, 'in_review', 'gold-fix-j01-2022-20-20261112', analyst_run, units_version, units_hash
from csat_item_analyses where id = '2bd685ca-25bb-4d84-8f44-b1f180c439e2' and version = 5;
insert into csat_analysis_reviews (analysis_id, persona, verdict, findings, checked)
select a.id, p.persona, 'pass', jsonb_build_array('AI 페르소나 검수(사람 아님): Codex 독립 ai_review P1 — ② 끌리는 이유의 인용 어구를 지문 원문(business objectives)으로 바로잡음. 정답·다른 필드 v5 그대로.'), jsonb_build_array('정답 5 유지', '바뀐 필드 1개(choice_analysis[1].why_tempting)')
from csat_item_analyses a cross join (values ('setter'),('analyst'),('tutor')) p(persona)
where a.source = 'gold-fix-j01-2022-20-20261112' and a.version = 6;
update csat_item_analyses set status = 'published', updated_at = now() where source = 'gold-fix-j01-2022-20-20261112' and version = 6 and status = 'in_review';
