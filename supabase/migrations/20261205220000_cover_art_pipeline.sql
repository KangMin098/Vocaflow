-- supabase/migrations/20261205220000_cover_art_pipeline.sql
-- 표지 그림 판 공정(COVER-IMAGE-WORKORDER 4절): 주문 대장 · 후보 · 적용 · 일꾼 박동 · 공개 버킷.
-- 새 표만 만든다. 기존 표·열·데이터는 건드리지 않는다.

create table if not exists public.cover_art_orders (
  id uuid primary key default gen_random_uuid(),
  target_kind text not null check (target_kind in ('textbook_volume','library_book','lcp_story','comic','word_set','other')),
  target_key text not null,
  brief text not null,
  brief_hash text not null,
  grammar_version text not null,
  status text not null default 'queued'
    check (status in ('queued','drawing','checking','awaiting_pick','applied','rejected','held')),
  hold_reason text,
  attempts int not null default 0,
  consecutive_failures int not null default 0,
  last_error text,
  claimed_by text,
  claimed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (target_kind, target_key, brief_hash)
);
create index if not exists cover_art_orders_status_idx on public.cover_art_orders (status, created_at);

create table if not exists public.cover_art_candidates (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.cover_art_orders(id) on delete cascade,
  storage_path text not null,
  thumb_path text,
  width int,
  height int,
  bytes int,
  file_sha256 text not null,
  checks jsonb not null default '{}'::jsonb,
  passed boolean,
  run_log jsonb not null default '{}'::jsonb,
  picked_by uuid,
  picked_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists cover_art_candidates_order_idx on public.cover_art_candidates (order_id);

create table if not exists public.cover_art_applied (
  id uuid primary key default gen_random_uuid(),
  target_kind text not null,
  target_key text not null,
  candidate_id uuid not null references public.cover_art_candidates(id),
  provisional boolean not null default true,
  applied_by uuid,
  applied_at timestamptz not null default now(),
  superseded_at timestamptz
);
create unique index if not exists cover_art_applied_current_uq
  on public.cover_art_applied (target_kind, target_key) where superseded_at is null;

create table if not exists public.cover_art_workers (
  worker_id text primary key,
  heartbeat_at timestamptz not null default now(),
  state text not null default 'idle',
  drawn_today int not null default 0,
  note text
);

alter table public.cover_art_orders enable row level security;
alter table public.cover_art_candidates enable row level security;
alter table public.cover_art_applied enable row level security;
alter table public.cover_art_workers enable row level security;

create policy cover_art_orders_read on public.cover_art_orders for select using (true);
create policy cover_art_candidates_read on public.cover_art_candidates for select using (true);
create policy cover_art_applied_read on public.cover_art_applied for select using (true);
create policy cover_art_workers_read on public.cover_art_workers for select using (true);

create policy cover_art_orders_admin on public.cover_art_orders for all
  using (public.is_admin_or_curator())
  with check (public.is_admin_or_curator());
create policy cover_art_candidates_admin on public.cover_art_candidates for all
  using (public.is_admin_or_curator())
  with check (public.is_admin_or_curator());
create policy cover_art_applied_admin on public.cover_art_applied for all
  using (public.is_admin_or_curator())
  with check (public.is_admin_or_curator());

insert into storage.buckets (id, name, public) values ('cover-art', 'cover-art', true)
  on conflict (id) do nothing;
