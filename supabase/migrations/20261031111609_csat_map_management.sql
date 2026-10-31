-- supabase/migrations/_pending_csat_map_management.sql
-- Proposal only. No existing learner rows, definitions, policies, or functions are changed.
-- Apply only after explicit approval of this SQL and its SHA-256.
begin;
set local lock_timeout = '3s';
set local statement_timeout = '60s';

create table public.csat_map_releases (
  id uuid primary key default gen_random_uuid(),
  document jsonb not null check (jsonb_typeof(document) = 'object'),
  title text not null check (length(title) between 1 and 160),
  note text not null check (length(note) between 1 and 4000),
  created_by uuid not null,
  created_at timestamptz not null default now()
);
create table public.csat_map_drafts (
  id uuid primary key default gen_random_uuid(),
  base_release uuid references public.csat_map_releases(id),
  title text not null check (length(title) between 1 and 160),
  note text not null default '' check (length(note) <= 4000),
  document jsonb not null check (jsonb_typeof(document) = 'object' and octet_length(document::text) <= 1000000),
  revision integer not null default 1 check (revision > 0),
  state text not null default 'draft' check (state in ('draft','reviewed','applied')),
  created_by uuid not null,
  updated_by uuid not null,
  reviewed_by uuid,
  reviewed_at timestamptz,
  release_id uuid references public.csat_map_releases(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.csat_map_control (
  singleton boolean primary key default true check (singleton),
  active_release uuid references public.csat_map_releases(id),
  revision integer not null default 1
);
insert into public.csat_map_control(singleton) values (true);
create table public.csat_map_events (
  id bigint generated always as identity primary key,
  action text not null check (action in ('create','save','review','apply','restore')),
  actor_id uuid not null,
  draft_id uuid references public.csat_map_drafts(id),
  release_id uuid references public.csat_map_releases(id),
  note text not null default '',
  created_at timestamptz not null default now()
);
alter table public.csat_map_releases enable row level security;
alter table public.csat_map_drafts enable row level security;
alter table public.csat_map_control enable row level security;
alter table public.csat_map_events enable row level security;
revoke all on public.csat_map_releases, public.csat_map_drafts, public.csat_map_control, public.csat_map_events from public, anon, authenticated, service_role;
grant select on public.csat_map_releases, public.csat_map_drafts, public.csat_map_control, public.csat_map_events to service_role;

create function public.csat_map_command(p_actor uuid, p_action text, p_input jsonb)
returns jsonb language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare
  d public.csat_map_drafts;
  c public.csat_map_control;
  new_release uuid;
  target_release uuid;
  result jsonb;
begin
  if not exists (select 1 from public.user_profiles where user_id = p_actor and role = 'admin' and status = 'active') then
    raise exception 'map:forbidden' using errcode = '42501';
  end if;
  if p_action not in ('create','save','review','apply','restore') then raise exception 'map:invalid_action' using errcode = '22023'; end if;
  select * into strict c from public.csat_map_control where singleton for update;
  if p_action = 'create' then
    if (p_input->>'control_revision')::integer is distinct from c.revision then raise exception 'map:conflict' using errcode = '40001'; end if;
    if c.active_release is not null and not exists (select 1 from public.csat_map_releases where id = c.active_release and document = p_input->'document') then
      raise exception 'map:base_mismatch' using errcode = '40001';
    end if;
    insert into public.csat_map_drafts(base_release,title,document,created_by,updated_by)
      values(c.active_release,p_input->>'title',p_input->'document',p_actor,p_actor) returning * into d;
    result := to_jsonb(d);
  elsif p_action = 'restore' then
    if (p_input->>'control_revision')::integer is distinct from c.revision or coalesce(length(trim(p_input->>'note')),0) = 0 then raise exception 'map:conflict_or_note' using errcode = '40001'; end if;
    target_release := (p_input->>'release_id')::uuid;
    if target_release is not null and not exists(select 1 from public.csat_map_releases where id = target_release) then raise exception 'map:release_missing' using errcode = '22023'; end if;
    update public.csat_map_control set active_release = target_release, revision = revision + 1 where singleton returning * into c;
    result := to_jsonb(c);
  else
    select * into d from public.csat_map_drafts where id = (p_input->>'id')::uuid for update;
    if not found then raise exception 'map:draft_missing' using errcode = '22023'; end if;
    if d.revision is distinct from (p_input->>'revision')::integer or d.state = 'applied' then raise exception 'map:conflict' using errcode = '40001'; end if;
    if p_action = 'save' then
      update public.csat_map_drafts set document = p_input->'document', title = p_input->>'title', note = p_input->>'note',
        revision = revision + 1, state = 'draft', updated_by = p_actor, updated_at = now(), reviewed_by = null, reviewed_at = null
        where id = d.id returning * into d;
    elsif p_action = 'review' then
      if coalesce(length(trim(d.note)),0) = 0 then raise exception 'map:note_required' using errcode = '22023'; end if;
      update public.csat_map_drafts set state = 'reviewed', revision = revision + 1, reviewed_by = p_actor, reviewed_at = now(), updated_at = now(), updated_by = p_actor
        where id = d.id returning * into d;
    elsif p_action = 'apply' then
      if d.state <> 'reviewed' or c.active_release is distinct from d.base_release then raise exception 'map:review_or_base_changed' using errcode = '40001'; end if;
      insert into public.csat_map_releases(document,title,note,created_by) values(d.document,d.title,d.note,p_actor) returning id into new_release;
      update public.csat_map_control set active_release = new_release, revision = revision + 1 where singleton;
      update public.csat_map_drafts set state = 'applied', release_id = new_release, revision = revision + 1, updated_by = p_actor, updated_at = now()
        where id = d.id returning * into d;
    end if;
    result := to_jsonb(d);
  end if;
  insert into public.csat_map_events(action,actor_id,draft_id,release_id,note)
    values(p_action,p_actor,d.id,coalesce(new_release,target_release),coalesce(p_input->>'note',d.note,''));
  return result;
end;
$$;
revoke all on function public.csat_map_command(uuid,text,jsonb) from public, anon, authenticated;
grant execute on function public.csat_map_command(uuid,text,jsonb) to service_role;
notify pgrst, 'reload schema';
commit;
