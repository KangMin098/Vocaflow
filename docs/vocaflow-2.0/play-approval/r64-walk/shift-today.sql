-- docs/vocaflow-2.0/play-approval/r64-walk/shift-today.sql
-- 64차 5 브라우저 걷기(상시 승인 · 고치기만 · 지우기 0): 검사64-섬1(36b833d3-14f9-46b6-a503-857c9d6bf34a) 한 아이만.
-- 오늘(KST) 마친 코스 행의 completed_at 을 2026-01-01+ordinal 일 19:00 KST 로 옮긴다(하루 한 번 완료 제약 — 단원 확인 · 승급을 브라우저로 이어 걷기 위해).
begin;
update kids_curriculum_progress set completed_at = (timestamp '2026-01-01 19:00' + ordinal * interval '1 day') at time zone 'Asia/Seoul'
 where child_id='36b833d3-14f9-46b6-a503-857c9d6bf34a' and completed_at is not null and (completed_at at time zone 'Asia/Seoul')::date = (now() at time zone 'Asia/Seoul')::date;
commit;
