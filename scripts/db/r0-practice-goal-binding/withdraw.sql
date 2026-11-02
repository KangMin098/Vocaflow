-- scripts/db/r0-practice-goal-binding/withdraw.sql
--
-- PROPOSAL ONLY: non-deleting access withdrawal for proposal.sql (T-0424). Not applied anywhere.
-- Stops new goal-bound submissions. Keeps every row, column, constraint and the guard trigger, so already recorded
--   bindings stay exactly as written and still cannot be changed by API roles. No DROP, TRUNCATE, DELETE or UPDATE.
-- The unbound 4-arg submit_article_practice is not touched and keeps working.
-- Re-enable later only by a separately approved GRANT.

begin;
revoke all on function public.submit_article_practice_with_goal(uuid, uuid, uuid, int, uuid, int)
  from public, anon, authenticated, service_role;
commit;
