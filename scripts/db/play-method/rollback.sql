-- scripts/db/play-method/rollback.sql
-- 20261221100000_play_method_alignment 되돌리기. 쌓인 기록(들머리 확인·읽은 양 칸)을 지운다 — 별도 명시 승인 뒤에만.
DROP FUNCTION IF EXISTS public.play_mark_daily_limit_chosen(uuid);
ALTER TABLE public.kids_guardian_settings DROP COLUMN IF EXISTS daily_limit_chosen;
DROP TABLE IF EXISTS public.play_unit_checks;
ALTER TABLE public.play_book_reads
  DROP CONSTRAINT IF EXISTS play_book_reads_quick_pages_le,
  DROP COLUMN IF EXISTS quick_pages,
  DROP COLUMN IF EXISTS page_count,
  DROP COLUMN IF EXISTS listened_seconds,
  DROP COLUMN IF EXISTS word_count,
  DROP COLUMN IF EXISTS source,
  DROP COLUMN IF EXISTS way;
