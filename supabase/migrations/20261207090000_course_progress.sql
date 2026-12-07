-- supabase/migrations/20261207090000_course_progress.sql
-- Additive course navigation. No existing learner record or grade is rewritten.
-- Recovery: revoke authenticated EXECUTE on the five public course RPCs below;
-- keep tables and attempts intact. No DROP/DELETE is part of this migration.

create table public.course_definitions (
  id text primary key check (id ~ '^[a-zA-Z0-9_-]{1,100}$'),
  series text not null,
  volume_step smallint not null,
  title text not null check (length(trim(title)) > 0),
  units jsonb not null check (jsonb_typeof(units) = 'array' and jsonb_array_length(units) > 0),
  published boolean not null default false,
  created_at timestamptz not null default now()
);
create table public.user_course_enrollments (
  user_id uuid not null references auth.users(id),
  course_id text not null references public.course_definitions(id),
  budget_minutes smallint not null check (budget_minutes in (20,40,60)),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (user_id, course_id)
);
create unique index user_course_one_active on public.user_course_enrollments(user_id) where active;
create table public.course_activity_outcomes (
  user_id uuid not null references auth.users(id),
  attempt_id uuid not null default gen_random_uuid(),
  course_id text not null,
  unit_id text not null,
  step_id text not null,
  activity text not null check (activity in ('read','syntax','review','listen','check')),
  status text not null default 'paused' check (status in ('paused','completed','skipped')),
  elapsed_ms integer not null default 0 check (elapsed_ms between 0 and 86400000),
  resume jsonb not null,
  evidence jsonb not null default '[]'::jsonb check (jsonb_typeof(evidence)='array'),
  revision integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, attempt_id),
  unique(user_id, course_id, unit_id, step_id),
  foreign key (user_id, course_id) references public.user_course_enrollments(user_id,course_id)
);
alter table public.course_definitions enable row level security;
alter table public.user_course_enrollments enable row level security;
alter table public.course_activity_outcomes enable row level security;
revoke all on public.course_definitions, public.user_course_enrollments, public.course_activity_outcomes from public, anon, authenticated;

create function public.course_require_learner() returns uuid
language plpgsql stable security definer set search_path=public,pg_temp as $$
declare u uuid := auth.uid();
begin
  if u is null or not exists(select 1 from public.user_profiles where user_id=u and status='active') then
    raise exception 'Course learner unavailable' using errcode='42501';
  end if;
  return u;
end $$;

-- Metadata is immutable once learners have enrolled; new versions get new IDs.
create function public.course_definition_immutable() returns trigger
language plpgsql set search_path=public,pg_temp as $$
begin
  if (new.units,new.series,new.volume_step) is distinct from (old.units,old.series,old.volume_step)
    and exists(select 1 from public.user_course_enrollments where course_id=old.id) then
    raise exception 'Enrolled course metadata is immutable';
  end if;
  return new;
end $$;
create trigger course_definition_immutable before update on public.course_definitions
for each row execute function public.course_definition_immutable();

-- Listing, enrollment and execution share the same fail-closed content gate.
create function public.course_is_available(p_course text) returns boolean
language plpgsql stable security definer set search_path=public,pg_temp as $$
declare c public.course_definitions; u jsonb; s jsonb; band integer; seen_units text[] := '{}'; seen_steps text[];
begin
  select * into c from public.course_definitions where id=p_course and published;
  if not found then return false; end if;
  select r.band into band from public.textbook_volume_renders r
    where r.series=c.series and r.step=c.volume_step and r.status='published';
  if band is null then return false; end if;
  for u in select value from jsonb_array_elements(c.units) loop
    if coalesce(u->>'id','') !~ '^[a-zA-Z0-9_-]{1,100}$' or u->>'id'=any(seen_units)
      or length(trim(coalesce(u->>'goal','')))=0 or jsonb_typeof(u->'wordTags') is distinct from 'array'
      or jsonb_typeof(u->'structureTags') is distinct from 'array' or jsonb_typeof(u->'steps') is distinct from 'array' then return false; end if;
    if jsonb_array_length(u->'steps')=0 then return false; end if;
    seen_units := array_append(seen_units,u->>'id'); seen_steps := '{}';
    for s in select value from jsonb_array_elements(u->'steps') loop
      if coalesce(s->>'id','') !~ '^[a-zA-Z0-9_-]{1,100}$' or s->>'id'=any(seen_steps)
        or coalesce(s->>'activity','') not in ('read','syntax','check')
        or coalesce(s->>'minutes','') !~ '^[0-9]+$' or (s->>'minutes')::integer not between 1 and 60
        or jsonb_typeof(s->'itemIds') is distinct from 'array' then return false; end if;
      seen_steps := array_append(seen_steps,s->>'id');
      if jsonb_array_length(s->'itemIds')=0 or jsonb_array_length(s->'itemIds')<>(select count(distinct value) from jsonb_array_elements_text(s->'itemIds')) then return false; end if;
      if exists(select 1 from jsonb_array_elements_text(s->'itemIds') ids where not exists(
        select 1 from public.csat_dcp_items i join public.library_articles a on a.id=i.ref_id
        where i.id=ids.value::uuid and i.ref_id=(s->>'materialId')::uuid and i.kind='article' and i.v_level=band
          and i.type in ('order','insert','topic','blank','main_point','title','summary','purpose','implication','content_match','claim','mood','long_order','long_reference','long_match','long_title','long_vocab')
          and a.status in ('ready','published') and a.display_only=false and public.csat_source_is_eligible(a.id)
      )) then return false; end if;
    end loop;
  end loop;
  return true;
exception when invalid_text_representation or numeric_value_out_of_range or invalid_parameter_value then return false;
end $$;

create function public.course_step_metadata(p_course text,p_unit text,p_step text) returns jsonb
language plpgsql stable security definer set search_path=public,pg_temp as $$
declare s jsonb;
begin
  perform public.course_require_learner();
  if not public.course_is_available(p_course) then raise exception 'Course step unavailable'; end if;
  select step.value into s from public.course_definitions c,
    lateral jsonb_array_elements(c.units) unit,
    lateral jsonb_array_elements(unit.value->'steps') step
  where c.id=p_course and c.published and unit.value->>'id'=p_unit and step.value->>'id'=p_step
    and exists(select 1 from public.textbook_volume_renders r
      where r.series=c.series and r.step=c.volume_step and r.status='published');
  if s is null then raise exception 'Course step unavailable'; end if;
  -- Every referenced item must still belong to the bound source and be eligible.
  if jsonb_array_length(s->'itemIds')=0 or exists (
    select 1 from jsonb_array_elements_text(s->'itemIds') ids
    where not exists(select 1 from public.csat_dcp_items i join public.library_articles a on a.id=i.ref_id
      where i.id=ids.value::uuid and i.ref_id=(s->>'materialId')::uuid and i.kind='article'
        and a.status in ('ready','published') and a.display_only=false and public.csat_source_is_eligible(a.id))
  ) then raise exception 'Course material unavailable'; end if;
  return s;
end $$;

create function public.course_snapshot() returns jsonb
language plpgsql stable security definer set search_path=public,pg_temp as $$
declare u uuid := public.course_require_learner();
begin
  return jsonb_build_object(
    'courses',coalesce((select jsonb_agg(to_jsonb(c)-'published'-'created_at' order by c.id)
      from public.course_definitions c where public.course_is_available(c.id)),'[]'::jsonb),
    -- Answer-free payloads let the server reuse the canonical runtime hygiene,
    -- word-length and parser gates before listing or registering a course.
    'items',coalesce((select jsonb_agg(jsonb_build_object('id',i.id,'type',i.type,'paragraph_idx',i.paragraph_idx,'payload',i.payload))
      from public.csat_dcp_items i where i.id in (
        select ids.value::uuid from public.course_definitions c,
          lateral jsonb_array_elements(c.units) unit,
          lateral jsonb_array_elements(unit.value->'steps') step,
          lateral jsonb_array_elements_text(step.value->'itemIds') ids
        where public.course_is_available(c.id))),'[]'::jsonb),
    'enrollment',(select to_jsonb(e)-'user_id'-'created_at' from public.user_course_enrollments e where user_id=u and active),
    'outcomes',coalesce((select jsonb_agg(to_jsonb(o)-'user_id') from public.course_activity_outcomes o
      join public.user_course_enrollments e using(user_id,course_id) where o.user_id=u and e.active),'[]'::jsonb));
end $$;

create function public.course_register(p_course text,p_budget integer) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare u uuid := public.course_require_learner();
begin
  if p_budget is null or p_budget not in (20,40,60) then raise exception 'Invalid time budget'; end if;
  perform pg_advisory_xact_lock(hashtextextended(u::text,721));
  if p_course is not null then
    if not public.course_is_available(p_course) then
      raise exception 'Course unavailable';
    end if;
  end if;
  update public.user_course_enrollments set active=false where user_id=u and active;
  if p_course is not null then
    insert into public.user_course_enrollments(user_id,course_id,budget_minutes) values(u,p_course,p_budget)
    on conflict(user_id,course_id) do update set active=true,budget_minutes=excluded.budget_minutes;
  end if;
  return public.course_snapshot();
end $$;

create function public.course_open_step(p_course text,p_unit text,p_step text) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare u uuid := public.course_require_learner(); s jsonb; o public.course_activity_outcomes; rows jsonb;
begin
  s := public.course_step_metadata(p_course,p_unit,p_step);
  if not exists(select 1 from public.user_course_enrollments where user_id=u and course_id=p_course and active) then
    raise exception 'Course enrollment unavailable';
  end if;
  insert into public.course_activity_outcomes(user_id,course_id,unit_id,step_id,activity,resume)
    values(u,p_course,p_unit,p_step,s->>'activity',jsonb_build_object('index',0,'itemId',s->'itemIds'->>0))
    on conflict(user_id,course_id,unit_id,step_id) do nothing;
  -- An explicit return to a skipped step restores its saved question; it never
  -- erases the grade receipts and therefore cannot create duplicate attempts.
  update public.course_activity_outcomes set status='paused',revision=revision+1,updated_at=now()
    where user_id=u and course_id=p_course and unit_id=p_unit and step_id=p_step and status='skipped';
  select * into o from public.course_activity_outcomes where user_id=u and course_id=p_course and unit_id=p_unit and step_id=p_step;
  select jsonb_agg(jsonb_build_object('id',i.id,'type',i.type,'paragraph_idx',i.paragraph_idx,'payload',i.payload) order by ids.ordinality)
    into rows from jsonb_array_elements_text(s->'itemIds') with ordinality ids
    join public.csat_dcp_items i on i.id=ids.value::uuid;
  return jsonb_build_object('outcome',to_jsonb(o)-'user_id','items',rows);
end $$;

-- This wrapper and the existing grade execute in the SAME transaction. A retry
-- returns the original attempt, including when the original response was lost.
create function public.course_grade_item(p_attempt uuid,p_item uuid,p_answer jsonb) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare u uuid := public.course_require_learner(); o public.course_activity_outcomes; s jsonb; r jsonb; aid uuid; a record; k jsonb; it record; n integer;
begin
  select * into o from public.course_activity_outcomes where user_id=u and attempt_id=p_attempt for update;
  if not found then raise exception 'Course attempt unavailable'; end if;
  s := public.course_step_metadata(o.course_id,o.unit_id,o.step_id);
  if not exists(select 1 from public.user_course_enrollments where user_id=u and course_id=o.course_id and active) then raise exception 'Course enrollment unavailable'; end if;
  select (value->>'recordId')::uuid into aid from jsonb_array_elements(o.evidence) where value->>'itemId'=p_item::text;
  if aid is not null then
    select * into a from public.csat_item_attempts where id=aid and user_id=u and dcp_item_id=p_item;
    if not found then raise exception 'Course receipt unavailable'; end if;
    select answer_key into k from public.csat_dcp_items where id=p_item;
    return jsonb_build_object('correct',a.is_correct,'attempt_id',aid,'answer_key',case when a.is_correct then null else k end);
  end if;
  if o.status<>'paused' or o.resume->>'itemId' is distinct from p_item::text then raise exception 'Course item changed'; end if;
  if p_answer is null or jsonb_typeof(p_answer)<>'object' or octet_length(p_answer::text)>16384 then raise exception 'Invalid course answer'; end if;
  select type,payload into it from public.csat_dcp_items where id=p_item;
  if it.type='order' then
    n := jsonb_array_length(it.payload->'presented');
    if jsonb_typeof(p_answer->'order') is distinct from 'array' then raise exception 'Invalid course order'; end if;
    if n is null or n=0 or jsonb_array_length(p_answer->'order')<>n
      or exists(select 1 from jsonb_array_elements_text(p_answer->'order') v where v.value !~ '^[0-9]+$') then raise exception 'Invalid course order'; end if;
    if (select count(distinct value::integer) from jsonb_array_elements_text(p_answer->'order'))<>n
      or exists(select 1 from jsonb_array_elements_text(p_answer->'order') v where v.value::integer>=n) then raise exception 'Invalid course order'; end if;
  elsif it.type='insert' then
    if coalesce(p_answer->>'position','') !~ '^[0-9]+$' then raise exception 'Invalid course position'; end if;
    if (p_answer->>'position')::integer>jsonb_array_length(it.payload->'remaining') then raise exception 'Invalid course position'; end if;
  elsif coalesce(p_answer->>'choice','') !~ '^[1-5]$' then raise exception 'Invalid course choice';
  end if;
  r := public.grade_dcp_item(p_item,p_answer);
  if r->>'attempt_id' is null then raise exception 'Course grade missing receipt'; end if;
  update public.course_activity_outcomes set evidence=evidence || jsonb_build_array(jsonb_build_object('itemId',p_item,'recordId',r->>'attempt_id')),
    updated_at=now() where user_id=u and attempt_id=p_attempt;
  return r;
end $$;

create function public.course_save_outcome(p_attempt uuid,p_revision integer,p_status text,p_index integer,p_elapsed integer) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare u uuid := public.course_require_learner(); o public.course_activity_outcomes; s jsonb; n integer; current_index integer;
begin
  select * into o from public.course_activity_outcomes where user_id=u and attempt_id=p_attempt for update;
  if not found then raise exception 'Course attempt unavailable'; end if;
  s := public.course_step_metadata(o.course_id,o.unit_id,o.step_id);
  if not exists(select 1 from public.user_course_enrollments where user_id=u and course_id=o.course_id and active) then raise exception 'Course enrollment unavailable'; end if;
  n := jsonb_array_length(s->'itemIds'); current_index := (o.resume->>'index')::integer;
  if p_status is null or p_status not in ('paused','completed','skipped') or p_index is null or p_index<0 or p_index>n or
    p_elapsed is null or p_elapsed<0 or p_elapsed>86400000 then raise exception 'Invalid course outcome'; end if;
  -- Exact retries are read-only; stale writes cannot rewind a later checkpoint.
  if o.status=p_status and current_index=p_index and o.elapsed_ms=p_elapsed then return to_jsonb(o)-'user_id'; end if;
  if o.status<>'paused' or p_revision is distinct from o.revision then raise exception 'Course checkpoint changed' using errcode='40001'; end if;
  if p_elapsed<o.elapsed_ms or p_index<current_index or p_index>current_index+1 then raise exception 'Invalid course checkpoint'; end if;
  if p_index>current_index and not exists(select 1 from jsonb_array_elements(o.evidence) e where e->>'itemId'=o.resume->>'itemId') then
    raise exception 'Grade receipt required';
  end if;
  if p_status='completed' and (p_index<>n or jsonb_array_length(o.evidence)<>n) then raise exception 'Course step unfinished'; end if;
  if p_status='paused' and p_index=n then raise exception 'Use completed status for final item'; end if;
  update public.course_activity_outcomes set status=p_status,elapsed_ms=p_elapsed,
    resume=jsonb_build_object('index',p_index,'itemId',s->'itemIds'->>p_index),revision=revision+1,updated_at=now()
    where user_id=u and attempt_id=p_attempt returning * into o;
  return to_jsonb(o)-'user_id';
end $$;

revoke all on function public.course_require_learner(),public.course_definition_immutable(),public.course_is_available(text),public.course_step_metadata(text,text,text),
  public.course_snapshot(),public.course_register(text,integer),public.course_open_step(text,text,text),
  public.course_grade_item(uuid,uuid,jsonb),public.course_save_outcome(uuid,integer,text,integer,integer) from public,anon,authenticated;
grant execute on function public.course_snapshot(),public.course_register(text,integer),public.course_open_step(text,text,text),
  public.course_grade_item(uuid,uuid,jsonb),public.course_save_outcome(uuid,integer,text,integer,integer) to authenticated;
