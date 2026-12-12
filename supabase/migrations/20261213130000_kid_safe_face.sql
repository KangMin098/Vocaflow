-- supabase/migrations/20261213130000_kid_safe_face.sql
-- V0 핵심 낱말 중 유일한 kid_safe 미판정(NULL) 'face'(얼굴, 표면) — 기본 뜻 확인 후 true.
--   20261207200000_kids_curriculum.sql 과 같은 규칙: NULL 만 채우고 기존 true/false 판정은 건드리지 않는다.
--   발견 경위: 열린 영상 수업 ov-gran-dillama 등록이 낱말 관문(kid_safe 아님: face)에서 멈췄다(2026-12-13).
-- 복구: _rollback_20261213130000_kid_safe_face.sql (이 마이그레이션이 바꾼 경우에만 NULL 로 되돌림).
UPDATE public.shared_dictionary d SET kid_safe = true
WHERE d.kid_safe IS NULL
  AND d.word = 'face'
  AND EXISTS (SELECT 1 FROM public.dictionary_kid_core c WHERE c.word = d.word AND c.kid_v_level = 0);
