-- supabase/migrations/20261114250000_csat_analysis_publish_fix_reviewed.sql
--
-- 사실 오류를 고친 분석 새 판본 중 독립 재검수(setter · analyst · tutor 3인 + 탐구 자료 검수)를 모두 통과한 2건 발행(개발 DB · 사용자 승인 2026-11-14).
--   M2306#34 v5 · M2506#34 v6. 2024#34(분석 revise) · 2020#33(탐구 자료 revise)은 넣지 않는다.
-- 검수 행은 추가만 · 재실행 안전(같은 판본·페르소나 행이 있으면 건너뜀).
-- 복구:
--   update public.csat_item_analyses set status = 'in_review', updated_at = now()
--    where source = 'main-distractor-review-20261114' and item_id in ('M2306#34','M2506#34') and status = 'published';
--   delete from public.csat_analysis_reviews r using public.csat_item_analyses a
--    where r.analysis_id = a.id and a.source = 'main-distractor-review-20261114' and a.item_id in ('M2306#34','M2506#34')
--      and r.findings->>0 like '독립 재검수 2026-11-14%';

insert into public.csat_analysis_reviews (analysis_id, persona, verdict, findings, checked)
select a.id, v.persona, 'pass', v.findings, v.checked
  from (values
  ('M2306#34', 5, 'setter', '["독립 재검수 2026-11-14(사실 오류 정정 판본)","사실 오류 없음. 정정 문구 ''1번 문장의 complicated 와 2번 문장의 intricate development''는 각 문장 위치가 맞다."]'::jsonb, '["6문장으로 셌다: 1 Development, 2 fugue(coherent structure), 3 Fifth Symphony(mileage), 4 빈칸, 5 Just as(fresh uses, cohesive), 6 But … enjoyment/inventiveness.","answer_locus 인용이 3번 문장에 그대로 있고 정답 2와 일치. solve_procedure 영어 인용 전부 원문 대조."]'::jsonb),
  ('M2506#34', 6, 'setter', '["독립 재검수 2026-11-14(사실 오류 정정 판본)","사실 오류 없음. 정정 문구 ''앞부분에 different 와 disagreements''는 3번(different levels)·6번(disagreements) 문장에 실제로 있다(disagreements 는 후반부지만 빈칸 앞이므로 허용 범위)."]'::jsonb, '["7문장으로 셌다: 1 Any attempt, 2 whose perception, 3 Surely(devoted), 4 While this may be true(consistent), 5 Anecdotal, 6 not complete uniformity, 7 But I believe 빈칸.","answer_locus 인용이 4번 문장에 그대로 있고 정답 4와 일치. [3][4][6] 및 ''바로 앞 문장(6번)'' 표기 대조함."]'::jsonb),
  ('M2306#34', 5, 'analyst', '["독립 재검수 2026-11-14(사실 오류 정정 판본)"]'::jsonb, '["문장 6개로 셈 — 2번 coherent structure · 3번 mileage · 4번 빈칸 throughout · 5번 fresh uses/cohesive · 6번 But enjoyment/inventiveness 번호 일치","오답 ①③④⑤ 함정과 배제 근거가 원문 위치와 맞음"]'::jsonb),
  ('M2506#34', 6, 'analyst', '["독립 재검수 2026-11-14(사실 오류 정정 판본)","②의 ''While this may be true 가 접고 넘어간 대목'' 은 엄밀히는 3번 문장의 청자 간 차이를 양보한 것이지만 2번 문장의 난점까지 포괄하는 흐름으로 읽을 수 있어 메모만 남긴다"]'::jsonb, '["문장 7개로 셈 — [3] devoted · [4] relatively consistent · [6] complete uniformity(빈칸 바로 앞) 번호 일치","정정된 ① 설명: devoted 는 교육의 목적이지 차이를 좁히는 노력이 아니라는 서술이 원문과 맞음","⑤ 한정 부정 해석 정확"]'::jsonb),
  ('M2306#34', 5, 'tutor', '["독립 재검수 2026-11-14(사실 오류 정정 판본)","①의 why_tempting 정정(''2번 문장의 complicated'' → ''1번 문장의 complicated 와 2번 문장의 intricate development'')이 정확하다. complicated 는 1번 문장, intricate development 는 2번 문장에 있다.","고친 서술 뒤 how_to_reject 가 2번 coherent·5번 cohesive 로 모순을 반박해 학습자가 ①을 지우는 흐름이 자연스럽다. 풀이 단계는 본동사 자리 → 범위 표지 → 앞 문장 질문 → 뒤 문장 답 순서로 실행 가능하다."]'::jsonb, '["지문을 직접 세어 6문장 확인: 3번 Fifth Symphony…mileage, 4번 빈칸 문장, 5번 Just as…fresh uses…cohesive statement, 6번 But a lot of the enjoyment….","③·⑤의 6번 문장 inventiveness·enjoyment 인용 위치 확인.","④의 within a coherent structure 가 2번 문장에 있음을 확인."]'::jsonb),
  ('M2506#34', 6, 'tutor', '["독립 재검수 2026-11-14(사실 오류 정정 판본)","①의 why_tempting 정정(''differences 가 앞 문단에 여러 번'' → ''different 와 disagreements'')이 정확하다. 지문에 differences 라는 낱말은 없고 different(3번)·disagreements(6번)가 있다. 다만 disagreements 는 6번(빈칸 직전)이라 ''앞부분에''보다 ''지문 곳곳에''가 더 정확하다(경미).","풀이 2단계의 ''반전 표지 뒤에 지정한 대상''은 실제로 While 문장(4번) 주절의 meter·key 를 가리키므로 학습자가 But 뒤에서 찾으려다 헤맬 수 있다(경미, 기존 서술)."]'::jsonb, '["지문을 직접 세어 7문장 확인: 3번 Surely…different levels…devoted, 4번 While this may be true…consistent across listeners, 6번 This is not to say…complete uniformity…disagreements, 7번 But I believe ____.","④ confirmed_at [4,6]과 ⑤의 ''빈칸 바로 앞 문장(6번)'' 이 지문과 일치함을 확인.","①의 [3] devoted, [4] relatively consistent across listeners 인용 위치 확인."]'::jsonb)
  ) as v(item_id, version, persona, findings, checked)
  join public.csat_item_analyses a on a.item_id = v.item_id and a.version = v.version and a.source = 'main-distractor-review-20261114'
 where not exists (select 1 from public.csat_analysis_reviews x where x.analysis_id = a.id and x.persona = v.persona);

update public.csat_item_analyses set status = 'published', updated_at = now()
 where source = 'main-distractor-review-20261114' and status = 'in_review' and item_id in ('M2306#34','M2506#34');
