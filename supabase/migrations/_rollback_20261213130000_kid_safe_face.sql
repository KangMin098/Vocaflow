-- supabase/migrations/_rollback_20261213130000_kid_safe_face.sql
-- 복구: 'face' 의 kid_safe 를 적용 전 값(NULL, 미판정)으로 되돌린다. 행은 지우지 않는다.
-- 주의: 되돌리면 'face' 를 쓰는 열린 영상 수업·Play 유닛의 낱말 관문이 다시 막힌다.
UPDATE public.shared_dictionary SET kid_safe = NULL WHERE word = 'face' AND kid_safe = true;
