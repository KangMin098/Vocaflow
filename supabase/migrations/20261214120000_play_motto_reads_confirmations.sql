-- supabase/migrations/20261214120000_play_motto_reads_confirmations.sql
-- 승인 ① 후보(PLAY_MOTTO_PROGRESS 「정한 것」 2) — 파일만, 적용하지 않았다. 적용은 사용자 대화 승인 뒤.
-- play_book_reads          : 오늘의 책(코스 밖) 읽기 한 건 — 책 id·방식(혼자/읽어 주기)·질문 첫 응답·적합도. 코스 revision 과 무관.
-- play_output_confirmations: 보호자 「들었어요」 확인 표시 — 음성은 없다(클립 id 는 기기 안 이름일 뿐, 소리는 기기를 떠나지 않는다).
-- 보호자 본인 아이의 줄만 읽고 넣는다(kids_play_hub_state 와 같은 소유 규칙). 한 번 쓴 기록은 고치지 않는다(UPDATE/DELETE 권한 없음).
-- 되돌리기: scripts/db/play-motto/rollback.sql (두 표 DROP — 쌓인 기록 삭제, 별도 명시 승인 필요).
CREATE TABLE public.play_book_reads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  child_id uuid NOT NULL,
  guardian_id uuid NOT NULL,
  book_id text NOT NULL CHECK (book_id ~ '^[a-zA-Z0-9:_-]{1,120}$'),
  mode text NOT NULL CHECK (mode IN ('alone', 'aloud')),
  question_first_responses jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(question_first_responses) = 'array' AND jsonb_array_length(question_first_responses) <= 3),
  coverage numeric(5,4) CHECK (coverage IS NULL OR (coverage >= 0 AND coverage <= 1)),
  read_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (child_id, guardian_id) REFERENCES public.kids_child_profiles(id, guardian_id)
);
CREATE INDEX play_book_reads_child_idx ON public.play_book_reads (child_id, read_at DESC);
ALTER TABLE public.play_book_reads ENABLE ROW LEVEL SECURITY;
CREATE POLICY play_book_reads_read ON public.play_book_reads FOR SELECT TO authenticated USING (guardian_id = (SELECT auth.uid()));
CREATE POLICY play_book_reads_create ON public.play_book_reads FOR INSERT TO authenticated WITH CHECK (guardian_id = (SELECT auth.uid()));
GRANT SELECT, INSERT ON public.play_book_reads TO authenticated;
REVOKE UPDATE, DELETE, TRUNCATE ON public.play_book_reads FROM authenticated;
REVOKE ALL ON public.play_book_reads FROM anon;

CREATE TABLE public.play_output_confirmations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  child_id uuid NOT NULL,
  guardian_id uuid NOT NULL,
  clip_id text NOT NULL CHECK (clip_id ~ '^[a-zA-Z0-9:_-]{1,120}$'),
  activity_id text NOT NULL CHECK (activity_id ~ '^[a-zA-Z0-9:_-]{1,120}$'),
  word text CHECK (word IS NULL OR word ~ '^[a-zA-Z'' -]{1,40}$'),
  confirmed_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (child_id, clip_id),
  FOREIGN KEY (child_id, guardian_id) REFERENCES public.kids_child_profiles(id, guardian_id)
);
CREATE INDEX play_output_confirmations_child_idx ON public.play_output_confirmations (child_id, confirmed_at DESC);
ALTER TABLE public.play_output_confirmations ENABLE ROW LEVEL SECURITY;
CREATE POLICY play_output_confirmations_read ON public.play_output_confirmations FOR SELECT TO authenticated USING (guardian_id = (SELECT auth.uid()));
CREATE POLICY play_output_confirmations_create ON public.play_output_confirmations FOR INSERT TO authenticated WITH CHECK (guardian_id = (SELECT auth.uid()));
GRANT SELECT, INSERT ON public.play_output_confirmations TO authenticated;
REVOKE UPDATE, DELETE, TRUNCATE ON public.play_output_confirmations FROM authenticated;
REVOKE ALL ON public.play_output_confirmations FROM anon;
