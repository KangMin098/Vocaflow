-- supabase/migrations/20261213090000_play_open_video_lessons.sql
-- everyEn Play 열린 영상 수업 — 승인된 외부 영상(play_video_sources) 위에 얹는 학습 층과 발행 기록.
--   · 한 행 = 수업 한 개정(slug, revision). 영상 파일은 video 버킷(play-open/<slug>/<sha>.mp4)에 있고
--     여기에는 경로·SHA-256·공식 원본 주소만 둔다.
--   · 후보 결속: candidate_rights_sha256 = 만들 때의 후보 승인 지문. 후보가 다시 고쳐지면 발행 관문이 막는다.
--   · 검수: 등록자와 다른 계정만(review_evidence 에 ai_review/human_review 종류와 근거를 남긴다).
--   · 발행: slug 마다 제공 중(published)인 개정은 하나. 철회는 사유와 함께 남고 행을 지우지 않는다.
-- 쓰기는 service_role(관리자 API·드레인 스크립트)만. 관리자·큐레이터만 읽는다. 학습자는 서버 로더로만 받는다.
-- 규칙 정본: apps/web/src/lib/play-video-sources/lesson.ts · lesson-server.ts

CREATE TABLE public.play_open_video_lessons (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 slug text NOT NULL CHECK(slug ~ '^ov-[a-z0-9][a-z0-9-]{1,58}$'),
 revision integer NOT NULL CHECK(revision > 0),
 candidate_id uuid NOT NULL REFERENCES public.play_video_sources(id) ON DELETE RESTRICT,
 candidate_rights_sha256 text NOT NULL CHECK(candidate_rights_sha256 ~ '^[a-f0-9]{64}$'),
 title_ko text NOT NULL CHECK(char_length(title_ko) BETWEEN 1 AND 40),
 media jsonb NOT NULL CHECK(jsonb_typeof(media)='object'),
 cues jsonb NOT NULL CHECK(jsonb_typeof(cues)='array' AND jsonb_array_length(cues) BETWEEN 3 AND 16),
 credits text NOT NULL CHECK(char_length(credits) BETWEEN 8 AND 600),
 lesson_sha256 text NOT NULL CHECK(lesson_sha256 ~ '^[a-f0-9]{64}$'),
 status text NOT NULL DEFAULT 'in_review' CHECK(status IN('in_review','approved','rejected','published','withdrawn')),
 created_by uuid NOT NULL REFERENCES auth.users(id),
 reviewed_by uuid REFERENCES auth.users(id),
 reviewed_at timestamptz,
 review_note text CHECK(review_note IS NULL OR char_length(review_note) BETWEEN 10 AND 4000),
 review_evidence jsonb CHECK(review_evidence IS NULL OR jsonb_typeof(review_evidence)='object'),
 reviewed_lesson_sha256 text CHECK(reviewed_lesson_sha256 IS NULL OR reviewed_lesson_sha256 ~ '^[a-f0-9]{64}$'),
 published_by uuid REFERENCES auth.users(id),
 published_at timestamptz,
 withdrawn_by uuid REFERENCES auth.users(id),
 withdrawn_at timestamptz,
 withdraw_reason text CHECK(withdraw_reason IS NULL OR char_length(withdraw_reason) BETWEEN 10 AND 2000),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(slug, revision),
 CONSTRAINT play_open_video_lessons_review CHECK(
   status NOT IN('approved','rejected','published','withdrawn')
   OR (reviewed_by IS NOT NULL AND reviewed_by <> created_by AND reviewed_at IS NOT NULL AND review_note IS NOT NULL AND review_evidence IS NOT NULL AND reviewed_lesson_sha256 = lesson_sha256)
 ),
 CONSTRAINT play_open_video_lessons_publish CHECK(
   status NOT IN('published','withdrawn') OR (published_by IS NOT NULL AND published_at IS NOT NULL)
 ),
 CONSTRAINT play_open_video_lessons_withdraw CHECK(
   status <> 'withdrawn' OR (withdrawn_by IS NOT NULL AND withdrawn_at IS NOT NULL AND withdraw_reason IS NOT NULL)
 )
);
CREATE UNIQUE INDEX play_open_video_lessons_one_published ON public.play_open_video_lessons(slug) WHERE status = 'published';
CREATE INDEX play_open_video_lessons_status ON public.play_open_video_lessons(status, updated_at DESC);

ALTER TABLE public.play_open_video_lessons ENABLE ROW LEVEL SECURITY;
CREATE POLICY play_open_video_lessons_admin_read ON public.play_open_video_lessons FOR SELECT TO authenticated USING(EXISTS(SELECT 1 FROM public.user_profiles WHERE user_id=(SELECT auth.uid()) AND role IN('admin','curator') AND status='active'));
REVOKE ALL ON public.play_open_video_lessons FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.play_open_video_lessons TO authenticated;
GRANT ALL ON public.play_open_video_lessons TO service_role;

COMMENT ON TABLE public.play_open_video_lessons IS 'everyEn Play 열린 영상 수업 개정 — 승인된 외부 영상 위 학습 층(자막·멈춤 질문)·독립 검수·발행/철회. 파일은 video 버킷.';
