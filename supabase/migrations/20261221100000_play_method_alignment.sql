-- supabase/migrations/20261221100000_play_method_alignment.sql
-- Play 학습 방법 정렬(PLAY_METHOD_ALIGNMENT_DESIGN §3.2·§3.4·§3.5) — 더하기만. 기존 행·기존 쓰기 경로는 그대로 돈다.
-- ① play_book_reads: 읽은 양·들은 양을 세는 칸(모두 NULL 허용 — 옛 행은 NULL).
--    way      : 실제 읽은 방식(혼자·같이·읽어 주기·듣기만). 옛 mode(alone|aloud) 는 그대로 채운다.
--    source   : 오늘의 책 · 한 권 더 · 내 책장 다시 읽기 · 듣기만.
--    word_count: 그 책의 본문 낱말 수(읽은 때 값). 읽은 낱말 = word_count × 완독(혼자·같이만, 같은 책 하루 한 번).
--    listened_seconds: 끝까지 들은 낭독 길이(읽어 주기·듣기만).
--    page_count / quick_pages: 넘긴 쪽 수와 2초 미만 머문 쪽 수 — 절반 이상이면 읽은 책으로 세지 않는다.
-- ② play_unit_checks: 섬 2~3 유닛 들머리 확인 한 번(다섯 문항 첫 응답). 다섯 모두면 「아는 유닛」.
-- ③ kids_guardian_settings.daily_limit_chosen: 보호자가 하루 시간을 직접 골랐는지. 안 골랐으면 구간 기본값(15·20·25·30분)을 쓴다.
--    기본값 30 이 들어 있는 행(꾸미기 장착 때 생김)과 보호자가 고른 30 을 가르기 위해서다.
-- 되돌리기: scripts/db/play-method/rollback.sql (칸·표 DROP — 쌓인 기록 삭제, 별도 명시 승인 필요).

ALTER TABLE public.play_book_reads
  ADD COLUMN way text CHECK (way IS NULL OR way IN ('alone', 'together', 'aloud', 'listen')),
  ADD COLUMN source text CHECK (source IS NULL OR source IN ('today', 'more', 'shelf', 'listen-only')),
  ADD COLUMN word_count integer CHECK (word_count IS NULL OR (word_count >= 0 AND word_count <= 100000)),
  ADD COLUMN listened_seconds integer CHECK (listened_seconds IS NULL OR (listened_seconds >= 0 AND listened_seconds <= 7200)),
  ADD COLUMN page_count smallint CHECK (page_count IS NULL OR (page_count >= 0 AND page_count <= 500)),
  ADD COLUMN quick_pages smallint CHECK (quick_pages IS NULL OR quick_pages >= 0),
  ADD CONSTRAINT play_book_reads_quick_pages_le CHECK (quick_pages IS NULL OR page_count IS NULL OR quick_pages <= page_count);

CREATE TABLE public.play_unit_checks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  child_id uuid NOT NULL,
  guardian_id uuid NOT NULL,
  unit_id text NOT NULL CHECK (unit_id ~ '^[a-zA-Z0-9:_-]{1,120}$'),
  answers jsonb NOT NULL CHECK (jsonb_typeof(answers) = 'array' AND jsonb_array_length(answers) = 5),
  first_correct smallint NOT NULL CHECK (first_correct >= 0 AND first_correct <= 5),
  checked_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (child_id, unit_id),
  FOREIGN KEY (child_id, guardian_id) REFERENCES public.kids_child_profiles(id, guardian_id)
);
CREATE INDEX play_unit_checks_child_idx ON public.play_unit_checks (child_id, checked_at DESC);
ALTER TABLE public.play_unit_checks ENABLE ROW LEVEL SECURITY;
CREATE POLICY play_unit_checks_read ON public.play_unit_checks FOR SELECT TO authenticated USING (guardian_id = (SELECT auth.uid()));
CREATE POLICY play_unit_checks_create ON public.play_unit_checks FOR INSERT TO authenticated WITH CHECK (guardian_id = (SELECT auth.uid()));
GRANT SELECT, INSERT ON public.play_unit_checks TO authenticated;
REVOKE UPDATE, DELETE, TRUNCATE ON public.play_unit_checks FROM authenticated;
REVOKE ALL ON public.play_unit_checks FROM anon;

ALTER TABLE public.kids_guardian_settings
  ADD COLUMN daily_limit_chosen boolean NOT NULL DEFAULT false;

-- 보호자가 하루 시간을 고른 직후 앱이 부른다(play_rewards_write 의 시간 저장 뒤). 본인 아이 행만, 표시 하나만 바꾼다.
CREATE FUNCTION public.play_mark_daily_limit_chosen(p_child uuid) RETURNS boolean
LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  UPDATE public.kids_guardian_settings SET daily_limit_chosen = true, updated_at = now()
  WHERE child_id = p_child AND guardian_id = (SELECT auth.uid())
  RETURNING true;
$$;
REVOKE ALL ON FUNCTION public.play_mark_daily_limit_chosen(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.play_mark_daily_limit_chosen(uuid) TO authenticated;
