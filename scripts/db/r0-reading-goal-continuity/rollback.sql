-- scripts/db/r0-reading-goal-continuity/rollback.sql
--
-- PROPOSAL ONLY — proposal.sql 의 비파괴 철회. 학습자 이력 행을 지우지 않는다.
-- 순서: ① 새 writer 를 먼저 닫는다 → ② 읽기 RPC · 표 SELECT 를 닫는다. 표 · 함수 · 행 · 정책은 그대로 남는다.
-- 다시 열기(재승인 후): proposal.sql 의 5절 grant 와 2절 표 grant select 만 다시 실행한다.
-- DROP TABLE · DROP FUNCTION · DELETE · TRUNCATE 는 승인되지 않은 파괴적 되돌리기다 — 여기 넣지 않는다.

begin;

-- ① writer
revoke execute on function public.reading_goal_append(uuid, text, uuid, integer, text, integer) from authenticated;

-- ② 읽기
revoke execute on function public.reading_goal_load() from authenticated;
revoke execute on function public.reading_goal_status_by_request_key(uuid) from authenticated;
revoke execute on function public.reading_goal_revision_json(public.reading_goal_revision) from authenticated;
revoke select on public.reading_goal_revision from authenticated;

commit;
