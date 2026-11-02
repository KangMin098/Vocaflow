-- scripts/db/r0-practice-goal-binding/proposal.sql
--
-- PROPOSAL ONLY: G1 R0-GOAL-ATTEMPT-PREP-20261102 (T-0424). Not applied to any shared DB. Do not apply before Root review and
--   explicit user approval of this exact file SHA-256. No migration file, app or generated type is created by this proposal.
--
-- PROPOSED names (none exist in dev as of the 2026-11-02 read-only check, see README): columns
--   csat_item_attempts.goal_id / goal_revision, constraints csat_item_attempts_goal_pair / csat_item_attempts_goal_revision_fkey,
--   trigger function csat_item_attempts_goal_guard(), trigger csat_item_attempts_goal_guard,
--   RPC submit_article_practice_with_goal(uuid, uuid, uuid, int, uuid, int).
-- Existing dependencies, reused and NOT modified: submit_article_practice(uuid,uuid,uuid,int) (4-arg, unbound),
--   grade_dcp_item(uuid,jsonb), reading_goal_revision (+ its unique (goal_id, revision)), the reading_goal advisory-lock key
--   hashtext('reading_goal:' || auth.uid()::text), auth.uid(), roles anon/authenticated/service_role.
--
-- What: a learner may explicitly choose one of their own stored C-RD1 goal revisions BEFORE submitting a practice answer.
--   The new wrapper (1) takes the same per-user goal lock as reading_goal_append, (2) requires that the chosen goal is the
--   caller's own, C-RD1 v1, active, and that the chosen revision is exactly its latest revision, (3) only then delegates to
--   the unchanged 4-arg submit_article_practice (which grades and inserts one attempt), and (4) attaches the goal reference to
--   that one new attempt row. Any failure raises, so the whole call (attempt insert + attach) rolls back together.
--   Paused / superseded / foreign / absent goal => rejected before any attempt insert; never silently unbound, never
--   switched to another goal or revision. No selection => clients keep calling the old 4-arg RPC (unchanged behaviour).
--   A bound attempt records "submitted while this goal revision was selected". It is NOT evidence of goal attainment.
--   Append-per-call like the existing RPC: each call inserts one attempt. No exactly-once guarantee, no idempotency key.
--
-- Constraints / FK / delete interactions:
--   · goal_id, goal_revision: nullable, no default => ADD COLUMN is catalog-only (no table rewrite). Existing rows stay NULL
--     and are never back-filled (no UPDATE of existing data in this file).
--   · csat_item_attempts_goal_pair: both NULL or both NOT NULL (FK MATCH SIMPLE would otherwise accept a half-filled pair).
--   · csat_item_attempts_goal_revision_fkey: (goal_id, goal_revision) -> reading_goal_revision (goal_id, revision),
--     ON DELETE NO ACTION / ON UPDATE NO ACTION. No CASCADE, no SET NULL. Revision rows are append-only; their only delete
--     path is the auth.users cascade, which also cascades the same user's attempts in the same statement, so the
--     end-of-statement NO ACTION check passes (tested). Validation of existing rows is trivial (all NULL).
--   · Owner equality (attempt.user_id = revision.user_id) cannot be expressed by this FK without changing
--     reading_goal_revision; the guard trigger enforces it instead.
--   · Guard trigger: API roles (anon, authenticated, service_role) can never set or change goal_id/goal_revision, by INSERT
--     or UPDATE. This is needed because the existing cia_owner policy is FOR ALL and authenticated holds table UPDATE, so
--     without it an owner could retroactively attach old rows. Non-API code (security definer owner) may set the pair only
--     once, from NULL, and only to a revision owned by the same user. Changing or clearing a set pair is always refused.
--   · Existing owner DELETE of own attempt rows (cia_owner) is unchanged; deleting a bound attempt removes its binding.

begin;

-- ── 1. nullable additive goal reference on the existing attempt row ──
alter table public.csat_item_attempts
  add column goal_id uuid,
  add column goal_revision integer;

alter table public.csat_item_attempts
  add constraint csat_item_attempts_goal_pair
    check ((goal_id is null and goal_revision is null) or (goal_id is not null and goal_revision is not null)),
  add constraint csat_item_attempts_goal_revision_fkey
    foreign key (goal_id, goal_revision) references public.reading_goal_revision (goal_id, revision)
    on update no action on delete no action;

comment on column public.csat_item_attempts.goal_id is
  'Optional: the learner-selected reading goal at submission (set only by submit_article_practice_with_goal). Not evidence of goal attainment.';
comment on column public.csat_item_attempts.goal_revision is
  'Optional: the exact latest goal revision the learner selected at submission. Never back-filled.';

-- ── 2. guard: no retroactive / API-role binding ──
create function public.csat_item_attempts_goal_guard() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  if tg_op = 'INSERT' then
    if new.goal_id is not null or new.goal_revision is not null then
      raise exception 'goal binding is set only by submit_article_practice_with_goal' using errcode = '42501';
    end if;
    return new;
  end if;
  -- a bound row can never move to another owner (checked before the unchanged-pair return; BYPASSRLS included)
  if (old.goal_id is not null or old.goal_revision is not null) and new.user_id is distinct from old.user_id then
    raise exception 'goal binding is immutable and owner-bound' using errcode = '42501';
  end if;
  if new.goal_id is not distinct from old.goal_id and new.goal_revision is not distinct from old.goal_revision then
    return new;
  end if;
  if current_user in ('anon', 'authenticated', 'service_role')
     or old.goal_id is not null or old.goal_revision is not null
     or new.goal_id is null or new.goal_revision is null
     or new.user_id is distinct from old.user_id
     or not exists (select 1 from public.reading_goal_revision r
                    where r.goal_id = new.goal_id and r.revision = new.goal_revision and r.user_id = new.user_id) then
    raise exception 'goal binding is immutable and owner-bound' using errcode = '42501';
  end if;
  return new;
end $$;

create trigger csat_item_attempts_goal_guard before insert or update on public.csat_item_attempts
  for each row execute function public.csat_item_attempts_goal_guard();

-- ── 3. opt-in wrapper (PROPOSAL) ──
-- Success: the unchanged grade result of submit_article_practice plus {"goal": {"goalId", "revision"}}.
-- Errors (raised, whole call rolled back, no attempt row): 'Forbidden' (signed out), 'Bad request' (missing goal selection),
--   'Goal not available' (absent, foreign, other template), 'Goal not active' (latest is paused),
--   'Goal revision stale' (chosen revision is not the latest), 'Grade receipt invalid' (attach precondition failed),
--   plus every existing submit_article_practice / grade_dcp_item error unchanged.
create function public.submit_article_practice_with_goal(
  p_article_id uuid,
  p_text_id uuid,
  p_item_id uuid,
  p_choice int,
  p_goal_id uuid,
  p_goal_revision int
) returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_latest public.reading_goal_revision;
  v_res jsonb;
  v_attempt uuid;
  v_n int;
begin
  if v_uid is null then raise exception 'Forbidden'; end if;
  if p_goal_id is null or p_goal_revision is null or p_goal_revision < 1 then raise exception 'Bad request'; end if;

  -- same per-user lock as reading_goal_append: a pause/resume cannot interleave between this check and the attach
  perform pg_advisory_xact_lock(hashtext('reading_goal:' || v_uid::text));

  select * into v_latest from public.reading_goal_revision
   where user_id = v_uid and goal_id = p_goal_id order by revision desc limit 1;
  if not found or v_latest.template_id <> 'C-RD1' or v_latest.template_version <> 1 then
    raise exception 'Goal not available';
  end if;
  if v_latest.revision <> p_goal_revision then raise exception 'Goal revision stale'; end if;
  if v_latest.lifecycle <> 'active' then raise exception 'Goal not active'; end if;

  -- unchanged 4-arg path: auth/profile, locks, current-copy hash, reviewed candidate, grade_dcp_item (one attempt insert)
  v_res := public.submit_article_practice(p_article_id, p_text_id, p_item_id, p_choice);

  begin
    v_attempt := (v_res ->> 'attempt_id')::uuid;
  exception when others then
    raise exception 'Grade receipt invalid';
  end;
  if v_attempt is null then raise exception 'Grade receipt invalid'; end if;

  -- attach only the attempt this transaction just inserted, for this user and item, still unbound
  update public.csat_item_attempts c
     set goal_id = p_goal_id, goal_revision = p_goal_revision
   where c.id = v_attempt and c.user_id = v_uid and c.dcp_item_id = p_item_id
     and c.goal_id is null and c.goal_revision is null
     and c.xmin::text = (pg_current_xact_id()::xid)::text;
  get diagnostics v_n = row_count;
  if v_n <> 1 then raise exception 'Grade receipt invalid'; end if;

  return v_res || jsonb_build_object('goal', jsonb_build_object('goalId', p_goal_id, 'revision', p_goal_revision));
end $$;

revoke all on function public.csat_item_attempts_goal_guard() from public, anon, authenticated, service_role;
revoke all on function public.submit_article_practice_with_goal(uuid, uuid, uuid, int, uuid, int) from public, anon, authenticated, service_role;
grant execute on function public.submit_article_practice_with_goal(uuid, uuid, uuid, int, uuid, int) to authenticated;

commit;
