-- supabase/migrations/20261113050000_sql_stage_20261113.sql
-- 승인된 재공개 SQL(SHA 484d1a14…)을 원문 그대로 올려 DB 안에서 SHA 확인 후 실행하기 위한 임시 표(2026-11-13 승인). 실행 뒤 060000 에서 삭제.
create table if not exists public._sql_stage_20261113 (seq int primary key, body text not null);
alter table public._sql_stage_20261113 enable row level security;
revoke all on public._sql_stage_20261113 from anon, authenticated;
