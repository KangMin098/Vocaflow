-- supabase/migrations/20261114235000_csat_analysis_publish_leak_fix_2.sql
--
-- 풀이 단계 2차 고침 판본 2건 발행(개발 DB): 세 명(setter · analyst · tutor) 모두 pass + 탐구 자료 독립 검수(rv-leakfix2-20261114) pass.
--   2025#30 v8 · 2023#30 v8. 두 번 연속 탈락한 M2209#30 · M2506#30 · 2018#29 는 in_review 로 두고 「사람 검수 필요」.
-- 재실행 안전.
-- 복구:
--   update public.csat_item_analyses set status = 'in_review', updated_at = now() where source = 'leak-fix-2-20261114' and status = 'published';
--   delete from public.csat_analysis_reviews r using public.csat_item_analyses a
--    where r.analysis_id = a.id and a.source = 'leak-fix-2-20261114' and r.findings->>0 = '세 명 독립 검수 2026-11-14(풀이 단계 2차 고침)';

insert into public.csat_analysis_reviews (analysis_id, persona, verdict, findings, checked)
select a.id, v.persona, 'pass', v.findings, v.checked
  from (values
  ('2025#30', 8, 'setter', '["세 명 독립 검수 2026-11-14(풀이 단계 2차 고침)"]'::jsonb, '["지문 7문장 직접 셈: 6번 죄책감 문장·7번 this emotional state 결과 문장 대응 확인.","풀이 1단계 화살표(경쟁 유인→노력 저하)가 첫 문장과 일치.","4단계: ④를 weaker로 바꾸면 다음 문장의 동기 저하와 이어져 정답 4에 도달."]'::jsonb),
  ('2023#30', 8, 'setter', '["세 명 독립 검수 2026-11-14(풀이 단계 2차 고침)"]'::jsonb, '["11문장 셈: 2번 hype, 4번 On the contrary, 9번 adapt, 11번 the longer 문장 확인.","2단계 주장 요약(기술은 삶에 융합, 딴 세계 믿음은 잘못)이 지문과 일치.","maintain→delay 로 바꾸면 비례 구문이 주장과 맞아 정답 5 도달."]'::jsonb),
  ('2025#30', 8, 'analyst', '["세 명 독립 검수 2026-11-14(풀이 단계 2차 고침)"]'::jsonb, '["3단계 기준(갈등·불편·동기 저하 흐름과 같은 방향)으로 ①관계 유지 욕구·②내적 갈등·③불편·⑤결과 의미 축소는 예, ④stronger만 아니오.","절차에 문장 번호 인용 없음, 첫 문장 화살표 내용은 원문과 일치.","설계 공백 판단은 choice_analysis 미조회로 기록하지 않음."]'::jsonb),
  ('2023#30', 8, 'analyst', '["세 명 독립 검수 2026-11-14(풀이 단계 2차 고침)"]'::jsonb, '["주장(기술은 삶에 융합, 딴 세계 믿음은 잘못) 대비 ①remote·②absorption·③affected·④adapt는 예, ⑤maintain만 아니오(잘못된 믿음을 오래 가질수록 융합이 유지된다는 모순).","On the contrary·must 등 인용 표지 원문에 실재, 절차 내 문장 번호 없음."]'::jsonb),
  ('2025#30', 8, 'tutor', '["세 명 독립 검수 2026-11-14(풀이 단계 2차 고침)"]'::jsonb, '["4단계와 on_fail 모두 확인: 삽입구 제거 지시는 3번·6번 문장 두 곳에 적용되고 삽입구 없는 경우도 on_fail로 처리해 한 밑줄 전용이 아니다.","3단계 흐름(갈등·불편·동기 저하)은 글 전체 방향이며 정답 표지·교정어(weaker)·정답 문장 고유 어구 없음."]'::jsonb),
  ('2023#30', 8, 'tutor', '["세 명 독립 검수 2026-11-14(풀이 단계 2차 고침)"]'::jsonb, '["1·2단계는 hype와 On the contrary 대비로 글의 주장을 세우는 일반 절차이며 정답 문장 고유 어구(the longer 비교 구문 등)를 인용하지 않음.","3단계 ''절이 둘 이상'' 조건은 ②(so~that)·③(because)·⑤에 모두 해당해 단독 기준이 아님. 2단계 on_fail의 must는 ④(오답) 문장이라 누설 아님."]'::jsonb)
  ) as v(item_id, version, persona, findings, checked)
  join public.csat_item_analyses a on a.item_id = v.item_id and a.version = v.version and a.source = 'leak-fix-2-20261114'
 where not exists (select 1 from public.csat_analysis_reviews x where x.analysis_id = a.id and x.persona = v.persona);

update public.csat_item_analyses set status = 'published', updated_at = now()
 where source = 'leak-fix-2-20261114' and status = 'in_review' and item_id in ('2025#30','2023#30');
