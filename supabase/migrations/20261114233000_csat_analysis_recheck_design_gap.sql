-- supabase/migrations/20261114233000_csat_analysis_recheck_design_gap.sql
--
-- 검수 기준 통일(사용자 지시 2026-11-14): 어법 · 어휘 유형 오답에 trap · why_tempting 이 없는 것은 알려진 설계 공백 —
-- 불합격 사유로 삼지 않고 「설계 공백」으로 따로 적는다. 이 기준으로 2018#29 v10 analyst 판정을 다시 본 결과를 추가한다.
--   analyst 의 revise 사유는 설계 공백뿐이었다 → pass(설계 공백 기록). tutor 의 revise 는 그대로 유효 → v10 은 계속 in_review.
-- 추가만 · 기존 revise 행은 그대로 둔다 · 재실행 안전.
-- 복구: delete from public.csat_analysis_review_rechecks where reason = 'design-gap-rule-20261114';

insert into public.csat_analysis_review_rechecks (analysis_id, persona, verdict, reason, findings, checked)
select a.id, 'analyst', 'pass', 'design-gap-rule-20261114',
       '["기준 통일 뒤 재판정 2026-11-14: 앞선 revise 사유(오답 ①③④⑤ trap · why_tempting 없음)는 어법 · 어휘 유형의 알려진 설계 공백이라 불합격 사유가 아니다","설계 공백: 오답 4개에 trap · why_tempting 없음(③ 은 lure_quote 만 있음)","그 밖의 지적 없음 — 문장 번호 · how_to_reject 근거 · 정답 판단은 같은 검수자가 맞다고 적었다"]'::jsonb,
       '["three-reviewer-recheck-20261114 의 analyst 행 findings 를 다시 읽고 사유를 설계 공백과 그 밖으로 갈랐다"]'::jsonb
  from public.csat_item_analyses a
 where a.item_id = '2018#29' and a.version = 10
on conflict (analysis_id, persona, reason) do nothing;
