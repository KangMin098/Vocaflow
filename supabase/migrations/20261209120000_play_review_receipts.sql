-- supabase/migrations/20261209120000_play_review_receipts.sql
-- Play "다시 만나기"(FSRS) 첫 응답 기록. 기억 상태는 저장하지 않는다 — 읽을 때 FSRS 로 계산한다.
-- 쓰기는 서버 액션(보호자 인증 + 소유 아이 + 오늘 다시 만날 낱말 검증) 뒤 service role 만. 데이터 삭제·기존 테이블 변경 없음.
-- 복구: DROP TABLE public.play_review_receipts; (새 테이블만 제거, 다른 기록 영향 없음)
CREATE TABLE public.play_review_receipts (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  child_id uuid NOT NULL,
  guardian_id uuid NOT NULL,
  word text NOT NULL CHECK (char_length(word) BETWEEN 1 AND 40),
  choice text NOT NULL CHECK (char_length(choice) BETWEEN 1 AND 40),
  correct boolean NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  FOREIGN KEY (child_id, guardian_id) REFERENCES public.kids_child_profiles(id, guardian_id)
);
CREATE INDEX play_review_receipts_child_time ON public.play_review_receipts (child_id, created_at);
ALTER TABLE public.play_review_receipts ENABLE ROW LEVEL SECURITY;
CREATE POLICY play_review_read ON public.play_review_receipts FOR SELECT TO authenticated USING (guardian_id = (SELECT auth.uid()));
REVOKE ALL ON public.play_review_receipts FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.play_review_receipts TO authenticated;
