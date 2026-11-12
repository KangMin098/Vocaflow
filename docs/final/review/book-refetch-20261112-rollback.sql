-- docs/final/review/book-refetch-20261112-rollback.sql
-- book-refetch-20261112.sql 롤백 — 보관 표에서 lineage 원본 복원, source_fetched_at NULL.
-- 주의: 표식 복원은 underivable_marked 를 "되살리는" 것이라 트리거(새로 붙이기 차단)에 걸린다 →
--       같은 트랜잭션에서 트리거를 잠시 끈다(ALTER TABLE … DISABLE TRIGGER 는 소유자 권한 필요).
BEGIN;
ALTER TABLE public.library_books DISABLE TRIGGER trg_lb_lineage_forward_required;
UPDATE public.library_books b
SET source_fetched_at = k.source_fetched_at,  -- 원래 NULL
    curation_metadata = jsonb_set(b.curation_metadata, '{lineage}', k.lineage_before)
FROM public._book_refetch_20261112_backup k
WHERE b.id = k.id AND b.curation_metadata->'lineage'->>'refetch_run' = 'book_refetch_20261112';
ALTER TABLE public.library_books ENABLE TRIGGER trg_lb_lineage_forward_required;
-- 기대 UPDATE 211
DO $$ DECLARE c int; BEGIN
  SELECT count(*) INTO c FROM public.library_books b JOIN public._book_refetch_20261112_backup k USING (id)
  WHERE b.source_fetched_at IS NULL AND b.curation_metadata->'lineage'->>'underivable_marked'='20261112';
  IF c <> 211 THEN RAISE EXCEPTION 'rollback: expected 211, got %', c; END IF; END $$;
COMMIT;
-- 확인 후 별도 승인으로: DROP TABLE public._book_refetch_20261112_backup;
