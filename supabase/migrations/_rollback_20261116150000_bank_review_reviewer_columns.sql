-- 되돌리기: 20261116150000_bank_review_reviewer_columns.sql
-- 주의: 세 열에 들어간 값(은행 검수의 모델 · 세션 · 가림 답)이 함께 사라진다.
alter table public.csat_item_reviews drop constraint if exists csat_item_reviews_blind_answer_range;
alter table public.csat_item_reviews
  drop column if exists blind_answer,
  drop column if exists reviewer_session,
  drop column if exists reviewer_model;
