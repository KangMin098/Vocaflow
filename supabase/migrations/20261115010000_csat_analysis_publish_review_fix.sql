-- supabase/migrations/20261115010000_csat_analysis_publish_review_fix.sql
--
-- 고친 판본 2건 발행(개발 DB): 독립 3인(setter · analyst · tutor) pass + 탐구 자료 독립 검수(rv-fix3-20261115) pass 뒤.
--   2018#29 v10 · M2109#40 v6. 2020#42 v7 은 tutor revise(풀이가 표현으로 정답 (d) 를 골라 줌) — 발행하지 않는다.
-- 재실행 안전.
-- 복구:
--   update public.csat_item_analyses set status = 'in_review', updated_at = now()
--    where source = 'review-fix-20261115' and status = 'published';
--   delete from public.csat_analysis_reviews r using public.csat_item_analyses a
--    where r.analysis_id = a.id and a.source = 'review-fix-20261115' and r.findings->>0 = '독립 검수 2026-11-15(글이 바뀐 판본)';

insert into public.csat_analysis_reviews (analysis_id, persona, verdict, findings, checked)
select a.id, v.persona, 'pass', v.findings, v.checked
  from (values
  ('2018#29', 10, 'setter', '["독립 검수 2026-11-15(글이 바뀐 판본)"]'::jsonb, '["지문 7문장 계수, 3·4·5번 문장 지정 일치","answer=2(found→lost) 일치, answer_locus 인용이 5번 문장 원문과 일치","choices 4·6·7번 문장 서술 사실 오류 없음"]'::jsonb),
  ('2018#29', 10, 'analyst', '["독립 검수 2026-11-15(글이 바뀐 판본)"]'::jsonb, '["오답 ①③④⑤ how_to_reject가 각각 3·5·6·7번 문장 실제 위치와 맞음","lure_quote ''catalog all the finds from''은 5번 문장 원문","어휘 유형이라 오답 trap 라벨 없음, 정답 ''반대 진술'' 적합"]'::jsonb),
  ('2018#29', 10, 'tutor', '["독립 검수 2026-11-15(글이 바뀐 판본)"]'::jsonb, '["step·on_fail 어디에도 ② 또는 lost/found 수정어 언급 없음","밑줄 다섯을 순서대로 예/아니오 판정하게 해 답을 미리 지목하지 않음","설명(Rather incredibly·On the contrary 기능) 정확"]'::jsonb),
  ('M2109#40', 6, 'setter', '["독립 검수 2026-11-15(글이 바뀐 판본)"]'::jsonb, '["지문 7문장+요약문 계수, 1·3·6·7번 문장 지정 일치","answer=2(pursuing/common) 일치, answer_locus 인용이 6번 문장 원문","design_intent·선지 설명 사실 오류 없음"]'::jsonb),
  ('M2109#40', 6, 'analyst', '["독립 검수 2026-11-15(글이 바뀐 판본)"]'::jsonb, '["① ''부분 사실''은 (A) 맞고 (B) 틀린 구조에 적합","③ private(7번 문장)·④ deeply ambivalent(2번)·⑤ A large majority(3번) 인용 위치 정확","④⑤ (A) denying 방향 반전 설명 정확"]'::jsonb),
  ('M2109#40', 6, 'tutor', '["독립 검수 2026-11-15(글이 바뀐 판본)"]'::jsonb, '["step·on_fail에 정답 번호·pursuing/common 직접 지명 없음","keep from 풀이→(A) 거르기→actually→6번 문장 순서로 실행 가능","as if 착각 설명 정확"]'::jsonb)
  ) as v(item_id, version, persona, findings, checked)
  join public.csat_item_analyses a on a.item_id = v.item_id and a.version = v.version and a.source = 'review-fix-20261115'
 where not exists (select 1 from public.csat_analysis_reviews x where x.analysis_id = a.id and x.persona = v.persona);

update public.csat_item_analyses set status = 'published', updated_at = now()
 where source = 'review-fix-20261115' and status = 'in_review'
   and ((item_id = '2018#29' and version = 10) or (item_id = 'M2109#40' and version = 6));
