-- 되돌리기: 20261118050000_source_ledger_rubric_sub.sql
-- ⚠️ '…-sub' 판의 행이 있으면 제약을 다시 걸 수 없다 — 그 행을 먼저 지워야 하고, 그것은 데이터 삭제라 따로 명시 승인을 받는다.
alter table public.source_ledger drop constraint if exists source_ledger_rubric_version_check;
alter table public.source_ledger add constraint source_ledger_rubric_version_check
  check (rubric_version ~ '^[0-9]+([.][0-9]+)?$');
