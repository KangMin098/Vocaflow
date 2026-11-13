-- scripts/db/20261113-learning-records-dedupe/cleanup.sql
-- DRAFT — 데이터 삭제. 사용자 별도 명시 승인 전 실행 금지. 마이그레이션 20261113110000(UNIQUE 인덱스)보다 먼저 실행한다.
-- 대상: user 4820844c-7887-4209-9d0f-e66be804a8c5 의 learning_records 중복 9쌍(2026-11-13 00:14Z~11:52Z, 전부 flashcard,
--   쌍마다 rating·module 동일 — 2026-11-13 조회 기준 전체 이력의 중복 그룹 전부). 쌍마다 id 가 큰 쪽 1행씩, 정확히 9행을 지운다.
--   행 수가 9가 아니면 전체를 되돌린다(그사이 새 중복이 생겼으면 이 초안을 다시 만든다).
-- SRS 상태: 경합한 요청들은 같은 기준 카드를 읽어 같은 값을 썼다 — vocabularies D/S·review_count 는 한 번만 적용(Team A 실측 review_count=1). 카드 수정 없음.
-- daily_activity: INSERT 트리거(agg_daily_activity_from_learning_record)가 중복 행마다 total_reviews·by_module[module] 를 +1 했다.
--   ③ 은 지운 행을 (user, KST 날짜, module)로 묶어 같은 수만큼 빼는 **선택** 보정이다(트리거 식과 같은 날짜 계산). 원치 않으면 ③ 블록만 뺀다.
-- 복구: insert into public.learning_records select * from public.learning_records_dedupe_backup_20261113;
--   (복구 insert 는 트리거로 daily_activity 를 다시 +1 하므로 ③ 을 적용했다면 그것으로 원상이 된다)
begin;
-- ① 백업
create table if not exists public.learning_records_dedupe_backup_20261113 as
  select * from public.learning_records where false;
alter table public.learning_records_dedupe_backup_20261113 enable row level security;
insert into public.learning_records_dedupe_backup_20261113
  select * from public.learning_records
  where user_id = '4820844c-7887-4209-9d0f-e66be804a8c5' and id in (
    '4c84daf8-45f7-4a49-9f53-43e97e8df44f','74c99802-f23e-48e2-ae56-2e03d75b5223','83365f76-9574-48a3-85e0-4764f0b4980b',
    '956c7df2-4d96-4836-9cd5-705f44652ff7','8f4c3601-a7be-4ae2-bacc-dd32c5cdd5ed','778f19b7-3e99-4437-b359-7b1d4357d7c8',
    'd4f34ed8-4eda-4b26-9f6a-1693ae13f5dd','92eeecef-4982-4f11-89f9-b6843859626e','d2234a51-5698-49be-a127-16ec0366a220');
-- ② 삭제(정확히 9행, 각 행에 같은 키의 남는 짝이 있어야 함)
do $$ declare n int; begin
  delete from public.learning_records d
  using public.learning_records_dedupe_backup_20261113 b
  where d.id = b.id
    and exists (select 1 from public.learning_records k
                where k.user_id = d.user_id and k.vocabulary_id = d.vocabulary_id
                  and k.attempted_at = d.attempted_at and k.id < d.id);
  get diagnostics n = row_count;
  if n <> 9 then raise exception 'expected 9 rows, got %', n; end if;
end $$;
-- ③ 선택: daily_activity 과집계 보정
update public.daily_activity da
set total_reviews = greatest(0, da.total_reviews - x.n),
    by_module = da.by_module || jsonb_build_object(x.module,
      greatest(0, coalesce((da.by_module ->> x.module)::int, 0) - x.n))
from (select user_id, (attempted_at at time zone 'Asia/Seoul')::date as d, module::text as module, count(*)::int as n
      from public.learning_records_dedupe_backup_20261113 group by 1,2,3) x
where da.user_id = x.user_id and da.date = x.d;
commit;
