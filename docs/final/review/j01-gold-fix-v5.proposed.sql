begin;
-- 2025#20 (base v4 06ae9609-4968-4b1d-a778-881ed113d4a0)
insert into csat_item_analyses (item_id, version, measured_ability, design_intent, answer_locus, choice_analysis, solve_procedure, time_budget_sec, difficulty, required_vocab, answer_unknown, body_recovered, status, source, analyst_run, units_version, units_hash)
select item_id, 5, measured_ability, design_intent, answer_locus,
  jsonb_set(choice_analysis, '{0,how_to_reject}', to_jsonb('1번째 문장은 We almost universally accept that ~ 으로 시작하는 통념이고, 4번째 문장은 While this may be true for many games 로 그 해악을 일부 인정하면서도 ''we are too easily ignoring a valuable tool''로 초점을 옮긴다. 필자의 처방은 5번째 문장의 develop games that connect to the learning outcomes(학습 성과에 연결된 게임 개발)이지, 부정적 영향을 줄이려는 노력이 아니다.'::text)),
  solve_procedure, time_budget_sec, difficulty, required_vocab, answer_unknown, body_recovered, 'published', 'gold-fix-j01-20261112', analyst_run, units_version, units_hash
from csat_item_analyses where id = '06ae9609-4968-4b1d-a778-881ed113d4a0' and version = 4;
-- 2026#20 (base v4 a585ae8a-5132-4a28-a114-364cf3b65564)
insert into csat_item_analyses (item_id, version, measured_ability, design_intent, answer_locus, choice_analysis, solve_procedure, time_budget_sec, difficulty, required_vocab, answer_unknown, body_recovered, status, source, analyst_run, units_version, units_hash)
select item_id, 5, measured_ability, design_intent, jsonb_set(answer_locus, '{reasoning}', to_jsonb('must be recognized 가 이 글 유일한 당위 표현이고 ''인정해야 한다''와 직결된다. 주어는 Their remarkable works 이고, 소유격 Their 는 2~4번째 문장에서 다룬 modern songwriters 를 가리킨다. 1번째 문장의 failed to recognize ... their contributions 와 마지막 문장의 must be recognized 가 문제-처방으로 맞물려 ''작사가들이 기여한 바를 인정해야 한다''가 확정된다.'::text)),
  jsonb_set(jsonb_set(jsonb_set(jsonb_set(choice_analysis, '{2,why_tempting}', to_jsonb('Shakespeare 가 고유명사로 눈에 띄고 ''has been studied and celebrated for his development of the English language''가 ''영문학 발전''처럼 읽힌다. 그러나 지문의 development 는 영어(언어)의 발전이지 영문학의 발전이 아니다 — 낱말만 겹치는 함정이다.'::text)), '{2,how_to_reject}', to_jsonb('그 절은 Unlike Shakespeare 로 시작하는 비교 대상이다. 셰익스피어는 이미 연구·찬양받은 쪽(has been studied)이고, 마지막 문장에서 인정받아야 할 것은 Their remarkable works, 곧 작사가들의 작품이다. 셰익스피어 작품을 더 분석하라는 요구는 지문에 없다.'::text)), '{4,trap}', to_jsonb('무관'::text)), '{4,how_to_reject}', to_jsonb('필자가 요구하는 것은 마지막 문장의 must be recognized(작사가의 기여를 현대 문학 안에서 인정)이다. 문학 작품과 가사의 언어 차이를 연구하라는 문장은 지문에 없다.'::text)),
  solve_procedure, time_budget_sec, difficulty, required_vocab, answer_unknown, body_recovered, 'published', 'gold-fix-j01-20261112', analyst_run, units_version, units_hash
from csat_item_analyses where id = 'a585ae8a-5132-4a28-a114-364cf3b65564' and version = 4;
-- M2606#20 (base v4 042308db-d82b-40cd-9a47-e0b46cacf1cc)
insert into csat_item_analyses (item_id, version, measured_ability, design_intent, answer_locus, choice_analysis, solve_procedure, time_budget_sec, difficulty, required_vocab, answer_unknown, body_recovered, status, source, analyst_run, units_version, units_hash)
select item_id, 5, measured_ability, design_intent, answer_locus,
  jsonb_set(jsonb_set(jsonb_set(choice_analysis, '{2,how_to_reject}', to_jsonb('4번째 문장은 To some extent 로 가능한 상황을 생각해 보는 것의 제한된 쓸모를 인정한다. 5번째 문장의 however 는 그 쓸모를 거두는 것이 아니라 통제를 넘는 걱정으로 초점을 옮기고, 마지막 문장의 처방은 겪지 않을 수도 있는 일에 대한 끝없는 걱정을 멈추는 것이다. 목표를 수월하게 달성하기 위한 구체적 계획은 지문이 권하지 않는다.'::text)), '{4,trap}', to_jsonb('무관'::text)), '{4,how_to_reject}', to_jsonb('지문은 걱정의 원인을 살펴보라고 권하지 않는다. 마지막 문장의 처방은 겪지 않을 수도 있는 일에 대한 끝없는 걱정을 의식적으로 멈추는 것이고, 6번째 문장은 원인 탐구가 아니라 일어나지 않은 일로 잠을 잃은 경험을 든다.'::text)),
  solve_procedure, time_budget_sec, difficulty, required_vocab, answer_unknown, body_recovered, 'published', 'gold-fix-j01-20261112', analyst_run, units_version, units_hash
from csat_item_analyses where id = '042308db-d82b-40cd-9a47-e0b46cacf1cc' and version = 4;
commit;
