-- scripts/db/t0195/phase2-revoke.sql — 2단계. 새 함수로 전환한 앱이 서빙되고 검증된 **뒤에만** 적용.
-- 정답표 전체를 주는 기존 함수를 학습자 역할에서 닫는다(service_role 은 유지 — 관리·드레인).
-- 적용 뒤 같은 내용을 마이그레이션으로도 남겨 새 DB 재구축에서도 최종 권한이 재현되게 한다.
BEGIN;
REVOKE EXECUTE ON FUNCTION public.select_book_chapter_quiz(uuid, int) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.select_book_chapter_quiz(uuid, int) FROM anon;
REVOKE EXECUTE ON FUNCTION public.select_book_chapter_quiz(uuid, int) FROM PUBLIC;
COMMIT;
