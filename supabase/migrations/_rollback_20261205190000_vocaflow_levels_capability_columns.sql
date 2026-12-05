-- supabase/migrations/_rollback_20261205190000_vocaflow_levels_capability_columns.sql
-- 복구: 20261205190000 이 더한 컬럼 6개만 지운다(기존 컬럼·행은 그대로). 값은 새 컬럼에만 있었으므로 손실은 그 값뿐이다.
ALTER TABLE public.vocaflow_levels
  DROP COLUMN IF EXISTS capability_name_ko,
  DROP COLUMN IF EXISTS kr_reality_line,
  DROP COLUMN IF EXISTS kr_advanced_line,
  DROP COLUMN IF EXISTS kr_exam_line,
  DROP COLUMN IF EXISTS kr_public_line,
  DROP COLUMN IF EXISTS dict_cumulative_count;
