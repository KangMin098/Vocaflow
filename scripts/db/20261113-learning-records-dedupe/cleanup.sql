-- scripts/db/20261113-learning-records-dedupe/cleanup.sql
-- DRAFT — 데이터 삭제. 사용자 별도 명시 승인 전 실행 금지.
-- 대상: user 4820844c-7887-4209-9d0f-e66be804a8c5 의 learning_records 중복 6쌍(2026-11-13 00:14Z~05:11Z, flashcard,
--   쌍마다 rating·module 동일). 쌍마다 id 가 큰 쪽 1행씩, 정확히 6행을 지운다. 지운 행은 백업 표에 보관한다.
-- SRS 상태: 경합한 두 요청은 같은 기준 카드를 읽어 같은 값을 썼으므로 vocabularies D/S 는 한 번만 적용됐다 — 카드 수정 없음.
--   daily_activity 는 트리거(agg_daily_activity_from_learning_record)가 INSERT 시 집계했으므로 해당 일 카운트가 6 높을 수 있다(별도 판단).
-- 복구: insert into public.learning_records select * from public.learning_records_dedupe_backup_20261113;
begin;
create table if not exists public.learning_records_dedupe_backup_20261113 as
  select * from public.learning_records where false;
alter table public.learning_records_dedupe_backup_20261113 enable row level security;
insert into public.learning_records_dedupe_backup_20261113
  select * from public.learning_records where id in (
    '778f19b7-3e99-4437-b359-7b1d4357d7c8','83365f76-9574-48a3-85e0-4764f0b4980b','956c7df2-4d96-4836-9cd5-705f44652ff7',
    '8f4c3601-a7be-4ae2-bacc-dd32c5cdd5ed','4c84daf8-45f7-4a49-9f53-43e97e8df44f','74c99802-f23e-48e2-ae56-2e03d75b5223');
do $$ declare n int; begin
  delete from public.learning_records where id in (
    '778f19b7-3e99-4437-b359-7b1d4357d7c8','83365f76-9574-48a3-85e0-4764f0b4980b','956c7df2-4d96-4836-9cd5-705f44652ff7',
    '8f4c3601-a7be-4ae2-bacc-dd32c5cdd5ed','4c84daf8-45f7-4a49-9f53-43e97e8df44f','74c99802-f23e-48e2-ae56-2e03d75b5223')
    and user_id = '4820844c-7887-4209-9d0f-e66be804a8c5';
  get diagnostics n = row_count;
  if n <> 6 then raise exception 'expected 6 rows, got %', n; end if;
end $$;
commit;
