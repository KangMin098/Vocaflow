// scripts/lcp/book-refetch-sql.mjs
// R0 Cycle 7 — book-refetch-compare 결과(JSON)에서 match_all 도서만 source_fetched_at 기록 SQL 을 만든다(적용은 별도 승인).
// usage: node scripts/lcp/book-refetch-sql.mjs <results.json> <out.sql> <rollback.sql>
import fs from 'node:fs'

const [inPath, sqlPath, rbPath] = process.argv.slice(2)
const res = JSON.parse(fs.readFileSync(inPath, 'utf8'))
const rows = Object.entries(res.books)
  .filter(([, r]) => r.outcome === 'match_all')
  .sort(([a], [b]) => a.localeCompare(b))
const n = rows.length
const values = rows.map(([id, r]) => `  ('${id}'::uuid, '${r.fetched_at}'::timestamptz)`).join(',\n')

const sql = `-- docs/final/review/book-refetch-20261112.sql
-- R0 Cycle 7 · 사용자 결정 2026-11-12 「재수집 대조 후 기록」 — 미적용(사용자 승인 후 apply).
-- 대상: 공개 원문 재수집 결과 모든 챕터 content_hash(sha256) 가 위치별로 일치(match_all)한 발행 도서 ${n}권.
-- 변경: source_fetched_at = 대조 재수집 시각(UTC) · curation_metadata.lineage 에 refetch_* 추가
--       · underivable 표식 키(underivable_marked · source_fetched_at_status · source_fetched_at_reason) 제거.
-- 트리거 trg_lb_lineage_forward_required: 표식 제거는 허용(새로 붙이는 것만 차단), status 불변이라 공개 차단 분기 미발동.
-- 기대: UPDATE ${n} · 표식 원본은 같은 트랜잭션에서 _book_refetch_20261112_backup 에 보관(롤백용).
BEGIN;

CREATE TABLE IF NOT EXISTS public._book_refetch_20261112_backup AS
SELECT id, source_fetched_at, curation_metadata->'lineage' AS lineage_before
FROM public.library_books WHERE false;
ALTER TABLE public._book_refetch_20261112_backup ENABLE ROW LEVEL SECURITY;  -- 정책 없음 = API 비노출

WITH v(id, refetch_at) AS (VALUES
${values}
)
INSERT INTO public._book_refetch_20261112_backup (id, source_fetched_at, lineage_before)
SELECT b.id, b.source_fetched_at, b.curation_metadata->'lineage'
FROM public.library_books b JOIN v USING (id)
WHERE b.status = 'published' AND b.source_fetched_at IS NULL
  AND b.curation_metadata->'lineage'->>'source_fetched_at_status' = 'underivable';

WITH v(id, refetch_at) AS (VALUES
${values}
), u AS (
  UPDATE public.library_books b
  SET source_fetched_at = v.refetch_at,
      curation_metadata = jsonb_set(
        b.curation_metadata, '{lineage}',
        ((b.curation_metadata->'lineage') - 'underivable_marked' - 'source_fetched_at_status' - 'source_fetched_at_reason')
        || jsonb_build_object('refetch_verified', true,
                              'refetch_at', to_char(v.refetch_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
                              'refetch_hash_match', 'all_chapters',
                              'refetch_run', 'book_refetch_20261112'))
  FROM v
  WHERE b.id = v.id AND b.status = 'published' AND b.source_fetched_at IS NULL
    AND b.curation_metadata->'lineage'->>'source_fetched_at_status' = 'underivable'
  RETURNING b.id
)
SELECT count(*) AS updated FROM u;  -- 기대 ${n}

DO $$
DECLARE c int;
BEGIN
  SELECT count(*) INTO c FROM public.library_books
  WHERE curation_metadata->'lineage'->>'refetch_run' = 'book_refetch_20261112'
    AND source_fetched_at IS NOT NULL
    AND curation_metadata->'lineage'->>'refetch_verified' = 'true'
    AND NOT (curation_metadata->'lineage' ? 'underivable_marked')
    AND NOT (curation_metadata->'lineage' ? 'source_fetched_at_status');
  IF c <> ${n} THEN RAISE EXCEPTION 'book_refetch_20261112: expected ${n}, got %', c; END IF;
  SELECT count(*) INTO c FROM public._book_refetch_20261112_backup;
  IF c <> ${n} THEN RAISE EXCEPTION 'book_refetch_20261112 backup: expected ${n}, got %', c; END IF;
END $$;

COMMIT;

-- 검증(적용 후):
-- SELECT count(*) FROM library_books WHERE curation_metadata->'lineage'->>'refetch_run'='book_refetch_20261112';  -- ${n}
-- SELECT count(*) FROM library_books WHERE status='published' AND source_fetched_at IS NULL;  -- 적용 전 값 − ${n}
`

const rb = `-- docs/final/review/book-refetch-20261112-rollback.sql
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
-- 기대 UPDATE ${n}
DO $$ DECLARE c int; BEGIN
  SELECT count(*) INTO c FROM public.library_books b JOIN public._book_refetch_20261112_backup k USING (id)
  WHERE b.source_fetched_at IS NULL AND b.curation_metadata->'lineage'->>'underivable_marked'='20261112';
  IF c <> ${n} THEN RAISE EXCEPTION 'rollback: expected ${n}, got %', c; END IF; END $$;
COMMIT;
-- 확인 후 별도 승인으로: DROP TABLE public._book_refetch_20261112_backup;
`
fs.writeFileSync(sqlPath, sql)
fs.writeFileSync(rbPath, rb)
console.log(`match_all=${n}`)
