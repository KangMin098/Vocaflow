-- supabase/migrations/20261205250500_kid_core_sources.sql
-- 승인 대기 — dictionary_kid_core.source 허용값 확장 + 근거 열 추가(nullable, 기존 행 영향 없음)
ALTER TABLE public.dictionary_kid_core
  DROP CONSTRAINT IF EXISTS dictionary_kid_core_source_check;
ALTER TABLE public.dictionary_kid_core
  ADD CONSTRAINT dictionary_kid_core_source_check CHECK (source IN (
    'v0_fill_report', 'picture_book_audit',
    'dispersion_corpus', 'dolch', 'fry', 'aoa'
  ));
ALTER TABLE public.dictionary_kid_core
  ADD COLUMN IF NOT EXISTS evidence jsonb,
  ADD COLUMN IF NOT EXISTS split text;
COMMENT ON COLUMN public.dictionary_kid_core.evidence IS '보정 근거(출처별 수치·목록 위치)';
COMMENT ON COLUMN public.dictionary_kid_core.split IS '보정 표 분할(검증용 구분)';
-- 복구: DROP COLUMN evidence, split; 제약을 ('v0_fill_report','picture_book_audit') 로 되돌림(새 source 행이 있으면 먼저 처리)
