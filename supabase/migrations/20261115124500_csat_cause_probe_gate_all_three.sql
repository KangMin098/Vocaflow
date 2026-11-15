-- supabase/migrations/20261115124500_csat_cause_probe_gate_all_three.sql
--
-- S8 §0-1 — 오답 후속 확인의 통과 관문을 「검수 3명 중 2명」 → **「검수 3명 모두 통과」** 로 올린다(사용자 승인 2026-11-15).
-- 이유: 검수자 간 일치가 낮아(κ 0.12~0.49) 「2명 이상」 은 한 검수자가 잡은 「답을 흘린다」 를 덮는다.
--
-- 하는 일: 문항별 3 검수(review.method = 'per_item_3')로 실린 행 가운데 통과 표가 3 미만(votes = 2)인 **열린 행을 닫는다**.
--   · 행을 지우지 않는다. content · answer · 기존 review 값(votes · pass · models)은 그대로 둔다.
--   · 닫은 사실만 review.gate 에 덧붙인다 — 되돌릴 때 이 표시로 정확히 그 행만 고른다.
--   · 발문(review.method = 'batch_sample')은 묶음 표본 방식 그대로라 건드리지 않는다.
--   · 표 구조 · 제약 · 권한 변경 없음(state 'closed' 는 기존 CHECK 가 허용하는 값).
-- 대상(적용 전 조회): 90행 = think-aloud-20 9 · fill-pool-kice 44 · fill-y2027-m2706 3 · fill-hp3-2027 34.
--
-- 되돌리기(롤백) SQL — 이 마이그레이션이 닫은 행만 다시 연다:
--   update public.csat_cause_probe
--      set state = 'open', review = review - 'gate'
--    where state = 'closed' and review->'gate'->>'closed_by' = 's8-gate-all-three';

update public.csat_cause_probe
   set state = 'closed',
       review = review || jsonb_build_object('gate', jsonb_build_object('rule', 'all_three', 'closed_by', 's8-gate-all-three', 'prev_state', 'open'))
 where state = 'open'
   and review->>'method' = 'per_item_3'
   and (review->>'votes')::int < 3;
