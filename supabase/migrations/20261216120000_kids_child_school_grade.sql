-- supabase/migrations/20261216120000_kids_child_school_grade.sql
-- 보호자가 넣는 학년(0=미취학) — Play 「다음 앱을 해 볼 때」 판정에만 쓴다(PLAY_SCOPE_KR_DESIGN P5). 2026-12-16 사용자 승인·적용.
alter table public.kids_child_profiles
  add column school_grade smallint
  check (school_grade between 0 and 12);
comment on column public.kids_child_profiles.school_grade is
  '보호자가 입력하는 학년(0=미취학). 다음 앱 판정에만 사용';
