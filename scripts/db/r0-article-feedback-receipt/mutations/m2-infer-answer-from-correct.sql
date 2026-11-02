-- scripts/db/r0-article-feedback-receipt/proposal.sql — PROPOSAL (NOT APPLIED). T-0502 · CORE-LEARNING-FIRST-20261102 v1 Core 2.
-- Frozen interface: INTERFACE.md (1b578caf). No migration file, no shared apply, no grant is authorized by this file existing.
--
-- What it adds
--   · table  public.article_practice_receipt          private, immutable, 1:1 with an EXISTING csat_item_attempts row
--   · trigger article_practice_receipt_immutable       rejects UPDATE (by anyone, incl. definer code / service_role)
--   · fn     public.article_practice_receipt_capture   INTERNAL helper (no EXECUTE for any API role)
--   · fn     public.submit_article_practice_receipted            capture, unbound (composes existing submit_article_practice)
--   · fn     public.submit_article_practice_with_goal_receipted  capture, selected goal (composes T-0424 proposal
--                                                                 submit_article_practice_with_goal — must be applied first)
--   · fn     public.get_article_practice_receipt       read (STABLE, writes nothing)
--
-- Declared effects
--   · FK attempt_id → csat_item_attempts(id) ON DELETE CASCADE: deleting the attempt (owner DELETE under cia_owner, or account
--     deletion auth.users → csat_item_attempts cascade) deletes its receipt in the same statement. user_id → auth.users ON DELETE
--     CASCADE (same account-deletion path). No FK to csat_dcp_items / library_articles / texts: history must survive later content
--     edits or removal; the read RPC re-checks the CURRENT article rights and withholds when unknown/denied.
--   · No existing table, column, policy, trigger or function is altered. submit_article_practice, grade_dcp_item,
--     article_practice_items and (T-0424) submit_article_practice_with_goal are only CALLED. csat_item_attempts gets no column.
--   · Privileges: the table has RLS ENABLED with NO policy and ALL privileges revoked from public/anon/authenticated/service_role
--     (Supabase default privileges would otherwise grant them) → no PostgREST raw-table SELECT/INSERT/UPDATE/DELETE bypass.
--     EXECUTE on the two capture RPCs and the read RPC → authenticated only. Helper and trigger function → nobody.
--   · Data: creates an empty table; no existing row is read for backfill or rewritten. Old attempts read as legacy_summary.
--   · Rollback without data deletion: withdraw.sql (REVOKE only). Dropping the table is a separate destructive change.
--
-- Choice conversion (the ONE place): clients keep sending 1..5; capture stores p_choice - 1 and (answer - 1) if 'answer' returned.
begin;

create table public.article_practice_receipt (
  attempt_id               uuid primary key references public.csat_item_attempts(id) on delete cascade,
  user_id                  uuid not null references auth.users(id) on delete cascade,
  article_id               uuid not null,
  text_id                  uuid not null,
  item_id                  uuid not null,
  item_type                text not null check (item_type in ('title', 'topic', 'blank', 'content_match')),
  captured_at              timestamptz not null default now(),          -- server transaction time of the graded submit
  presentation             jsonb not null check (jsonb_typeof(presentation) = 'object'),   -- as shown and graded
  submitted_choice_index   smallint not null check (submitted_choice_index between 0 and 4),
  correct                  boolean not null,
  returned_answer_index    smallint check (returned_answer_index is null or returned_answer_index between 0 and 4),
  returned_explanation     jsonb not null check (jsonb_typeof(returned_explanation) = 'object'),
  returned_feedback        jsonb not null,                              -- the exact answer_key value returned by the grade
  presentation_sha256      text not null check (presentation_sha256 ~ '^[0-9a-f]{64}$'),   -- private, never projected
  answer_key_sha256        text not null check (answer_key_sha256 ~ '^[0-9a-f]{64}$'),     -- private, never projected
  feedback_revision_id     uuid not null default gen_random_uuid()      -- opaque per receipt; not derived from the answer domain
);
comment on table public.article_practice_receipt is
  'T-0502 private immutable feedback receipt, 1:1 with csat_item_attempts. Read only via get_article_practice_receipt.';

alter table public.article_practice_receipt enable row level security;
revoke all on table public.article_practice_receipt from public, anon, authenticated, service_role;

create function public.article_practice_receipt_immutable() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  raise exception 'Receipt is immutable';
end $$;
create trigger article_practice_receipt_immutable
  before update on public.article_practice_receipt
  for each row execute function public.article_practice_receipt_immutable();

-- INTERNAL: verify the graded attempt was inserted by THIS transaction for this user/item, then write exactly one receipt.
create function public.article_practice_receipt_capture(
  p_res jsonb, p_article_id uuid, p_text_id uuid, p_item_id uuid, p_choice int,
  p_item_type text, p_presentation jsonb, p_answer_key_sha256 text
) returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_attempt uuid;
  v_correct boolean;
  v_key jsonb;
  v_answer_idx smallint;
  v_expl jsonb := '{}'::jsonb;
  v_n int;
  f text;
begin
  begin
    v_attempt := (p_res ->> 'attempt_id')::uuid;
    v_correct := (p_res ->> 'correct')::boolean;
  exception when others then
    raise exception 'Receipt capture failed';
  end;
  if v_attempt is null or v_correct is null or not (p_res ? 'answer_key') then raise exception 'Receipt capture failed'; end if;
  v_key := p_res -> 'answer_key';

  -- the attempt must be this caller's, for this item, with the same correctness, and inserted by the current transaction
  select count(*) into v_n from public.csat_item_attempts c
   where c.id = v_attempt and c.user_id = v_uid and c.dcp_item_id = p_item_id and c.is_correct = v_correct
     -- grade_dcp_item stores csat_item_attempts.text_id = csat_dcp_items.ref_id, i.e. the ARTICLE id (not texts.id)
     and c.text_id is not distinct from p_article_id
     and c.xmin::text = (pg_current_xact_id()::xid)::text;
  if v_n <> 1 then raise exception 'Receipt capture failed'; end if;

  -- exactly what was returned: answer index only if 'answer' was returned; explanation fields independently
  if jsonb_typeof(v_key) = 'object' then
    if v_key ? 'answer' then
      if (v_key ->> 'answer') !~ '^[1-5]$' then raise exception 'Receipt capture failed'; end if;
      v_answer_idx := (v_key ->> 'answer')::int - 1;
    elsif v_correct then v_answer_idx := p_choice - 1;  -- MUTATION: infer unreturned key from correctness
    end if;
    foreach f in array array['explanation_ko', 'explanation_writer', 'rationale_ko'] loop
      if jsonb_typeof(v_key -> f) = 'string' then v_expl := v_expl || jsonb_build_object(f, v_key -> f); end if;
    end loop;
  end if;

  insert into public.article_practice_receipt (
    attempt_id, user_id, article_id, text_id, item_id, item_type, presentation, submitted_choice_index, correct,
    returned_answer_index, returned_explanation, returned_feedback, presentation_sha256, answer_key_sha256)
  values (
    v_attempt, v_uid, p_article_id, p_text_id, p_item_id, p_item_type, p_presentation, p_choice - 1, v_correct,
    v_answer_idx, v_expl, coalesce(v_key, 'null'::jsonb),
    encode(sha256(convert_to(p_presentation::text, 'UTF8')), 'hex'), p_answer_key_sha256);

  return p_res || jsonb_build_object('receipt', jsonb_build_object('attemptId', v_attempt));
end $$;

-- INTERNAL: pre-grade presentation recheck under the same row locks the submit path takes (FOR SHARE, held to commit).
create function public.article_practice_receipt_presentation(
  p_article_id uuid, p_item_id uuid, p_choice int, p_presented jsonb,
  out o_type text, out o_presentation jsonb, out o_key_sha256 text
)
language plpgsql volatile security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'Forbidden'; end if;
  if exists (select 1 from public.user_profiles up where up.user_id = auth.uid() and up.status in ('suspended', 'deleted')) then
    raise exception 'Forbidden';   -- same error and order as submit_article_practice
  end if;
  if p_article_id is null or p_item_id is null or p_presented is null or jsonb_typeof(p_presented) <> 'object' then
    raise exception 'Bad request';
  end if;
  if p_choice is null or p_choice < 1 or p_choice > 5 then raise exception 'Bad choice'; end if;
  perform 1 from public.csat_dcp_items d where d.id = p_item_id for share;
  if not found then raise exception 'Item not available'; end if;
  perform 1 from public.library_articles a where a.id = p_article_id for share;
  if not found then raise exception 'Article not available'; end if;
  select g.type, g.payload into o_type, o_presentation from public.article_practice_items(p_article_id) g where g.id = p_item_id;
  if not found then raise exception 'Item not available'; end if;
  if o_presentation is distinct from p_presented then raise exception 'Presentation changed'; end if;
  select encode(sha256(convert_to(coalesce(d.answer_key::text, ''), 'UTF8')), 'hex') into o_key_sha256
    from public.csat_dcp_items d where d.id = p_item_id;
end $$;

create function public.submit_article_practice_receipted(
  p_article_id uuid, p_text_id uuid, p_item_id uuid, p_choice int, p_presented jsonb
) returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  p record;
  v_res jsonb;
begin
  select * into p from public.article_practice_receipt_presentation(p_article_id, p_item_id, p_choice, p_presented);
  v_res := public.submit_article_practice(p_article_id, p_text_id, p_item_id, p_choice);
  return public.article_practice_receipt_capture(v_res, p_article_id, p_text_id, p_item_id, p_choice,
                                                 p.o_type, p.o_presentation, p.o_key_sha256);
end $$;

create function public.submit_article_practice_with_goal_receipted(
  p_article_id uuid, p_text_id uuid, p_item_id uuid, p_choice int, p_presented jsonb, p_goal_id uuid, p_goal_revision int
) returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  p record;
  v_res jsonb;
begin
  select * into p from public.article_practice_receipt_presentation(p_article_id, p_item_id, p_choice, p_presented);
  v_res := public.submit_article_practice_with_goal(p_article_id, p_text_id, p_item_id, p_choice, p_goal_id, p_goal_revision);
  return public.article_practice_receipt_capture(v_res, p_article_id, p_text_id, p_item_id, p_choice,
                                                 p.o_type, p.o_presentation, p.o_key_sha256);
end $$;

create function public.get_article_practice_receipt(p_attempt_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  a public.csat_item_attempts;
  r public.article_practice_receipt;
  v_status text;
  v_rights boolean;
  v_cur_key text;
  v_cur_pres jsonb;
  v_returned jsonb;
begin
  if v_uid is null then return jsonb_build_object('state', 'signed_out'); end if;
  if p_attempt_id is null then return jsonb_build_object('state', 'invalid'); end if;

  select * into a from public.csat_item_attempts c where c.id = p_attempt_id and c.user_id = v_uid;
  if not found then return jsonb_build_object('state', 'not_found'); end if;   -- foreign == nonexistent

  -- account access first: a suspended/deleted account gets withheld for every own attempt, receipt or not
  select up.status into v_status from public.user_profiles up where up.user_id = v_uid;
  if v_status in ('suspended', 'deleted') then return jsonb_build_object('state', 'withheld', 'attemptId', a.id); end if;

  select * into r from public.article_practice_receipt x where x.attempt_id = a.id;
  if not found then
    return jsonb_build_object('state', 'legacy_summary', 'attemptId', a.id, 'correct', a.is_correct, 'respondedAt', a.responded_at);
  end if;

  -- integrity of the stored receipt against its attempt
  if r.user_id <> a.user_id or r.correct <> a.is_correct or (a.dcp_item_id is not null and a.dcp_item_id <> r.item_id) then
    return jsonb_build_object('state', 'invalid');
  end if;

  -- current article rights BEFORE projecting any content; unknown = withheld
  select (la.status = 'published' and la.copyright_safe_in_kr is true) into v_rights
    from public.library_articles la where la.id = r.article_id;
  if v_rights is not true then
    return jsonb_build_object('state', 'withheld', 'attemptId', a.id);
  end if;

  select encode(sha256(convert_to(coalesce(d.answer_key::text, ''), 'UTF8')), 'hex'),
         jsonb_strip_nulls(jsonb_build_object('passage', d.payload -> 'passage', 'stem_ko', d.payload -> 'stem_ko',
                                              'choices', d.payload -> 'choices', 'choice_language', d.payload -> 'choice_language'))
    into v_cur_key, v_cur_pres
    from public.csat_dcp_items d where d.id = r.item_id;

  v_returned := r.returned_explanation
    || case when r.returned_answer_index is null then '{}'::jsonb else jsonb_build_object('answerIndex', r.returned_answer_index) end;

  return jsonb_build_object(
    'schema', 'vocaflow.article-practice-receipt/1',
    'state', 'ready',
    'attemptId', a.id,
    'capturedAt', r.captured_at,
    'itemType', r.item_type,
    'articleId', r.article_id,
    'presentation', r.presentation,
    'submittedChoiceIndex', r.submitted_choice_index,
    'correct', r.correct,
    'returned', v_returned,
    'feedbackRevisionId', r.feedback_revision_id,
    'currentFeedbackChanged', (v_cur_key is distinct from r.answer_key_sha256) or (v_cur_pres is distinct from r.presentation)
  );
end $$;

revoke all on function public.article_practice_receipt_immutable() from public, anon, authenticated, service_role;
revoke all on function public.article_practice_receipt_capture(jsonb, uuid, uuid, uuid, int, text, jsonb, text) from public, anon, authenticated, service_role;
revoke all on function public.article_practice_receipt_presentation(uuid, uuid, int, jsonb) from public, anon, authenticated, service_role;
revoke all on function public.submit_article_practice_receipted(uuid, uuid, uuid, int, jsonb) from public, anon, authenticated, service_role;
revoke all on function public.submit_article_practice_with_goal_receipted(uuid, uuid, uuid, int, jsonb, uuid, int) from public, anon, authenticated, service_role;
revoke all on function public.get_article_practice_receipt(uuid) from public, anon, authenticated, service_role;
grant execute on function public.submit_article_practice_receipted(uuid, uuid, uuid, int, jsonb) to authenticated;
grant execute on function public.submit_article_practice_with_goal_receipted(uuid, uuid, uuid, int, jsonb, uuid, int) to authenticated;
grant execute on function public.get_article_practice_receipt(uuid) to authenticated;

commit;
