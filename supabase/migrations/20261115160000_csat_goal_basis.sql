-- supabase/migrations/20261115160000_csat_goal_basis.sql
--
-- 학습지도의 「기준」 고르기와 고1 · 고2 기준의 목표(S12 · 설계서 C1 v2 §0-보3). 개발 DB 에만 · 사용자 승인 뒤 적용.
--   새 표 1개만. 기존 표 · 열 · 함수는 건드리지 않는다.
--     csat_goal_basis   학습자가 고른 지도의 기준(g1 = 고1 학력평가 · g2 = 고2 학력평가 · kice3 = 고3 · 수능)과,
--                       고1 · 고2 기준에서 정한 목표(그 기준의 등급 · 목표일 · 주간 시간)
--   · 기준은 학습자의 실제 학년에 묶지 않는다 — 학습자가 고른다(중학생은 고1 기준부터 시작할 수 있다). 학년을 묻지 않고 저장하지도 않는다.
--   · 고3 · 수능 기준의 목표는 지금처럼 기존 목표 표(csat_map_goal_version)에 둔다 — 그 표에는 다른 기준의 목표를 넣지 않는다(v4 가 수능 목표로 읽는다).
--   · 행은 추가만 한다. 지금의 기준 = 가장 늦은 choose 행 · 그 기준의 목표 = 그 기준의 가장 늦은 goal 행. 기준을 바꿔도 앞 기준의 행은 남는다(「지난 기준 기록」).
--   · 기준 사이의 환산은 하지 않는다 — 이 표에 다른 기준으로 옮긴 값을 두지 않는다.
--   읽기: 본인 행만(RLS). 쓰기: 서버(service role)만 — csat_goal_* 표와 같은 방식.
--
-- 되돌리기(새 표뿐이라 표를 없애면 된다 — 기존 자료에 영향 없음):
--   drop table if exists public.csat_goal_basis;

create table if not exists public.csat_goal_basis (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  basis text not null check (basis in ('g1', 'g2', 'kice3')),
  -- choose = 기준을 고름 · 바꿈 / goal = 그 기준의 목표(고1 · 고2 기준만)
  kind text not null check (kind in ('choose', 'goal')),
  target_grade smallint check (target_grade between 1 and 9),
  target_date date,
  weekly_minutes integer check (weekly_minutes between 1 and 6000),
  -- 고를 때 화면이 제안한 기본값(넣은 응답지의 시험 종류에서 — 없으면 null)
  suggested text check (suggested in ('g1', 'g2', 'kice3')),
  client_key uuid not null,
  created_at timestamptz not null default now(),
  constraint csat_goal_basis_client_key unique (user_id, client_key),
  constraint csat_goal_basis_shape check (
    (kind = 'goal' and basis in ('g1', 'g2') and target_grade is not null and target_date is not null and weekly_minutes is not null)
    or (kind = 'choose' and target_grade is null and target_date is null and weekly_minutes is null)
  )
);
create index if not exists csat_goal_basis_user on public.csat_goal_basis (user_id, id desc);

alter table public.csat_goal_basis enable row level security;
revoke all on public.csat_goal_basis from anon, authenticated;
grant select on public.csat_goal_basis to authenticated;
drop policy if exists csat_goal_basis_own_select on public.csat_goal_basis;
create policy csat_goal_basis_own_select on public.csat_goal_basis for select to authenticated using (user_id = (select auth.uid()));
