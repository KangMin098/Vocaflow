-- supabase/migrations/20261110070000_grant_execute_is_valid_assignment_words.sql
--
-- 교사가 자기 학급에 과제를 보낼 수 없던 결함 수정(2026-11-10 J09-2 실환경 검증에서 발견).
--
-- 원인: `class_assignments.words` 의 CHECK 제약 `class_assignments_words_shape` 가 부르는
--   `public.is_valid_assignment_words(jsonb)` 에 `authenticated` 역할의 EXECUTE 권한이 없다
--   (20260919232557_default_privileges_global_revoke_public_execute 이후). CHECK 는 삽입하는 세션의 권한으로
--   평가되므로, RLS `ca_teacher_all` WITH CHECK 를 통과하는 주인의 INSERT 도 PostgREST 403
--   「permission denied for function is_valid_assignment_words」로 실패하고 화면은 「이 학급에 보낼 권한이 없어요」를 보인다.
--   service_role 은 권한이 있어 기존 RLS 회귀 시험(주인 행을 service_role 로 생성)은 이를 잡지 못했다.
--
-- 변경: 그 함수 하나에 authenticated EXECUTE 만 부여한다. anon 은 RLS(WITH CHECK) 에서 먼저 거부되므로 부여하지 않는다.
--   함수 본문·제약·정책·데이터는 바꾸지 않는다. 멱등(GRANT 재실행 안전).
-- 영향: class_assignments INSERT/UPDATE 를 하는 authenticated 세션(교사)이 CHECK 를 평가할 수 있게 된다. 다른 표 무영향.
-- 복구: REVOKE EXECUTE ON FUNCTION public.is_valid_assignment_words(jsonb) FROM authenticated;

GRANT EXECUTE ON FUNCTION public.is_valid_assignment_words(jsonb) TO authenticated;
