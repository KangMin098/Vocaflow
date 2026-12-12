-- supabase/migrations/20261209170000_play_review_choice_count.sql
-- Play 「다시 만나기」 영수증에 그 회차의 보기 수(2~4, 서버가 FSRS 회상 확률로 정한 값)를 남긴다.
-- 기존 행은 NULL 그대로(값을 추정해 채우지 않는다). 쓰기는 기존과 같이 서버 액션 뒤 service role 만.
-- 데이터 삭제·기존 값 변경 없음. 복구: ALTER TABLE public.play_review_receipts DROP COLUMN choice_count;
ALTER TABLE public.play_review_receipts
  ADD COLUMN IF NOT EXISTS choice_count smallint CHECK (choice_count BETWEEN 2 AND 4);
COMMENT ON COLUMN public.play_review_receipts.choice_count IS '그 회차 보기 수(2~4). 서버 계산값. NULL = 기록 전 영수증.';
