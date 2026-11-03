-- scripts/qa/r0-goal-receipt-live-runner/queries/reread-preflight.sql — READ-ONLY fresh preflight for the receipt re-read (T-0517).
-- TEXT ONLY in this packet. SELECT only; no function with side effects. Parameters: :a_id / :b_id (QA learner ids, never printed in
-- evidence), :article_id = 267ef969-2a3a-4dc9-b6b7-a85246df543f. The operator builds the snapshot JSON that checkRereadPreflight()
-- validates (reread/scope.proposed.json preflight_snapshot.shape), bound to the reread scope sha and source commit, taken_at = now().

-- 1) accounts + before counts (A must have exactly 1 goal row, 1 bound attempt, 1 receipt; B must be empty)
select 'account' as k, u.label, u.id as user_id,
  (select p.status from public.user_profiles p where p.user_id = u.id)                                as profile_status,
  (select count(*) from public.csat_item_attempts c where c.user_id = u.id)                          as attempts,
  (select count(*) from public.csat_item_attempts c where c.user_id = u.id and c.goal_id is not null) as bound_attempts,
  (select count(*) from public.article_practice_receipt x where x.user_id = u.id)                    as receipts,
  (select count(*) from public.reading_goal_revision g where g.user_id = u.id)                       as goal_rows,
  (select count(*) from public.texts t where t.user_id = u.id and t.source_url like 'article:%')     as article_texts,
  (select count(*) from public.funnel_events f where f.user_id = u.id)                               as funnel_events
from (values ('A', :'a_id'::uuid), ('B', :'b_id'::uuid)) as u(label, id);

-- 2) the ONE existing goal-bound attempt of A and its receipt (exactly one row expected; any other count => STOP)
select 'receipt' as k, c.id as attempt_id,
  count(*) over () as goal_bound_attempts_for_A,
  x.attempt_id is not null as receipt_exists, c.id = x.attempt_id as same_attempt,
  c.user_id = :'a_id'::uuid as owner_a,
  c.goal_id = g.goal_id and c.goal_revision = 1 as bound_to_goal_rev1,
  x.article_id = :'article_id'::uuid as same_article,
  x.item_id in ('b69f287f-7d20-4770-8b88-8dfe0050ad0f'::uuid, 'b72011b0-91e1-46bc-bf35-d2ef20f1aaea'::uuid) as scoped_item
from public.csat_item_attempts c
left join public.article_practice_receipt x on x.attempt_id = c.id
left join public.reading_goal_revision g on g.user_id = c.user_id
where c.user_id = :'a_id'::uuid and c.goal_id is not null;

-- 3) material still eligible (same predicates as queries/preflight.sql sections 2 and 2b; receipt read RPC re-checks rights)
select 'material' as k, a.id as article_id, a.status = 'published' as published, a.copyright_safe_in_kr is true as copyright_safe_in_kr,
  encode(sha256(convert_to(a.content, 'UTF8')), 'hex') = 'f6fce3159b15c2c0cb8c6795d5e6e51f02240eb3725d14f40601b119c195f1df' as body_hash_ok,
  public.csat_source_is_gradeable(a.id) as gradeable,
  bool_and(encode(sha256(convert_to(d.payload::text, 'UTF8')), 'hex') = r.payload_sha) as payload_hash_ok,
  bool_and(encode(sha256(convert_to(d.answer_key::text, 'UTF8')), 'hex') = r.key_sha) as key_hash_ok
from public.library_articles a
join (values
  ('b69f287f-7d20-4770-8b88-8dfe0050ad0f'::uuid, 'f00480d38a3a5042d7a70823886f193817d9d58114973b78b4cb3b89ccf9044d', '78594a08b016ccb1c269b79f6d01f8b2be856474379b0a3befa38fc85805cdb1'),
  ('b72011b0-91e1-46bc-bf35-d2ef20f1aaea'::uuid, '13c5414752828db377842a92afbd76674b5135e6df2fe18c91b56499b6aff4e2', '2b58349b5f86fbdd8466e71a6970ca4d7e63241aaeba0978bdd0cf1750e13817')
) as r(item_id, payload_sha, key_sha) on true
join public.csat_dcp_items d on d.id = r.item_id and d.ref_id = a.id
where a.id = :'article_id'::uuid
group by a.id, a.status, a.copyright_safe_in_kr, a.content;

-- 4) live definitions still equal to source-pins.json live_function_def_md5 (else STOP_SOURCE_MISMATCH)
select p.proname, md5(pg_get_functiondef(p.oid)) as def_md5
from pg_proc p
where p.pronamespace = 'public'::regnamespace
  and p.proname in ('reading_goal_append', 'reading_goal_load', 'reading_goal_status_by_request_key', 'reading_goal_append_only',
                    'grade_dcp_item', 'submit_article_practice', 'submit_article_practice_with_goal',
                    'submit_article_practice_with_goal_receipted', 'get_article_practice_receipt', 'article_practice_receipt_capture')
order by 1;
