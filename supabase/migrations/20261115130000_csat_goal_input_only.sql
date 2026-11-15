-- supabase/migrations/20261115130000_csat_goal_input_only.sql
--
-- 목표 도달 관리 — 「학습지도는 결과 입력만」(S7 · 설계서 C1 v2 §0-보). 새 열 1개 + 새 표 1개. 기존 표 · 열 · 자료는 건드리지 않는다.
--   csat_goal_session_meta.scope   응답지를 어디까지 넣었는가 — full(듣기 + 독해) | reading(독해만). 20261115120000 이 만든 새 표에 열을 더한다.
--   csat_goal_done                 주간 「한 것 표시」(계획 줄 × 주차 · 추가만 — 같은 칸 · 주차는 가장 늦은 행이 지금 값). 체크만으로는 칸 상태가 바뀌지 않는다.
--   읽기: 본인 행만(RLS). 쓰기: 서버(service role)만.
--
-- 되돌리기:
--   drop table if exists public.csat_goal_done;
--   alter table public.csat_goal_session_meta drop column if exists scope;

alter table public.csat_goal_session_meta add column if not exists scope text not null default 'full' check (scope in ('full', 'reading'));

create table if not exists public.csat_goal_done (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_id bigint references public.csat_goal_plan(id) on delete set null,
  cell text not null,
  week smallint not null check (week between 1 and 600),
  done boolean not null,
  created_at timestamptz not null default now()
);
create index if not exists csat_goal_done_user on public.csat_goal_done (user_id, week, cell, created_at desc);

alter table public.csat_goal_done enable row level security;
revoke all on public.csat_goal_done from anon, authenticated;
grant select on public.csat_goal_done to authenticated;
drop policy if exists csat_goal_done_own_read on public.csat_goal_done;
create policy csat_goal_done_own_read on public.csat_goal_done for select to authenticated using (auth.uid() = user_id);

comment on column public.csat_goal_session_meta.scope is '응답지 범위 — full(듣기 + 독해) | reading(독해만). 독해만이면 듣기 문항은 칸 상태와 점수에 넣지 않는다';
comment on table public.csat_goal_done is '목표 도달 관리 — 주간 「한 것 표시」(추가만). 진행률에만 쓰고 칸 상태에는 넣지 않는다';
