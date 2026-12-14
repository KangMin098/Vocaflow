-- scripts/db/play-graduation/apply.sql
-- 초안 · 적용하지 않음(사용자 승인 대기). 졸업 평가 시도(PLAY_MOTTO_DESIGN §3) 저장 표.
-- 지금 코드는 apps/web/src/app/kids/_data/graduation-store.ts 의 메모리 포트를 쓴다. 승인·적용 뒤 그 파일만 DB 구현으로 바꾼다.
-- 쓰기는 서버(service_role)만, 읽기는 보호자 본인 아이만. 같은 아이·같은 서울 날짜 실제 시도는 하나(부분 유니크).
CREATE TABLE public.play_graduation_attempts (
  id uuid PRIMARY KEY,
  child_id uuid NOT NULL,
  guardian_id uuid NOT NULL,
  set_id text NOT NULL,
  seoul_day date NOT NULL,
  results jsonb NOT NULL CHECK (jsonb_typeof(results) = 'object' AND results ?& ARRAY['listen','read','speak','write']),
  responses jsonb NOT NULL CHECK (jsonb_typeof(responses) = 'object'),
  preview boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  FOREIGN KEY (child_id, guardian_id) REFERENCES public.kids_child_profiles(id, guardian_id)
);
CREATE UNIQUE INDEX play_graduation_attempts_one_per_day ON public.play_graduation_attempts(child_id, seoul_day) WHERE NOT preview;
CREATE INDEX play_graduation_attempts_child ON public.play_graduation_attempts(child_id, created_at);
ALTER TABLE public.play_graduation_attempts ENABLE ROW LEVEL SECURITY;
CREATE POLICY play_graduation_attempts_read ON public.play_graduation_attempts FOR SELECT TO authenticated USING (guardian_id = (SELECT auth.uid()));
REVOKE ALL ON public.play_graduation_attempts FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.play_graduation_attempts TO authenticated;
