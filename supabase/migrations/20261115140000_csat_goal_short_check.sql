-- supabase/migrations/20261115140000_csat_goal_short_check.sql
--
-- 「짧은 확인」 결과 저장(S10 §0-1 · 설계서 C1 v2 §0-보2 · §4 「저장해야 하는 것」). 개발 DB 에만 · 사용자 승인 뒤 적용.
--   새 표 1개만. 기존 표 · 열 · 함수는 건드리지 않는다.
--     csat_goal_short_check   짧은 확인 한 번 — 도구 · 재료 판본 · 응답 · 결과 · 실제 시점 · 그 결과로 고른 방법
--   이 결과는 **1층 칸 상태에 넣지 않는다**(칸 상태의 재료는 입력한 응답지뿐 — csat_dx_session · csat_dx_response).
--   읽기: 본인 행만(RLS). 쓰기: 서버(service role)만 — csat_goal_* 표와 같은 방식. 행은 추가만 한다(같은 확인을 다시 하면 새 행 — 변화를 본다). 고른 방법 칸(method_chosen · method_chosen_at)만 나중에 한 번 채운다.
--   합성 계정 구분은 기존 관례(이메일 도메인 · app_metadata)를 따른다.
--
-- 되돌리기(새 표뿐이라 표를 없애면 된다 — 기존 자료에 영향 없음):
--   drop table if exists public.csat_goal_short_check;

create table if not exists public.csat_goal_short_check (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  -- 어떤 도구인가
  tool text not null check (tool in ('vocab_check', 'sentence_check', 'speed_check', 'designed_items')),
  -- 재료 판본(기준값 · 가중치의 판) · 낸 묶음 — 판본이 다른 결과끼리는 변화를 말하지 않고, 다시 할 때는 다른 묶음을 낸다(트랙 A RESULT_FORMAT §1)
  material_rev text not null check (char_length(material_rev) between 1 and 80),
  set_id text not null check (char_length(set_id) between 1 and 80),
  -- 어느 칸의 안내에서 제안받아 했는가(없으면 null — 스스로 고른 경우)
  cell text,
  -- 제안한 때의 안내 상태(근거 · 세기) — 설계서 §4 「안내가 보여 준 근거와 세기」
  offered jsonb,
  -- 응답: [{ ref, choice, correct }] — 문항(재료) 참조 · 고른 것(0 = 「모르겠어요」) · 정오
  responses jsonb not null default '[]'::jsonb,
  -- 결과(서버가 채점 · 계산한 것 — 화면이 보낸 계산은 믿지 않는다): 도구별 사실과 오차 폭(어휘 = 빈도대별 낸 수 · 맞힌 수 · 모름 수 + 추정 구간)
  result jsonb,
  -- 실제로 한 때 · 입력된 때(둘 다 — 설계서 「모든 기록은 시각을 둘 가진다」). 건너뛴 확인은 result 가 null 이고 skipped_at 이 있다
  taken_at timestamptz not null,
  entered_at timestamptz not null default now(),
  skipped_at timestamptz,
  -- 그 결과를 보고 학습자가 고른 방법(고르지 않았으면 null) · 그때 제안한 방법 목록
  methods_offered jsonb,
  method_chosen text,
  method_chosen_at timestamptz,
  -- 다시 권한 날 · 앞선 같은 확인(변화를 견줄 짝)
  recheck_on date,
  prior_id bigint references public.csat_goal_short_check(id) on delete set null,
  client_key uuid not null,
  created_at timestamptz not null default now(),
  constraint csat_goal_short_check_client_key unique (user_id, client_key)
);
create index if not exists csat_goal_short_check_user on public.csat_goal_short_check (user_id, tool, taken_at desc);

alter table public.csat_goal_short_check enable row level security;
revoke all on public.csat_goal_short_check from anon, authenticated;
grant select on public.csat_goal_short_check to authenticated;
drop policy if exists csat_goal_short_check_own_select on public.csat_goal_short_check;
create policy csat_goal_short_check_own_select on public.csat_goal_short_check for select to authenticated using (user_id = (select auth.uid()));
