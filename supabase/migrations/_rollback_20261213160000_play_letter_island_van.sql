-- supabase/migrations/_rollback_20261213160000_play_letter_island_van.sql
-- 복구: van 을 적용 전(core 없음 · kid_safe NULL)으로, fat kid_safe 를 true 로. 행 삭제 포함 — 별도 승인 후 실행.
-- 주의: 되돌리면 van 을 쓰는 글자 섬 꾸러미의 낱말 관문이 막힌다.
DELETE FROM public.dictionary_kid_core WHERE word = 'van' AND source = 'play_curriculum' AND evidence->>'migration' = '20261213160000';
UPDATE public.shared_dictionary SET kid_safe = NULL WHERE word = 'van' AND kid_safe = true;
UPDATE public.shared_dictionary SET kid_safe = true WHERE word = 'fat' AND kid_safe IS NULL;
