-- supabase/migrations/20261122204000_csat_item_genre.sql
-- 기출 갈래 기준(SOURCE_FINAL_GOAL ★★): 기출 문항 지문 하나의 갈래(서술 방식 · 분야 · 문체 · 낱말 수 · 추상도).
-- source = existing(문항 유형 · 지문에서 규칙으로 채움) | judged(판정 드레인 scripts/source-genre). 빈 열은 아직 모름(null).
-- RLS 켬 · 권한 회수 — 읽기·쓰기는 service_role(드레인 · 관리자 RPC)만.

create table if not exists public.csat_item_genre (
  item_id text primary key references public.csat_items(id) on delete cascade,
  mode text check (mode in ('argument','exposition','narrative','practical','biography','chart')),
  field text check (field in ('humanities','social','natural','technology','arts','life')),
  register text check (register in ('academic','essay','news','story','notice')),
  words int check (words >= 0),
  abstraction text check (abstraction in ('low','mid','high')),
  source text not null check (source in ('existing','judged')),
  rubric text not null,
  judged_at timestamptz not null default now()
);

alter table public.csat_item_genre enable row level security;
revoke all on public.csat_item_genre from public, anon, authenticated;
grant select, insert, update on public.csat_item_genre to service_role;
