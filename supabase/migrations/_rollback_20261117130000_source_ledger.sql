-- 되돌리기: 20261117130000_source_ledger.sql
-- ⚠️ 적재 뒤에는 원장 행이 함께 지워진다 — 데이터 삭제이므로 따로 명시 승인을 받은 뒤에만 실행한다.
-- 실행 전 확인: 두 표를 가리키는 다른 표의 외래 키 · 뷰 · 함수가 0 인지(S28 에서 0 확인).
BEGIN;
DROP TABLE public.source_ledger_span;
DROP TABLE public.source_ledger;
COMMIT;
