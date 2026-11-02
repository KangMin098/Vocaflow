-- scripts/qa/r0-goal-receipt-live/checks.sql — READ-ONLY before/after checks for the proposed Core3 live QA (T-0509).
-- SELECT only. :a_id / :b_id are the configured QA learner ids (from the private config, never printed in evidence).
-- Run once before the first write and once after the last step; the diff must be within scope.proposed.json bounds.
select 'counts' as k, u.label,
  (select count(*) from public.csat_item_attempts c where c.user_id = u.id)                          as attempts,
  (select count(*) from public.csat_item_attempts c where c.user_id = u.id and c.goal_id is not null) as bound_attempts,
  (select count(*) from public.article_practice_receipt x where x.user_id = u.id)                    as receipts,
  (select count(*) from public.reading_goal_revision g where g.user_id = u.id)                       as goal_rows,
  (select count(*) from public.texts t where t.user_id = u.id and t.source_url like 'article:%')     as article_texts,
  (select count(*) from public.funnel_events f where f.user_id = u.id)                               as funnel_events,
  (select status from public.user_profiles p where p.user_id = u.id)                                 as profile_status
from (values ('A', :'a_id'::uuid), ('B', :'b_id'::uuid)) as u(label, id);

-- active C-RD1 v1 goals of A (latest revision per goal) — must be >= 1 (else BLOCKED_MISSING_FIXTURE)
select g.goal_id, g.revision, g.lifecycle
  from (select distinct on (goal_id) * from public.reading_goal_revision where user_id = :'a_id'::uuid order by goal_id, revision desc) g
 where g.lifecycle = 'active' and g.template_id = 'C-RD1' and g.template_version = 1;

-- after the submit: the exact new attempt and its receipt (by the attempt id the app received)
select c.id = x.attempt_id as same_attempt, c.goal_id, c.goal_revision, x.submitted_choice_index, x.correct = c.is_correct as same_correct
  from public.csat_item_attempts c left join public.article_practice_receipt x on x.attempt_id = c.id
 where c.id = :'attempt_id'::uuid and c.user_id = :'a_id'::uuid;

-- definitions still equal to the source pins (md5 of pg_get_functiondef)
select p.proname, md5(pg_get_functiondef(p.oid)) as def_md5
  from pg_proc p
 where p.pronamespace = 'public'::regnamespace
   and p.proname in ('grade_dcp_item', 'submit_article_practice', 'submit_article_practice_with_goal',
                     'submit_article_practice_with_goal_receipted', 'get_article_practice_receipt', 'article_practice_receipt_capture')
 order by 1;
