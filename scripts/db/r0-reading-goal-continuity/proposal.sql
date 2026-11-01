-- scripts/db/r0-reading-goal-continuity/proposal.sql
--
-- PROPOSAL ONLY — R0-READING-GOAL-CONTINUITY-20261102 v1 scope B (T-0380). 공유 DB 미적용 · 승인 전 적용 금지.
-- 새 이름은 모두 PROPOSED: reading_goal_revision · reading_goal_append_only() · reading_goal_append(...) ·
--   reading_goal_load() · reading_goal_status_by_request_key(uuid).
-- 기존 의존(읽기 전용 확인 · 저장소 마이그레이션 기준, 실제 DB 상태는 UNKNOWN): auth.users(id) · auth.uid() ·
--   역할 anon/authenticated/service_role. 관용은 20261010180218_map_v4_plan(추가 전용 트리거 · 본인 SELECT RLS ·
--   (user, client_key) 유일 · 사용자별 자문 잠금 · search_path 고정)을 따랐다. 그 표 · 함수는 쓰지도 바꾸지도 않는다.
--
-- 무엇: 서명한 학습자가 **스스로 고른** 읽기 포부(검토된 템플릿 C-RD1 v1 하나)의 추가 전용 개정 원장.
--   한 행 = 한 동작(create · pause · resume)의 결과. 자유 텍스트 · 점수 · 프로필 사본 · 수행 수준 없음.
--   저장 · 클릭은 능력 · 평가 성공을 뜻하지 않는다(수행 수준 미측정).
-- 쓰기: authenticated 가 부르는 security definer RPC 하나. 사용자는 서버가 auth.uid() 로 정한다(인자로 받지 않는다).
--   같은 사용자 자문 잠금으로 직렬화 → 같은 request_key + 같은 본문 = 처음 결과(replayed) · 본문이 다르면 conflict ·
--   기대 이전 개정이 최신과 다르면 conflict(최신 본인 개정 반환). service_role 쓰기 경로 없음.
-- 읽기: 본인만(RLS + security invoker). 다른 계정 행은 보이지도 쓰이지도 않는다. UPDATE · DELETE 없음(계정 삭제 cascade 만).
--
-- 되돌리기(비파괴, rollback.sql): 먼저 writer · 읽기 EXECUTE 와 표 SELECT 를 회수한다. 행은 지우지 않는다.
--   DROP · TRUNCATE · DELETE 는 이 제안의 승인 범위가 아니다.

begin;

-- ── 0. 추가 전용 가드 ────────────────────────────────────────────────
create function public.reading_goal_append_only() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  -- 계정 삭제(auth.users cascade)만 허용 — 그 밖의 수정 · 삭제는 이력을 바꾼다
  if tg_op = 'DELETE' and not exists (select 1 from auth.users u where u.id = old.user_id) then
    return old;
  end if;
  raise exception '%: reading goal history is append-only', tg_table_name using errcode = '42501';
end $$;

-- ── 1. 개정 원장 ─────────────────────────────────────────────────────
create table public.reading_goal_revision (
  id                bigint generated always as identity primary key,
  user_id           uuid not null references auth.users (id) on delete cascade,
  goal_id           uuid not null,
  revision          integer not null check (revision >= 1),
  previous_revision integer,
  template_id       text not null check (template_id = 'C-RD1'),
  template_version  integer not null check (template_version = 1),
  action            text not null check (action in ('create', 'pause', 'resume')),
  lifecycle         text not null check (lifecycle in ('active', 'paused')),
  recorded_at       timestamptz not null default now(),
  request_key       uuid not null,
  unique (user_id, request_key),
  unique (goal_id, revision),
  constraint reading_goal_revision_chain check (
    (action = 'create' and revision = 1 and previous_revision is null)
    or (action <> 'create' and revision > 1 and previous_revision = revision - 1)
  ),
  constraint reading_goal_revision_lifecycle check (
    (action in ('create', 'resume') and lifecycle = 'active') or (action = 'pause' and lifecycle = 'paused')
  )
);
create index reading_goal_revision_user on public.reading_goal_revision (user_id, goal_id, revision);

create trigger reading_goal_revision_append_only before update or delete on public.reading_goal_revision
  for each row execute function public.reading_goal_append_only();

alter table public.reading_goal_revision enable row level security;
create policy reading_goal_revision_own_select on public.reading_goal_revision
  for select to authenticated using (user_id = (select auth.uid()));

-- 직접 쓰기 없음 — 어떤 API 역할도 INSERT · UPDATE · DELETE · TRUNCATE 를 갖지 않는다(기본 GRANT 회수)
revoke all on public.reading_goal_revision from public, anon, authenticated, service_role;
grant select on public.reading_goal_revision to authenticated;

-- ── 2. 응답 모양(ReadingGoalRevision) ────────────────────────────────
create function public.reading_goal_revision_json(r public.reading_goal_revision) returns jsonb
language sql immutable set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'goalId', r.goal_id,
    'revision', r.revision,
    'previousRevision', r.previous_revision,
    'templateId', r.template_id,
    'templateVersion', r.template_version,
    'action', r.action,
    'lifecycle', r.lifecycle,
    'recordedAt', to_char(r.recorded_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'requestKey', r.request_key
  )
$$;

-- ── 3. 쓰기: 원자 추가(ReadingGoalAppendResult) ─────────────────────
-- 반환: {status:'appended'|'replayed', revision} · {status:'conflict', current} · {status:'invalid'} · {status:'signed_out'}
--   ('unconfirmed' 는 전송 계층 몫 — SQL 은 내지 않는다)
create function public.reading_goal_append(
  p_request_key uuid,
  p_action text,
  p_goal_id uuid,
  p_expected_previous_revision integer,
  p_template_id text,
  p_template_version integer
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_user uuid := auth.uid();
  v_prior public.reading_goal_revision;
  v_latest public.reading_goal_revision;
  v_new public.reading_goal_revision;
begin
  if v_user is null then return jsonb_build_object('status', 'signed_out'); end if;
  if p_request_key is null or p_action is null or p_template_id is null or p_template_version is null
     or p_action not in ('create', 'pause', 'resume')
     or p_template_id <> 'C-RD1' or p_template_version <> 1
     or (p_action = 'create' and (p_goal_id is not null or p_expected_previous_revision is not null))
     or (p_action <> 'create' and (p_goal_id is null or p_expected_previous_revision is null or p_expected_previous_revision < 1)) then
    return jsonb_build_object('status', 'invalid');
  end if;

  -- 같은 사용자의 추가를 직렬화(다른 사용자와는 독립)
  perform pg_advisory_xact_lock(hashtext('reading_goal:' || v_user::text));

  -- 같은 요청 키: 본문이 같으면 처음 결과, 다르면 conflict(그 목표의 최신 본인 개정)
  select * into v_prior from public.reading_goal_revision where user_id = v_user and request_key = p_request_key;
  if found then
    select * into v_latest from public.reading_goal_revision
      where user_id = v_user and goal_id = v_prior.goal_id order by revision desc limit 1;
    if v_prior.action = p_action
       and v_prior.template_id = p_template_id and v_prior.template_version = p_template_version
       and (p_action = 'create' or (v_prior.goal_id = p_goal_id and v_prior.previous_revision = p_expected_previous_revision)) then
      return jsonb_build_object('status', 'replayed', 'revision', public.reading_goal_revision_json(v_prior));
    end if;
    return jsonb_build_object('status', 'conflict', 'current', public.reading_goal_revision_json(v_latest));
  end if;

  if p_action = 'create' then
    -- 검토된 템플릿 · 판본마다 목표 하나 — 이미 있으면 그 최신 개정으로 conflict(새 목표를 몰래 만들지 않는다)
    select * into v_latest from public.reading_goal_revision
      where user_id = v_user and template_id = p_template_id and template_version = p_template_version
      order by goal_id, revision desc limit 1;
    if found then
      select * into v_latest from public.reading_goal_revision
        where user_id = v_user and goal_id = v_latest.goal_id order by revision desc limit 1;
      return jsonb_build_object('status', 'conflict', 'current', public.reading_goal_revision_json(v_latest));
    end if;
    insert into public.reading_goal_revision
      (user_id, goal_id, revision, previous_revision, template_id, template_version, action, lifecycle, request_key)
      values (v_user, gen_random_uuid(), 1, null, p_template_id, p_template_version, 'create', 'active', p_request_key)
      returning * into v_new;
    return jsonb_build_object('status', 'appended', 'revision', public.reading_goal_revision_json(v_new));
  end if;

  -- pause · resume: 본인 목표만(남의 목표 · 없는 목표는 존재를 드러내지 않고 invalid)
  select * into v_latest from public.reading_goal_revision
    where user_id = v_user and goal_id = p_goal_id order by revision desc limit 1;
  if not found then return jsonb_build_object('status', 'invalid'); end if;
  if v_latest.template_id <> p_template_id or v_latest.template_version <> p_template_version then
    return jsonb_build_object('status', 'invalid');
  end if;
  if v_latest.revision <> p_expected_previous_revision then
    return jsonb_build_object('status', 'conflict', 'current', public.reading_goal_revision_json(v_latest));
  end if;
  if (p_action = 'pause' and v_latest.lifecycle <> 'active') or (p_action = 'resume' and v_latest.lifecycle <> 'paused') then
    return jsonb_build_object('status', 'invalid');
  end if;
  insert into public.reading_goal_revision
    (user_id, goal_id, revision, previous_revision, template_id, template_version, action, lifecycle, request_key)
    values (v_user, p_goal_id, v_latest.revision + 1, v_latest.revision, p_template_id, p_template_version, p_action,
            case p_action when 'pause' then 'paused' else 'active' end, p_request_key)
    returning * into v_new;
  return jsonb_build_object('status', 'appended', 'revision', public.reading_goal_revision_json(v_new));
end $$;

-- ── 4. 읽기(본인만 · RLS 로) ─────────────────────────────────────────
-- ReadingGoalLoad: {state:'own', ownerId, goals(목표별 최신), history(전체, 목표 · 개정 순)} · {state:'signed_out'}
create function public.reading_goal_load() returns jsonb
language plpgsql stable security invoker set search_path = public, pg_temp as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then return jsonb_build_object('state', 'signed_out'); end if;
  return jsonb_build_object(
    'state', 'own',
    'ownerId', v_user,
    'goals', coalesce((
      select jsonb_agg(public.reading_goal_revision_json(l) order by l.goal_id)
      from (select distinct on (goal_id) * from public.reading_goal_revision
            where user_id = v_user order by goal_id, revision desc) l), '[]'::jsonb),
    'history', coalesce((
      select jsonb_agg(public.reading_goal_revision_json(h) order by h.goal_id, h.revision)
      from public.reading_goal_revision h where h.user_id = v_user), '[]'::jsonb)
  );
end $$;

-- ReadingGoalKeyStatus: {status:'found', revision} · {status:'absent'} · {status:'signed_out'}
create function public.reading_goal_status_by_request_key(p_request_key uuid) returns jsonb
language plpgsql stable security invoker set search_path = public, pg_temp as $$
declare
  v_user uuid := auth.uid();
  v_row public.reading_goal_revision;
begin
  if v_user is null then return jsonb_build_object('status', 'signed_out'); end if;
  select * into v_row from public.reading_goal_revision where user_id = v_user and request_key = p_request_key;
  if not found then return jsonb_build_object('status', 'absent'); end if;
  return jsonb_build_object('status', 'found', 'revision', public.reading_goal_revision_json(v_row));
end $$;

-- ── 5. 실행 권한 — authenticated 만. anon · service_role · public 없음 ──
revoke all on function public.reading_goal_append_only() from public, anon, authenticated, service_role;
revoke all on function public.reading_goal_revision_json(public.reading_goal_revision) from public, anon, authenticated, service_role;
revoke all on function public.reading_goal_append(uuid, text, uuid, integer, text, integer) from public, anon, authenticated, service_role;
revoke all on function public.reading_goal_load() from public, anon, authenticated, service_role;
revoke all on function public.reading_goal_status_by_request_key(uuid) from public, anon, authenticated, service_role;
grant execute on function public.reading_goal_revision_json(public.reading_goal_revision) to authenticated;
grant execute on function public.reading_goal_append(uuid, text, uuid, integer, text, integer) to authenticated;
grant execute on function public.reading_goal_load() to authenticated;
grant execute on function public.reading_goal_status_by_request_key(uuid) to authenticated;

commit;
