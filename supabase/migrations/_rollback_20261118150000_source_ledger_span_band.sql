-- supabase/migrations/_rollback_20261118150000_source_ledger_span_band.sql
-- 되돌리기: S43 의 띠 값 표를 지운다(표의 행이 함께 사라진다 — 지우기 전 행 수를 적어 둘 것 · 데이터 삭제라 별도 승인).
-- 다른 표 · 원장 행은 건드리지 않는다.
BEGIN;
DROP INDEX IF EXISTS public.source_ledger_span_band_band;
DROP TABLE IF EXISTS public.source_ledger_span_band;
COMMIT;
