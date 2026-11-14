-- supabase/migrations/20261114230500_csat_analysis_three_reviewer_recheck.sql
--
-- 한 명이 세 관점을 판정했던 판본 3건을 서로 결과를 보지 않는 세 명으로 다시 검수(개발 DB · 사용자 지시 2026-11-14).
--   2024#34 v6 · M2109#40 v6: 세 명 모두 pass → 재검수 기록만 추가(csat_analysis_review_rechecks · 판정 행 9 중 6).
--   2018#29 v10: tutor revise(4단계 on_fail 이 밑줄 ② 에만 맞는 기준) · analyst revise(오답 ①③④⑤ trap · why_tempting 없음)
--     → in_review 로 되돌린다. 화면은 직전 발행 판본 v8. revise 판정도 기록으로 남긴다.
-- 추가만 · 재실행 안전.
-- 복구:
--   update public.csat_item_analyses set status = 'published', updated_at = now() where item_id = '2018#29' and version = 10 and status = 'in_review';
--   delete from public.csat_analysis_review_rechecks where reason = 'three-reviewer-recheck-20261114';

insert into public.csat_analysis_review_rechecks (analysis_id, persona, verdict, reason, findings, checked)
select a.id, v.persona, v.verdict, 'three-reviewer-recheck-20261114', v.findings, v.checked
  from (values
  ('2024#34', 6, 'setter', 'pass', '["세 명 독립 재검수 2026-11-14"]'::jsonb, '["마침표 기준 8문장(빈칸 문장=2, That''s why=3, 회의 장면=4, 정치 비유=5, 주차 사례=6, 마지막 열거=8)으로 셌고 roles 8개·sentence_index [2,8]·선지 해설의 3·4번 문장 언급 모두 일치.","answer_locus 인용은 8번 문장에 그대로 있고 이동 방식 축으로 ④(정답 4)를 확정한다.","lure_quote 3개(4·4·5번 문장)와 첫 문장 인용 모두 원문과 일치."]'::jsonb),
  ('2018#29', 10, 'setter', 'pass', '["세 명 독립 재검수 2026-11-14"]'::jsonb, '["7문장(time factor=3, Rather incredibly…found!=4, On the contrary…catalog=5, Then…learn=6, Could…waited?=7)으로 셌고 해설의 문장 번호 전부 일치.","answer_locus 인용은 5번 문장에 그대로 있고, 반례 관계로 ② found→lost를 확정한다(정답 2).","lure_quote ''catalog all the finds from'' 및 기타 영어 인용이 원문과 일치."]'::jsonb),
  ('M2109#40', 6, 'setter', 'pass', '["세 명 독립 재검수 2026-11-14"]'::jsonb, '["지문 8문장(Research=1, A report=2, A large majority=3, But they also=4, As a result=5, However=6, Rather than=7, 요약문=8)으로 셌고 1·2·3·6·7번 문장 언급 모두 일치.","answer_locus 인용은 6번 문장에 그대로 있고 (B) common을 확정해 ②(정답 2)로 귀결된다.","3번 문장 인용의 생략부호(…)는 원문 순서를 지킨 축약이고 그 밖의 영어 인용도 원문과 일치."]'::jsonb),
  ('2024#34', 6, 'analyst', 'pass', '["세 명 독립 재검수 2026-11-14"]'::jsonb, '["지문을 8문장으로 직접 셈 — 3번(arguing past), 4번(회의 장면), 6번(주차 몇 자리 = 마지막 문장보다 두 문장 앞), 8번(근거) 참조가 모두 맞다.","오답 1·2·3·5의 lure_quote는 지문에 한 번씩 그대로 있고, 정답 근거(8번 문장)가 아니라 각 선지가 끌어당기는 자리다.","함정 라벨(지문 밖 상식·인과 역전·반대 진술·범위 과대)은 각 선지의 오류 유형과 맞고, how_to_reject도 실제 문장을 가리킨다."]'::jsonb),
  ('2018#29', 10, 'analyst', 'revise', '["세 명 독립 재검수 2026-11-14","오답 ①④⑤에 trap 라벨과 why_tempting이 없다 — 오답마다 어떤 이유로 끌리는지 근거 자리가 비어 있다.","오답 ③은 lure_quote(''catalog all the finds from'')만 있고 trap·why_tempting이 없어, 그 인용이 왜 학습자를 끄는지 설명이 없다.","문장 번호(3 time factor, 4 Rather incredibly, 5 On the contrary, 6 learn, 7 waited)와 how_to_reject 근거 자체는 맞다."]'::jsonb, '["지문을 7문장으로 직접 셈 — 분석의 문장 번호가 모두 일치한다.","정답 ② found→lost 판단과 근거(4·5번 문장의 반박 관계)는 타당하다.","오답 항목 4개 중 trap/why_tempting 기재가 하나도 없어 오답 분석 요건 미충족."]'::jsonb),
  ('M2109#40', 6, 'analyst', 'pass', '["세 명 독립 재검수 2026-11-14"]'::jsonb, '["지문을 8문장(마지막 요약문 포함)으로 직접 셈 — 1번 comes between, 3번 A large majority·values, 6번 share[d] their views, 7번 private·as if 참조가 맞다.","함정 라벨(①부분 사실, ③④⑤반대 진술)이 각 선지의 (A)/(B) 오류와 맞고 why_tempting이 실제 지문 표현에 근거한다.","lure_quote는 없으며, how_to_reject는 모두 실재 문장(1·6·7번)을 가리킨다."]'::jsonb),
  ('2024#34', 6, 'tutor', 'pass', '["세 명 독립 재검수 2026-11-14"]'::jsonb, '["문장 수 8개 직접 세어 확인: 빈칸 2번, arguing past 3번, 회의 장면 4번, 주차 사례 6번(마지막 문장에서 두 문장 앞), 근거 8번 모두 일치.","풀이 절차 4단계와 on_fail은 크기(개인/도시)·인과 방향이라는 일반 기준만 쓰고 정답 선지나 그 표현을 지목하지 않는다."]'::jsonb),
  ('2018#29', 10, 'tutor', 'revise', '["세 명 독립 재검수 2026-11-14","4단계 on_fail ''각 후보 문장이 판매 전 짧은 연구 기간을 옹호하는 주장으로 읽히는지만 따진다''는 4번 문장(밑줄 ②가 있는 문장)의 내용에만 해당하는 기준이라, 정답을 모르는 학습자에게 사실상 ②를 지목한다. 밑줄마다 적용 가능한 일반 기준(예: 각 후보를 반대말로 바꿨을 때 앞뒤 태도 표지와 맞는 쪽이 어디인지)으로 바꿔야 한다."]'::jsonb, '["문장 7개 직접 세어 확인: time factor 3번, Rather incredibly 4번, On the contrary·catalog 5번, learn 6번, waited 7번으로 해설의 번호가 맞다.","1~3단계는 정답 밑줄이나 교정어(lost)를 이름으로 대지 않는다; 문제는 4단계 on_fail 한 곳."]'::jsonb),
  ('M2109#40', 6, 'tutor', 'pass', '["세 명 독립 재검수 2026-11-14"]'::jsonb, '["문장 번호 확인: comes between 1번, a way of life centred on values 3번, However·surprised and excited 6번, as if private 7번, 요약문 8번으로 일치.","풀이 절차는 keep from 구문 해석, (A) 방향 거르기, actually 대조, 6번 문장 사실 확인 순서이며 정답 선지·common을 미리 말하지 않는다(on_fail의 denying은 오답 점검용)."]'::jsonb)
  ) as v(item_id, version, persona, verdict, findings, checked)
  join public.csat_item_analyses a on a.item_id = v.item_id and a.version = v.version
on conflict (analysis_id, persona, reason) do nothing;

update public.csat_item_analyses set status = 'in_review', updated_at = now()
 where item_id = '2018#29' and version = 10 and status = 'published';
