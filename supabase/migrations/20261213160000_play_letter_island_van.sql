-- supabase/migrations/20261213160000_play_letter_island_van.sql
-- 글자 섬 i2-l10-u1 낱말 교체(fat → van) — 2026-12-13 Codex 독립 검수: fat(통통한) 그림이 체형 놀림 위험.
--   van: dictionary_kid_core 0층 추가(play_curriculum) + kid_safe NULL→true(승합차 · 기본 뜻 확인).
--   fat: 20261213150000 이 NULL→true 로 바꾼 kid_safe 를 NULL(미판정)로 되돌린다. core 행은 남긴다(삭제 없음 — 관문은 둘 다 필요하므로 통과하지 않음).
-- 복구: _rollback_20261213160000_play_letter_island_van.sql
DO $$
BEGIN
  IF (SELECT count(*) FROM public.shared_dictionary WHERE word IN ('van','fat')) <> 2 THEN RAISE EXCEPTION 'van/fat dictionary rows expected'; END IF;
  INSERT INTO public.dictionary_kid_core(word, kid_v_level, source, evidence)
  VALUES ('van', 0, 'play_curriculum', jsonb_build_object('island', 'letter-island', 'unit', 'i2-l10-u1', 'replaces', 'fat', 'migration', '20261213160000'))
  ON CONFLICT (word) DO NOTHING;
  UPDATE public.shared_dictionary SET kid_safe = true WHERE word = 'van' AND kid_safe IS NULL;
  UPDATE public.shared_dictionary SET kid_safe = NULL WHERE word = 'fat' AND kid_safe = true;
END $$;
