-- scripts/qa/r0-goal-receipt-live-runner/queries/after.sql — READ-ONLY after-run check (T-0517). TEXT ONLY: not executed by this packet.
-- SELECT only. Parameters: :a_id / :b_id, :article_id, :attempt_id (taken from the receipt URL the app showed — never guessed
-- or looked up as "latest"). Results feed `run.mjs check --before <preflight counts> --after <these counts>` and the row checks below.
-- Even when everything matches, the result stays partial: submitted RPC args / presented payload and the total UPDATE count are
-- not observable from these rows (scope.limitations).

-- 1) after counts (same columns as preflight.sql section 1)
select 'account' as k, u.label,
  (select count(*) from public.csat_item_attempts c where c.user_id = u.id)                          as attempts,
  (select count(*) from public.csat_item_attempts c where c.user_id = u.id and c.goal_id is not null) as bound_attempts,
  (select count(*) from public.article_practice_receipt x where x.user_id = u.id)                    as receipts,
  (select count(*) from public.reading_goal_revision g where g.user_id = u.id)                       as goal_rows,
  (select count(*) from public.texts t where t.user_id = u.id and t.source_url like 'article:%')     as article_texts,
  (select count(*) from public.funnel_events f where f.user_id = u.id)                               as funnel_events
from (values ('A', :'a_id'::uuid), ('B', :'b_id'::uuid)) as u(label, id);

-- 2) the one new goal: exactly one row for A, revision 1, active, C-RD1 v1, action create
select 'goal' as k, g.goal_id, g.revision, g.lifecycle, g.action, g.template_id, g.template_version
from public.reading_goal_revision g where g.user_id = :'a_id'::uuid;

-- 3) the exact attempt and its receipt are the same row, bound to that goal revision, on the scoped article/item
select 'attempt' as k, c.id = x.attempt_id as same_attempt, c.user_id = :'a_id'::uuid as owner_a,
  c.goal_id = g.goal_id and c.goal_revision = 1 as bound_to_new_goal,
  x.article_id = :'article_id'::uuid as same_article,
  x.item_id in ('b69f287f-7d20-4770-8b88-8dfe0050ad0f'::uuid, 'b72011b0-91e1-46bc-bf35-d2ef20f1aaea'::uuid) as scoped_item,
  x.correct = c.is_correct as same_correct, x.submitted_choice_index between 0 and 4 as choice_index_in_range
from public.csat_item_attempts c
left join public.article_practice_receipt x on x.attempt_id = c.id
left join public.reading_goal_revision g on g.user_id = c.user_id
where c.id = :'attempt_id'::uuid;

-- 4) definitions unchanged during the run (same list as preflight.sql section 4)
select p.proname, md5(pg_get_functiondef(p.oid)) as def_md5
from pg_proc p
where p.pronamespace = 'public'::regnamespace
  and p.proname in ('reading_goal_append', 'reading_goal_load', 'reading_goal_status_by_request_key', 'reading_goal_append_only',
                    'grade_dcp_item', 'submit_article_practice', 'submit_article_practice_with_goal',
                    'submit_article_practice_with_goal_receipted', 'get_article_practice_receipt', 'article_practice_receipt_capture')
order by 1;
