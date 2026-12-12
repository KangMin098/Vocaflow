-- 단계 정의 학평·모의·수능 줄을 기출 3,714문항 실측(제품 낱말 추출기 + article_coverage_from_words · 2026-12-06)으로 고친다.
-- 대상: vocaflow_levels.kr_exam_line(V4~V8) · curriculum_rungs.can_do_by_area.vocabulary 의 % 문장(V6·V7). 다른 열은 그대로.
-- 되돌리기: 파일 아래 ROLLBACK 블록.
update public.vocaflow_levels set kr_exam_line = case level
  when 4 then '학평·수능 지문 낱말의 76~82% — 지문 거의 안 읽힘'
  when 5 then '고1 학평 89% · 고2·3 학평·모평·수능 84~86% (읽히는 지문 7~25%)'
  when 6 then '고1 학평 95% 문턱(지문 57% 읽힘) · 고2·3 학평·모평·수능 91~93%(지문 27~37%)'
  when 7 then '읽히는 칸 — 고1 학평 97%(지문 83%) · 고2 학평·수능 96%(70~72%) · 고3 학평·모평 95%(57~62%)'
  when 8 then '편한 칸 — 수능 98.7%(지문 95%) · 모평·고3 학평 97.4~97.7%(83~86%)'
end
where level between 4 and 8;
update public.curriculum_rungs set can_do_by_area = jsonb_set(can_do_by_area, '{vocabulary,1}', to_jsonb('고1 학평 지문 낱말의 95% 안팎을 안다'::text)) where level = 6;
update public.curriculum_rungs set can_do_by_area = jsonb_set(can_do_by_area, '{vocabulary,1}', to_jsonb('수능 지문 낱말의 96% 안팎을 안다'::text)) where level = 7;
-- ROLLBACK:
-- update public.vocaflow_levels set kr_exam_line = case level when 4 then '학평·수능 지문 낱말의 87~90%' when 5 then '학평·수능 지문 낱말의 92~94% (95%에 못 미침)' when 6 then '학평·수능 지문 낱말의 95~97% — 읽히는 칸' when 7 then '고1 학평·수능 98%+ — 편한 칸 (고2·3 학평 97~98%)' when 8 then '학평·모평·수능 98.6~99.3% — 편한 칸' end where level between 4 and 8;
-- update public.curriculum_rungs set can_do_by_area = jsonb_set(can_do_by_area, '{vocabulary,1}', to_jsonb('시험 지문 낱말의 95% 안팎을 안다'::text)) where level = 6;
-- update public.curriculum_rungs set can_do_by_area = jsonb_set(can_do_by_area, '{vocabulary,1}', to_jsonb('시험 지문 낱말의 98% 안팎을 안다'::text)) where level = 7;
