-- supabase/migrations/20261209150000_play_read_along_lines.sql
-- Play 따라 읽기 표시 보강(presentation overlay). 발행된 꾸러미는 바꾸지 않는다.
-- 책 쪽 낭독 소리(audio 경로)마다 문장과 낱말 시작 초(line)를 둔다. 서버는 공개 WAV 의 SHA-256 이
-- audio_sha256 과 같을 때만 쪽에 line 을 붙인다. 학습 기록·정답·코스 순서에는 쓰지 않는다.
-- 읽기·쓰기 모두 service role 만(정렬 스크립트·서버 로더). anon/authenticated 권한 없음.
CREATE TABLE IF NOT EXISTS public.play_read_along_lines (
  audio text PRIMARY KEY CHECK (audio ~ '^/kids/media/[a-z0-9][a-z0-9/_-]*\.wav$' AND length(audio) <= 200),
  audio_sha256 text NOT NULL CHECK (audio_sha256 ~ '^[a-f0-9]{64}$'),
  line jsonb NOT NULL CHECK (jsonb_typeof(line) = 'object' AND jsonb_typeof(line->'text') = 'string' AND jsonb_typeof(line->'cues') = 'array'),
  method text NOT NULL CHECK (method IN ('installed_voice_respeak_byte_identical')),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.play_read_along_lines ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.play_read_along_lines FROM anon, authenticated;
COMMENT ON TABLE public.play_read_along_lines IS 'Play 책 낭독 따라 읽기(표시 보강). 공개 WAV 해시가 같을 때만 적용. 학습 증거 아님.';
