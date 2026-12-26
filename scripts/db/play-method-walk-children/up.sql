-- scripts/db/play-method-walk-children/up.sql
-- 방법 정렬 2차 §4 걷기용 검사 아이 셋 (dev vocaflow-dev 전용). 검사용 표시: display_name 이 '검사2차-' 로 시작.
-- 보호자 = 개발 검수 계정 learner_a(4820844c-…, .env.lcp-story-dev-e2e.local 의 VFC_STORY_DEV_LEARNER_A). 나이는 칸이 없어 school_grade 로만(0 = 미취학).
insert into public.kids_child_profiles (guardian_id, display_name, avatar, guardian_consent_at, school_grade)
values
  ('4820844c-7887-4209-9d0f-e66be804a8c5', '검사2차-가5세', 'seed', now(), 0),
  ('4820844c-7887-4209-9d0f-e66be804a8c5', '검사2차-나7세', 'seed', now(), 1),
  ('4820844c-7887-4209-9d0f-e66be804a8c5', '검사2차-다초2', 'seed', now(), 2)
returning id, display_name, school_grade;
