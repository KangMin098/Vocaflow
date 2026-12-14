-- scripts/db/play-confirm-course/apply.sql
-- 승인 ③ 후보(적용하지 않음 — 사용자 대화 승인 뒤 apply_migration).
-- F4(PLAY_MOTTO_FOLLOWUP): 보호자 「들었어요」 확인을 activity_id 만이 아니라 course_id + revision + activity_id 로 맞춘다.
-- 기존 행은 두 열이 NULL 로 남는다(옛 확인 — 코스를 모름). 앱은 NULL 행을 activity_id 로만 맞추는 옛 규칙으로 읽는다.
-- 데이터 삭제·변경 없음. 열 추가와 형식 CHECK 만.
ALTER TABLE public.play_output_confirmations
  ADD COLUMN course_id text CHECK (course_id IS NULL OR course_id ~ '^[a-zA-Z0-9:_-]{1,120}$'),
  ADD COLUMN revision text CHECK (revision IS NULL OR revision ~ '^[a-zA-Z0-9:._-]{1,80}$'),
  ADD CONSTRAINT play_output_confirmations_course_pair CHECK ((course_id IS NULL) = (revision IS NULL));
