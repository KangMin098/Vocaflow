-- supabase/migrations/20261115120000_csat_goal_reach.sql
--
-- 목표 도달 관리 1차(S6 · 뼈대 v5-canon-1.1 · 설계서 C1 v2 §4 「저장해야 하는 것」) — **새 표 6개만**. 기존 표 · 열 · 함수는 건드리지 않는다.
--   기존 시험 기록(csat_dx_session · csat_dx_response)은 그대로 쓴다. 응답의 찍음/못 풂 표시는 이미 있는 confidence(guess · timeout)에 저장된다.
--   이 마이그레이션은 그 옆에 붙는 것만 더한다:
--     csat_goal_session_meta   시험 기록 한 회의 부가 정보 — 실제 본 시각 · 성적표 원점수/등급 · 어디까지 풀었는가 · 찍음 표시를 받았는가
--     csat_goal_response_mark  문항별 「전에 풀어 본 문항」 표시(표시한 문항만 행이 있다)
--     csat_goal_score_record   점수만 넣은 시험 기록(답 45개가 없는 기록 — 지도는 비고 시작 점검을 배치한다)
--     csat_goal_plan           계획(추가만 · 판마다 한 행) — 채울 칸 · 방법 · 자료 · 분량 · 확인 방법 · 주차 배분 · 모자람
--     csat_goal_choice         학습자가 고른 것과 바꾼 것(추가만)
--     csat_goal_check          2주 점검 · 시작 점검 한 건(칸 × 방법) — 배치한 문항 · 결과 · 앞뒤 칸 상태
--   읽기: 본인 행만(RLS). 쓰기: 서버(service role)만 — 기존 진단 API 와 같은 방식(learnerContext 가 로그인 사용자를 확인하고 user_id 로 거른다).
--   합성 계정 구분은 기존 관례(이메일 도메인 · app_metadata)를 따른다 — 이 표들에 따로 표시 열을 두지 않는다.
--
-- 되돌리기(새 표뿐이라 표를 없애면 된다 — 기존 자료에 영향 없음):
--   drop table if exists public.csat_goal_check;
--   drop table if exists public.csat_goal_choice;
--   drop table if exists public.csat_goal_plan;
--   drop table if exists public.csat_goal_score_record;
--   drop table if exists public.csat_goal_response_mark;
--   drop table if exists public.csat_goal_session_meta;

create table if not exists public.csat_goal_session_meta (
  session_id uuid primary key references public.csat_dx_session(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  -- 실제로 본 시각(날짜는 csat_dx_session.taken_at) — 모르면 null
  taken_time time,
  -- 성적표의 원점수 · 등급(있으면 — 채점 결과와 다르면 입력 오류를 알린다)
  report_raw_score smallint check (report_raw_score between 0 and 100),
  report_grade smallint check (report_grade between 1 and 9),
  -- 「끝까지 풀었는가, 못 풀었다면 몇 번까지」 — 끝까지 풀었으면 45, 묻지 않았으면 null
  solved_through smallint check (solved_through between 0 and 45),
  -- 찍음/못 풂 표시를 받은 기록인가 — false 면 「찍음 여부 모름」
  marks_asked boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists csat_goal_session_meta_user on public.csat_goal_session_meta (user_id);

create table if not exists public.csat_goal_response_mark (
  session_id uuid not null references public.csat_dx_session(id) on delete cascade,
  item_no smallint not null check (item_no between 1 and 45),
  user_id uuid not null references auth.users(id) on delete cascade,
  seen_before boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (session_id, item_no)
);
create index if not exists csat_goal_response_mark_user on public.csat_goal_response_mark (user_id);

create table if not exists public.csat_goal_score_record (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  -- 어느 시험인가(목록에 있으면 exam_id · 없으면 이름만)
  exam_id text,
  exam_label text not null check (char_length(exam_label) between 1 and 60),
  taken_at date not null,
  taken_time time,
  total_score smallint check (total_score between 0 and 100),
  listening_score smallint check (listening_score between 0 and 37),
  reading_score smallint check (reading_score between 0 and 63),
  grade smallint check (grade between 1 and 9),
  client_key uuid not null,
  created_at timestamptz not null default now(),
  constraint csat_goal_score_record_some_value check (total_score is not null or grade is not null or (listening_score is not null and reading_score is not null)),
  constraint csat_goal_score_record_client_key unique (user_id, client_key)
);
create index if not exists csat_goal_score_record_user on public.csat_goal_score_record (user_id, taken_at);

create table if not exists public.csat_goal_plan (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  -- 이 계획이 본 목표(csat_map_goal_version.id)와 그때의 값
  goal_version_id bigint,
  goal jsonb not null,
  canon_rev text not null,
  -- 계산 기준 시각(실제 시점) · 그때의 채울 칸
  as_of timestamptz not null,
  gap jsonb not null,
  -- 계획 줄: [{ cell, method, material, amount, check, source: baseline|learner }]
  lines jsonb not null,
  -- 주차 배분과 모자람: { weeks: [...], coverage, shortfall, options }
  allocation jsonb not null,
  reason text not null check (reason in ('initial', 'learner_edit', 'check_adjust', 'new_record', 'goal_change')),
  client_key uuid not null,
  created_at timestamptz not null default now(),
  constraint csat_goal_plan_client_key unique (user_id, client_key)
);
create index if not exists csat_goal_plan_user on public.csat_goal_plan (user_id, created_at desc);

create table if not exists public.csat_goal_choice (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_id bigint references public.csat_goal_plan(id) on delete cascade,
  cell text,
  -- 무엇을 골랐나/바꿨나
  field text not null check (field in ('include', 'method', 'amount', 'order', 'candidate', 'daily_basics', 'goal', 'adjust')),
  offered jsonb,
  from_value jsonb,
  to_value jsonb,
  created_at timestamptz not null default now()
);
create index if not exists csat_goal_choice_user on public.csat_goal_choice (user_id, created_at desc);

create table if not exists public.csat_goal_check (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_id bigint references public.csat_goal_plan(id) on delete set null,
  kind text not null check (kind in ('start', 'biweekly')),
  cell text not null,
  method text,
  -- 배치한 날 · 점검 기준일 · 결과를 계산한 실제 시점
  due_on date not null,
  -- 배치한 기출 문항 id 목록 · 안 푼 문항이 모자랐는가(「확인할 새 문항 부족」)
  items jsonb not null default '[]'::jsonb,
  short_of_items boolean not null default false,
  -- 결과(계산한 뒤에 채운다): 센 문항 수 · 정답 수 · 앞뒤 칸 상태 · 다음에 제안한 것
  result jsonb,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists csat_goal_check_user on public.csat_goal_check (user_id, due_on);

alter table public.csat_goal_session_meta enable row level security;
alter table public.csat_goal_response_mark enable row level security;
alter table public.csat_goal_score_record enable row level security;
alter table public.csat_goal_plan enable row level security;
alter table public.csat_goal_choice enable row level security;
alter table public.csat_goal_check enable row level security;

do $$
declare t text;
begin
  foreach t in array array['csat_goal_session_meta', 'csat_goal_response_mark', 'csat_goal_score_record', 'csat_goal_plan', 'csat_goal_choice', 'csat_goal_check'] loop
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('drop policy if exists %I on public.%I', t || '_own_read', t);
    execute format('create policy %I on public.%I for select to authenticated using (auth.uid() = user_id)', t || '_own_read', t);
  end loop;
end $$;

comment on table public.csat_goal_session_meta is '목표 도달 관리 — 시험 기록 한 회의 부가 정보(실제 본 시각 · 성적표 점수 · 어디까지 풀었는가 · 찍음 표시 여부). 쓰기는 서버만';
comment on table public.csat_goal_response_mark is '목표 도달 관리 — 문항별 「전에 풀어 본 문항」 표시. 표시한 문항은 칸 상태 확인에서 뺀다';
comment on table public.csat_goal_score_record is '목표 도달 관리 — 점수만 넣은 시험 기록(답 45개 없음)';
comment on table public.csat_goal_plan is '목표 도달 관리 — 계획(추가만). 학습자가 고른 것이 기준이다';
comment on table public.csat_goal_choice is '목표 도달 관리 — 학습자가 고른 것과 바꾼 것(추가만)';
comment on table public.csat_goal_check is '목표 도달 관리 — 시작 점검 · 2주 점검(칸 × 방법)과 결과';
