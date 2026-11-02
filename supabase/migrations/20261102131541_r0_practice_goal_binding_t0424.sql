-- T-0424 scripts/db/r0-practice-goal-binding/proposal.sql sha256 7774980b8164f62b17ebf4523101d2960eebcbc2e34fbeb151c44ce54a3e4842 (lines 42-150; file begin/commit wrapper omitted because apply_migration is transactional). User-approved 2026-11-02.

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
