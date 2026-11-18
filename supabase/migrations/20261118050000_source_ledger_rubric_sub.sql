-- supabase/migrations/20261118050000_source_ledger_rubric_sub.sql
--
-- 원천 원장 — 재분할 토막의 판 이름 '1.1-sub' 를 받는다(S36 · 사용자 승인 「길 B」 · 제안 _f/s35/RESPLIT_LEDGER_PROPOSAL.sql 그대로).
-- 기존 CHECK 하나의 정규식에 '(-sub)?' 만 더한다. 유일 키 (article_id, rubric_version, content_sha256)는 그대로 —
-- 토막은 부모와 글 · 본문 해시가 같아도 판 이름으로 다른 행이 된다. 순수 완화라 기존 행에 영향 없음.
-- 되돌리기: _rollback_20261118050000_source_ledger_rubric_sub.sql (그 판의 행이 0 일 때만)

alter table public.source_ledger drop constraint if exists source_ledger_rubric_version_check;
alter table public.source_ledger add constraint source_ledger_rubric_version_check
  check (rubric_version ~ '^[0-9]+([.][0-9]+)?(-sub)?$');
