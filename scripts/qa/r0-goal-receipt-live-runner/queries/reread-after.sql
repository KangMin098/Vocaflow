-- scripts/qa/r0-goal-receipt-live-runner/queries/reread-after.sql — READ-ONLY after check for the receipt re-read (T-0517).
-- TEXT ONLY in this packet. SELECT only. Parameters: :a_id / :b_id, :attempt_id (the id bound in the preflight snapshot).
-- Expected: every count equals the preflight count (0 delta, both accounts), and the existing row is unchanged.
-- Equal counts do not prove that no UPDATE happened; that limitation stays stated.

-- 1) after counts (same columns as reread-preflight.sql section 1) → `reread.mjs check --before <preflight> --after <this>`
select 'account' as k, u.label,
  (select count(*) from public.csat_item_attempts c where c.user_id = u.id)                          as attempts,
  (select count(*) from public.csat_item_attempts c where c.user_id = u.id and c.goal_id is not null) as bound_attempts,
  (select count(*) from public.article_practice_receipt x where x.user_id = u.id)                    as receipts,
  (select count(*) from public.reading_goal_revision g where g.user_id = u.id)                       as goal_rows,
  (select count(*) from public.texts t where t.user_id = u.id and t.source_url like 'article:%')     as article_texts,
  (select count(*) from public.funnel_events f where f.user_id = u.id)                               as funnel_events
from (values ('A', :'a_id'::uuid), ('B', :'b_id'::uuid)) as u(label, id);

-- 2) the same existing attempt/receipt is still bound to the same goal revision
select 'receipt' as k, c.id = x.attempt_id as same_attempt, c.goal_revision = 1 as goal_revision_1,
  x.correct = c.is_correct as same_correct
from public.csat_item_attempts c join public.article_practice_receipt x on x.attempt_id = c.id
where c.id = :'attempt_id'::uuid and c.user_id = :'a_id'::uuid;
