-- supabase/migrations/20261116150000_bank_review_reviewer_columns.sql
--
-- 교재 은행 뼈대 ① — 3인 검수 기록에 「누가 · 어느 세션이 · (출제자) 가림 답」 을 남긴다.
-- 설계: vocaflow-csat-redesign-20261114/F1_DESIGN_bank-skeleton.md §3 K1 · _f/A_REDESIGN_supply.md §1-2
--
-- 추가만 한다. 세 열 모두 빈 값 허용 — 기존 1,002행과 기존 드레인(item-review-drain-*)은 그대로 돈다.
-- 은행 관문(bank-review-import · bank-item-sync)만 이 값을 요구한다.
-- 되돌리기: supabase/migrations/_rollback_20261116150000_bank_review_reviewer_columns.sql

alter table public.csat_item_reviews
  add column if not exists reviewer_model   text,
  add column if not exists reviewer_session text,
  add column if not exists blind_answer     smallint;

alter table public.csat_item_reviews
  drop constraint if exists csat_item_reviews_blind_answer_range;
alter table public.csat_item_reviews
  add constraint csat_item_reviews_blind_answer_range
  check (blind_answer is null or blind_answer between 1 and 5);

comment on column public.csat_item_reviews.reviewer_model is
  '판정한 쪽(claude · codex · human …). 빈 값 = 기록 없음(은행 관문 이전 행). 은행 관문은 값을 요구한다.';
comment on column public.csat_item_reviews.reviewer_session is
  '판정한 세션 식별자. 은행 관문은 세 역할의 세션이 서로 다를 것을 요구한다.';
comment on column public.csat_item_reviews.blind_answer is
  'setter 가 정답 · 해설을 가린 채 먼저 고른 답(1~5). 은행 관문은 이것이 정답과 같을 것을 요구한다.';
