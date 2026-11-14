-- supabase/migrations/20261114280000_csat_analysis_publish_fix2.sql
--
-- 보류 2건 발행(개발 DB · 사용자 지시 2026-11-14): 독립 3인(setter · analyst · tutor) pass + 탐구 자료 독립 검수 뒤.
--   2020#33 v5(주 오답 사실 오류 정정 · 탐구 자료 preserved · m2 수정 뒤 rv-fix2-20261114 pass)
--   2024#34 v6(v5 에서 sentence_index [2,9]→[2,8] · ① 「같은 문장」→「3번 문장」 — 마이그레이션 20261114260000)
-- 2024#34 v5 는 in_review 로 남는다(대체됨). 재실행 안전.
-- 복구:
--   update public.csat_item_analyses set status = 'in_review', updated_at = now()
--    where status = 'published' and ((item_id = '2020#33' and version = 5) or (item_id = '2024#34' and version = 6));
--   delete from public.csat_analysis_reviews r using public.csat_item_analyses a
--    where r.analysis_id = a.id and ((a.item_id = '2020#33' and a.version = 5) or (a.item_id = '2024#34' and a.version = 6))
--      and r.findings->>0 = '독립 재검수 2026-11-14(글이 바뀐 판본)';

insert into public.csat_analysis_reviews (analysis_id, persona, verdict, findings, checked)
select a.id, v.persona, 'pass', v.findings, v.checked
  from (values
  ('2020#33', 5, 'setter', 'main-distractor-review-20261114', '["독립 재검수 2026-11-14(글이 바뀐 판본)","사실 오류 없음. 정정 문구 ''마지막 문장이 내건 조건은 supplies''는 10번 문장의 without increasing … supplies 조건절과 일치한다(이전 ''주어는 supplies''는 주어가 we 라 틀렸음)."]'::jsonb, '["마침표 기준으로 10문장을 셌다(1 빈칸 문장, 3 combinations unending, 6 ingenuity outpace, 8 rare metals key ingredients, 10 But without).","answer_locus 인용이 10번 문장에 그대로 있고 정답 5와 일치. 3·6·8·9·10번 언급과 영어 인용 전부 대조함."]'::jsonb),
  ('2020#33', 5, 'analyst', 'main-distractor-review-20261114', '["독립 재검수 2026-11-14(글이 바뀐 판본)"]'::jsonb, '["문장 10개로 셈 — 6번(ingenuity/material supplies)·8번(key ingredients)·10번(without increasing supplies) 번호 일치","오답 ①~④의 함정·유혹 이유가 지문 근거와 맞고 lure_quote 가 원문에 실재","②는 8·9번 친환경 기술을 공급 조건과 혼동시키는 부분 사실로 정확"]'::jsonb),
  ('2020#33', 5, 'tutor', 'main-distractor-review-20261114', '["독립 재검수 2026-11-14(글이 바뀐 판본)","②의 how_to_reject 정정(''마지막 문장의 주어는 supplies'' → ''마지막 문장이 내건 조건은 supplies'')이 정확하다. 10번 문장의 주어는 we 이고 supplies 는 without 조건절 안에 있으므로, 고친 문장이 학습자에게 ''조건 = 공급''을 바로 가리켜 ②를 지우는 데 도움이 된다.","풀이 단계 1~4는 정답을 모르는 학습자도 대립 표지 → 반대말 → outpace 문장 → 선지 소거 순서로 따라갈 수 있다."]'::jsonb, '["지문을 직접 세어 10문장 확인: 6번 Our ingenuity…, 8번 rare metals…key ingredients, 9번 They help…, 10번 But without….","②·④의 인용과 문장 번호(8·9·10)가 지문과 일치함을 확인.","①의 ''3번 문장 unending'' 이 Now the combinations 문장(3번)과 일치함을 확인."]'::jsonb),
  ('2024#34', 6, 'setter', 'distractor-fix-2-20261114', '["독립 재검수 2026-11-14(글이 바뀐 판본)"]'::jsonb, '["지문을 8문장으로 셈: 1 이동 방식별 전문가 자처, 2 빈칸, 3 That''s why, 4 회의 장면, 5 정치 비유, 6 주차 몇 자리 사례, 7 데이터 문제 아님, 8 감정적 가정 열거.","정답 4 일치, answer_locus 인용은 8번 문장 원문과 정확히 일치, sentence_index [2,8](빈칸·근거)과 roles 8개 배열도 문장 수와 맞음.","design_intent의 ''근거는 맨 마지막 문장'' 서술 사실 오류 없음."]'::jsonb),
  ('2024#34', 6, 'analyst', 'distractor-fix-2-20261114', '["독립 재검수 2026-11-14(글이 바뀐 판본)"]'::jsonb, '["① lure_quote는 4번 문장 원문, how_to_reject의 ''arguing past one another''는 3번 문장에 실재하며 3이 4 앞이라는 서술도 맞음.","② lure_quote 4번 문장 실재, ''두 문장 앞''(8→6번 문장 주차 사례) 위치 맞음. ③ 1번 문장 인용 두 개 실재.","⑤ lure_quote는 5번 문장 원문, 반박 근거인 8번 문장 열거와 대응 확인."]'::jsonb),
  ('2024#34', 6, 'tutor', 'distractor-fix-2-20261114', '["독립 재검수 2026-11-14(글이 바뀐 판본)"]'::jsonb, '["4단계 절차(마지막 문장→열거 크기 비교→범위 넓은 선지 제거→인과 방향 확인)는 정답을 모르는 학습자도 따라 할 수 있고 선지 번호나 정답 문구를 미리 알려 주지 않음.","on_fail 대안(첫 문장의 drives/walks/swipes, That''s why 연결 확인)도 지문 위치가 실재함.","선지별 설명에서 사실 오류 없음."]'::jsonb)
  ) as v(item_id, version, persona, source, findings, checked)
  join public.csat_item_analyses a on a.item_id = v.item_id and a.version = v.version and a.source = v.source
 where not exists (select 1 from public.csat_analysis_reviews x where x.analysis_id = a.id and x.persona = v.persona);

update public.csat_item_analyses set status = 'published', updated_at = now()
 where status = 'in_review' and ((item_id = '2020#33' and version = 5 and source = 'main-distractor-review-20261114')
    or (item_id = '2024#34' and version = 6 and source = 'distractor-fix-2-20261114'));
