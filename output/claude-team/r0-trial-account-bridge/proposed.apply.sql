-- output/claude-team/r0-trial-account-bridge/proposed.apply.sql
--
-- T-0359 R0-FIXED-TRIAL-ACCOUNT-BRIDGE-20261101 v1 — **제안 SQL(적용 금지 · 자동 실행 마이그레이션 아님)**.
-- 적용 전 Root 독립 SQL 검토 + 사용자 대화 승인(SQL 전문 · SHA-256 · 영향 · 복구) 필요.
-- 계약: docs/r0/anon-account/CONTRACT.md(SHA 3222c595…) §2.0~2.4.
--
-- 범위: `/fit` 고정 예시 문항(fit-trial-hero-topic) 하나의 안내(guided) 기록만. 일반 이벤트 시스템 아님.
--   기존 학습 테이블(learning_sessions · csat_item_attempts · funnel_events 등)을 읽거나 쓰지 않는다.
--   새 테이블 5 · SECURITY DEFINER 함수 8.   삭제(DROP · DELETE · TRUNCATE) 문 없음.
--
-- 권한 모델:
--   · 표 5개: RLS 켜고 정책 0 · public/anon/authenticated/service_role 의 모든 표 권한 회수 → 직접 읽기·쓰기 불가.
--   · 함수 8개: SECURITY DEFINER · search_path='' · public/anon/authenticated 실행 회수 · service_role 만 실행.
--     서버(trial-link-store 의 목적 한정 서비스 클라이언트)가 관문 · 출처 · 쿠키 검사 · getUser 뒤에만 부른다.
--   · 비밀: 토큰 · 대기 핸들은 서버가 만든 ≥256bit 난수의 sha256 hex 만 받는다(원문 저장 없음).
--   · 개인정보: IP · UA · 자유 문자열 컬럼 없음. 열거 · 불리언 · 정수 · 시각 · uuid 만.
--
-- 보존 기한(제안 정책 — 자동 삭제 없음): 익명 체인 30일(expires_at) · 대기 핸들 15분.
--   만료된 체인 · 핸들은 함수가 연결을 거부한다(청구 불가). 실제 정리(삭제)는 별도 DB 승인 전 HOLD.
--
-- 연결 철회(CONTRACT §2.2, S03): fit_trial_withdraw 가 소유자 확인 뒤 records.user_id 를 NULL 로 되돌리고
--   claims.withdrawn_at 을 한 번만 찍는다(비파괴 분리). 원장 · 동의 · 첫 소비자 기록은 감사용으로 제안 보존 기한 동안 남는다 —
--   「모든 데이터 삭제」가 아니다. 체인은 claimed(종단)로 남아 재청구 · 다른 계정 이전이 불가하다. DELETE 없음.
--
-- 알려진 한계(명시):
--   · 기록 응답 유실: fit_trial_record 가 커밋된 뒤 응답이 브라우저에 닿지 않으면 새 머리 쿠키가 없다.
--     다음 요청이 옛 머리를 보내면 재사용으로 판정돼 체인이 동결된다(닫힌 쪽 실패 — 그 기록은 비연결로 남는다).
--   · 단일 프로세스 PGlite 로만 검증 — 다중 프로세스 · 다중 연결 잠금 경합과 교착 부재는 PGlite 로 증명할 수 없다.
--
-- 잠금 순서(S04, 교착 방지): 모든 쓰기 함수는 **체인 먼저**다.
--   ① 자식 행(token · pending · claim)을 잠그지 않고 읽어 chain_id 를 찾는다 → ② chains FOR UPDATE
--   → ③ 자식 행을 FOR UPDATE 로 다시 읽어 상태 · 소유자 · 만료를 재검증 → ④ 그 뒤 tokens/pending/claims/records 순으로 쓴다.
--   record · prepare · claim · decline · abandon · withdraw 와 내부 freeze(체인 잠금 보유 상태에서만 호출) 모두 같은 순서.
--   chain_id 는 자식 행에서 바뀌지 않으므로 ①과 ③ 사이에 다른 체인으로 옮겨질 수 없다.

begin;

-- ── 1. 표 ──────────────────────────────────────────────────────────────

create table public.fit_trial_chains (
  id            uuid primary key default gen_random_uuid(),
  status        text not null default 'active'
                check (status in ('active', 'pending', 'claimed', 'frozen', 'declined', 'abandoned')),
  -- 현재 머리 토큰 해시 — active 일 때만 값이 있다
  head_hash     text unique check (head_hash is null or head_hash ~ '^[0-9a-f]{64}$'),
  frozen_reason text check (frozen_reason is null or frozen_reason in ('token_reuse', 'pending_reuse_other')),
  created_at    timestamptz not null default now(),
  expires_at    timestamptz not null default now() + interval '30 days',
  updated_at    timestamptz not null default now(),
  check ((status = 'active') = (head_hash is not null))
);
comment on table public.fit_trial_chains is
  'T-0359 /fit 익명 체험 회전 체인. 제안 보존 30일(expires_at) — 만료 뒤 청구 불가, 자동 삭제는 별도 승인 전 없음.';

-- 체인이 발급한 모든 머리 토큰 해시 — 재사용(분기) 탐지용
create table public.fit_trial_tokens (
  token_hash text primary key check (token_hash ~ '^[0-9a-f]{64}$'),
  chain_id   uuid not null references public.fit_trial_chains (id),
  issued_at  timestamptz not null default now(),
  used_at    timestamptz
);
create index fit_trial_tokens_chain_idx on public.fit_trial_tokens (chain_id);

-- 체인당 고정 안내 기록 하나(최신 답 · 응답 수)
create table public.fit_trial_records (
  id             uuid primary key default gen_random_uuid(),
  chain_id       uuid not null unique references public.fit_trial_chains (id),
  item_id        text not null check (item_id = 'fit-trial-hero-topic'),
  source_hash    text not null check (source_hash = '0263921ebed4f09cadd442362fbfe8c2864bbf06e2aa0a9c33922128fbe62b71'),
  choice         smallint not null check (choice between 1 and 5),
  correct        boolean not null,
  goal_selected  boolean,
  assistance     text not null default 'guided' check (assistance = 'guided'),
  response_count integer not null default 1 check (response_count >= 1),
  version        smallint not null default 1 check (version = 1),
  first_at       timestamptz not null default now(),
  last_at        timestamptz not null default now(),
  -- 연결 전 null. 청구 트랜잭션만 null → user_id 로 바꾼다(이미 소유된 행 불가침)
  user_id        uuid
);
create index fit_trial_records_user_idx on public.fit_trial_records (user_id) where user_id is not null;

-- 연결 대기 핸들 — 인증 직후 회전 결과. 정확한 user_id 에 결속 · 15분
create table public.fit_trial_pending (
  handle_hash  text primary key check (handle_hash ~ '^[0-9a-f]{64}$'),
  chain_id     uuid not null references public.fit_trial_chains (id),
  user_id      uuid not null,
  -- 이 핸들을 만든 머리 토큰 해시(같은 계정의 prepare 응답 유실 재시도 판별)
  from_head    text not null check (from_head ~ '^[0-9a-f]{64}$'),
  created_at   timestamptz not null default now(),
  expires_at   timestamptz not null default now() + interval '15 minutes',
  replaced_at  timestamptz,
  declined_at  timestamptz,
  consumed_at  timestamptz,
  claim_id     uuid
);
create index fit_trial_pending_chain_idx on public.fit_trial_pending (chain_id);
-- 체인당 열린 핸들은 하나
create unique index fit_trial_pending_open_uq on public.fit_trial_pending (chain_id)
  where replaced_at is null and declined_at is null and consumed_at is null;

-- 연결 원장 — 첫 소비자 고정 · 멱등 키
create table public.fit_trial_claims (
  id              uuid primary key default gen_random_uuid(),
  chain_id        uuid not null unique references public.fit_trial_chains (id),
  anon_token_hash text not null unique,
  pending_hash    text not null unique references public.fit_trial_pending (handle_hash),
  user_id         uuid not null,
  consent_version text not null check (consent_version = 'fit-trial-link-consent/v1'),
  consent_scope   text not null check (consent_scope = 'fit-reading-trial:guided-record:v1'),
  consented_at    timestamptz not null default now(),
  record_id       uuid references public.fit_trial_records (id),
  linked_count    integer not null check (linked_count in (0, 1)),
  -- 소유자 철회 시각 — 한 번만 찍힌다. 철회 뒤 이 연결은 재청구 · 재연결 불가
  withdrawn_at    timestamptz
);
create index fit_trial_claims_user_idx on public.fit_trial_claims (user_id);

-- ── 2. 직접 접근 차단 ──────────────────────────────────────────────────

alter table public.fit_trial_chains  enable row level security;
alter table public.fit_trial_tokens  enable row level security;
alter table public.fit_trial_records enable row level security;
alter table public.fit_trial_pending enable row level security;
alter table public.fit_trial_claims  enable row level security;

revoke all on table public.fit_trial_chains, public.fit_trial_tokens, public.fit_trial_records,
  public.fit_trial_pending, public.fit_trial_claims from public, anon, authenticated, service_role;

-- ── 3. 함수(서버 전용) ─────────────────────────────────────────────────
-- 모든 함수는 jsonb 를 돌려준다: 성공 {ok:true,...} · 거부 {ok:false, code}. 거부 코드는 trial-link-contract 와 같다.

-- 내부: 체인 동결(분기 · 재사용 탐지)
create function public.fit_trial_freeze(p_chain uuid, p_reason text)
returns void language sql security definer set search_path = '' as $$
  update public.fit_trial_chains
     set status = 'frozen', head_hash = null, frozen_reason = p_reason, updated_at = now()
   where id = p_chain and status <> 'claimed';
  update public.fit_trial_pending
     set replaced_at = coalesce(replaced_at, now())
   where chain_id = p_chain and replaced_at is null and declined_at is null and consumed_at is null;
$$;

-- 3-1. 기록: 머리 확인 → 회전 → 고정 기록 upsert (한 트랜잭션)
create function public.fit_trial_record(
  p_head_hash text, p_new_head_hash text, p_choice integer, p_correct boolean, p_goal_selected boolean
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_cid   uuid;
  v_tok   public.fit_trial_tokens%rowtype;
  v_chain public.fit_trial_chains%rowtype;
  v_rec   public.fit_trial_records%rowtype;
begin
  if p_new_head_hash is null or p_new_head_hash !~ '^[0-9a-f]{64}$' or p_choice not between 1 and 5 or p_correct is null then
    return jsonb_build_object('ok', false, 'code', 'bad_request');
  end if;

  if p_head_hash is null then
    insert into public.fit_trial_chains (head_hash) values (p_new_head_hash) returning * into v_chain;
    insert into public.fit_trial_tokens (token_hash, chain_id) values (p_new_head_hash, v_chain.id);
    insert into public.fit_trial_records (chain_id, item_id, source_hash, choice, correct, goal_selected)
    values (v_chain.id, 'fit-trial-hero-topic', '0263921ebed4f09cadd442362fbfe8c2864bbf06e2aa0a9c33922128fbe62b71',
            p_choice, p_correct, p_goal_selected)
    returning * into v_rec;
  else
    -- 체인 먼저 잠근다(S04): 잠그지 않고 체인을 찾고 → 체인 FOR UPDATE → 토큰 FOR UPDATE 로 다시 읽어 검증
    select chain_id into v_cid from public.fit_trial_tokens where token_hash = p_head_hash;
    if not found then
      return jsonb_build_object('ok', false, 'code', 'no_chain');
    end if;
    select * into v_chain from public.fit_trial_chains where id = v_cid for update;
    select * into v_tok from public.fit_trial_tokens where token_hash = p_head_hash for update;
    if v_tok.used_at is not null then
      perform public.fit_trial_freeze(v_chain.id, 'token_reuse');
      return jsonb_build_object('ok', false, 'code', 'chain_frozen');
    end if;
    if v_chain.status = 'frozen' then
      return jsonb_build_object('ok', false, 'code', 'chain_frozen');
    end if;
    if v_chain.status <> 'active' or v_chain.head_hash is distinct from p_head_hash then
      return jsonb_build_object('ok', false, 'code', 'chain_closed');
    end if;
    if v_chain.expires_at <= now() then
      return jsonb_build_object('ok', false, 'code', 'expired');
    end if;
    update public.fit_trial_tokens set used_at = now() where token_hash = p_head_hash;
    insert into public.fit_trial_tokens (token_hash, chain_id) values (p_new_head_hash, v_chain.id);
    update public.fit_trial_chains set head_hash = p_new_head_hash, updated_at = now() where id = v_chain.id;
    insert into public.fit_trial_records (chain_id, item_id, source_hash, choice, correct, goal_selected)
    values (v_chain.id, 'fit-trial-hero-topic', '0263921ebed4f09cadd442362fbfe8c2864bbf06e2aa0a9c33922128fbe62b71',
            p_choice, p_correct, p_goal_selected)
    on conflict (chain_id) do update
      set choice = excluded.choice, correct = excluded.correct,
          goal_selected = coalesce(excluded.goal_selected, public.fit_trial_records.goal_selected),
          response_count = public.fit_trial_records.response_count + 1, last_at = now()
      where public.fit_trial_records.user_id is null
    returning * into v_rec;
  end if;

  return jsonb_build_object('ok', true, 'record_id', v_rec.id, 'recorded_at', v_rec.last_at,
    'correct', v_rec.correct, 'response_count', v_rec.response_count);
end $$;

-- 내부: 요약 jsonb
create function public.fit_trial_summary(p_chain uuid, p_expires timestamptz)
returns jsonb language sql security definer set search_path = '' as $$
  select jsonb_build_object('ok', true,
    'record_count', count(r.id), 'response_count', coalesce(max(r.response_count), 0),
    'first_at', min(r.first_at), 'last_at', max(r.last_at), 'latest_correct', bool_or(r.correct),
    'pending_expires_at', p_expires)
  from public.fit_trial_records r where r.chain_id = p_chain and r.user_id is null;
$$;

-- 3-2. 인증 직후 회전: 머리 무효화 → 이 user 에 결속된 대기 핸들(기록 이관 없음)
create function public.fit_trial_prepare(p_head_hash text, p_user uuid, p_pending_hash text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_cid   uuid;
  v_tok   public.fit_trial_tokens%rowtype;
  v_chain public.fit_trial_chains%rowtype;
  v_exp   timestamptz := now() + interval '15 minutes';
begin
  if p_user is null or p_head_hash is null or p_pending_hash is null or p_pending_hash !~ '^[0-9a-f]{64}$' then
    return jsonb_build_object('ok', false, 'code', 'bad_request');
  end if;
  select chain_id into v_cid from public.fit_trial_tokens where token_hash = p_head_hash;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'no_chain');
  end if;
  select * into v_chain from public.fit_trial_chains where id = v_cid for update;
  select * into v_tok from public.fit_trial_tokens where token_hash = p_head_hash for update;

  if v_tok.used_at is not null then
    -- 무효화된 익명 머리는 같은 계정이라도 다시 쓸 수 없다 — 재사용은 체인 동결(CONTRACT §2.1).
    -- prepare 응답 유실 복구는 대기 핸들 쿠키로만(fit_trial_pending_summary) — 옛 머리로 핸들을 새로 만들지 않는다.
    perform public.fit_trial_freeze(v_chain.id, 'token_reuse');
    return jsonb_build_object('ok', false, 'code', 'chain_frozen');
  end if;

  if v_chain.status = 'frozen' then
    return jsonb_build_object('ok', false, 'code', 'chain_frozen');
  end if;
  if v_chain.status <> 'active' or v_chain.head_hash is distinct from p_head_hash then
    return jsonb_build_object('ok', false, 'code', 'chain_closed');
  end if;
  if v_chain.expires_at <= now() then
    return jsonb_build_object('ok', false, 'code', 'expired');
  end if;

  update public.fit_trial_tokens set used_at = now() where token_hash = p_head_hash;
  update public.fit_trial_chains set status = 'pending', head_hash = null, updated_at = now() where id = v_chain.id;
  insert into public.fit_trial_pending (handle_hash, chain_id, user_id, from_head, expires_at)
  values (p_pending_hash, v_chain.id, p_user, p_head_hash, v_exp);
  return public.fit_trial_summary(v_chain.id, v_exp);
end $$;

-- 3-2b. 재진입 요약: 같은 소유자의 열린(미소비 · 미교체 · 미거부 · 미만료) 대기 핸들 — 회전 · 연장 · 청구 없음, 원래 만료 그대로
create function public.fit_trial_pending_summary(p_pending_hash text, p_user uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_p     public.fit_trial_pending%rowtype;
  v_chain public.fit_trial_chains%rowtype;
begin
  if p_user is null or p_pending_hash is null then
    return jsonb_build_object('ok', false, 'code', 'bad_request');
  end if;
  select * into v_p from public.fit_trial_pending where handle_hash = p_pending_hash;
  if not found or v_p.consumed_at is not null or v_p.replaced_at is not null or v_p.declined_at is not null then
    return jsonb_build_object('ok', false, 'code', 'pending_missing');
  end if;
  if v_p.user_id <> p_user then
    return jsonb_build_object('ok', false, 'code', 'pending_other_account');
  end if;
  select * into v_chain from public.fit_trial_chains where id = v_p.chain_id;
  if v_chain.status = 'frozen' then
    return jsonb_build_object('ok', false, 'code', 'chain_frozen');
  end if;
  if v_chain.status <> 'pending' then
    return jsonb_build_object('ok', false, 'code', 'pending_missing');
  end if;
  if v_p.expires_at <= now() or v_chain.expires_at <= now() then
    return jsonb_build_object('ok', false, 'code', 'expired');
  end if;
  return public.fit_trial_summary(v_chain.id, v_p.expires_at);
end $$;

-- 3-3. 소비: 대기 핸들 · 세션 user · 동의(버전 · 범위)가 같은 트랜잭션에서 일치할 때만
create function public.fit_trial_claim(p_pending_hash text, p_user uuid, p_consent_version text, p_consent_scope text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_cid   uuid;
  v_p     public.fit_trial_pending%rowtype;
  v_chain public.fit_trial_chains%rowtype;
  v_claim public.fit_trial_claims%rowtype;
  v_rec   uuid;
  v_n     integer;
begin
  if p_user is null or p_pending_hash is null then
    return jsonb_build_object('ok', false, 'code', 'bad_request');
  end if;
  if p_consent_version is distinct from 'fit-trial-link-consent/v1'
     or p_consent_scope is distinct from 'fit-reading-trial:guided-record:v1' then
    return jsonb_build_object('ok', false, 'code', 'consent_required');
  end if;
  select chain_id into v_cid from public.fit_trial_pending where handle_hash = p_pending_hash;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'pending_missing');
  end if;
  select * into v_chain from public.fit_trial_chains where id = v_cid for update;
  select * into v_p from public.fit_trial_pending where handle_hash = p_pending_hash for update;

  if v_p.consumed_at is not null then
    select * into v_claim from public.fit_trial_claims where id = v_p.claim_id;
    if v_claim.user_id = p_user and v_claim.withdrawn_at is not null then
      return jsonb_build_object('ok', false, 'code', 'link_withdrawn');
    end if;
    if v_claim.user_id = p_user then
      return jsonb_build_object('ok', true, 'replayed', true, 'link_id', v_claim.id,
        'linked_at', v_claim.consented_at, 'record_id', v_claim.record_id);
    end if;
    return jsonb_build_object('ok', false, 'code', 'already_linked_other');
  end if;
  if v_p.user_id <> p_user then
    return jsonb_build_object('ok', false, 'code', 'pending_other_account');
  end if;
  if v_chain.status = 'frozen' then
    return jsonb_build_object('ok', false, 'code', 'chain_frozen');
  end if;
  if v_p.replaced_at is not null or v_p.declined_at is not null or v_chain.status <> 'pending' then
    return jsonb_build_object('ok', false, 'code', 'pending_missing');
  end if;
  if v_p.expires_at <= now() or v_chain.expires_at <= now() then
    return jsonb_build_object('ok', false, 'code', 'expired');
  end if;

  insert into public.fit_trial_claims
    (chain_id, anon_token_hash, pending_hash, user_id, consent_version, consent_scope, linked_count)
  values (v_chain.id, v_p.from_head, v_p.handle_hash, p_user, p_consent_version, p_consent_scope, 0)
  returning * into v_claim;

  update public.fit_trial_records set user_id = p_user
   where chain_id = v_chain.id and user_id is null
  returning id into v_rec;
  get diagnostics v_n = row_count;

  update public.fit_trial_claims set record_id = v_rec, linked_count = v_n where id = v_claim.id;
  update public.fit_trial_pending set consumed_at = now(), claim_id = v_claim.id where handle_hash = v_p.handle_hash;
  update public.fit_trial_chains set status = 'claimed', updated_at = now() where id = v_chain.id;

  return jsonb_build_object('ok', true, 'replayed', false, 'link_id', v_claim.id,
    'linked_at', v_claim.consented_at, 'record_id', v_rec);
end $$;

-- 3-4. 거부: 같은 계정의 열린 핸들만 — 기록은 비연결로 남고 다시 청구할 수 없다
create function public.fit_trial_decline(p_pending_hash text, p_user uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_cid uuid;
  v_p   public.fit_trial_pending%rowtype;
begin
  select chain_id into v_cid from public.fit_trial_pending where handle_hash = p_pending_hash;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'pending_missing');
  end if;
  perform 1 from public.fit_trial_chains where id = v_cid for update;
  select * into v_p from public.fit_trial_pending where handle_hash = p_pending_hash for update;
  if v_p.consumed_at is not null or v_p.consumed_at is not null or v_p.replaced_at is not null then
    return jsonb_build_object('ok', false, 'code', 'pending_missing');
  end if;
  if v_p.user_id <> p_user then
    return jsonb_build_object('ok', false, 'code', 'pending_other_account');
  end if;
  if v_p.declined_at is null then
    update public.fit_trial_pending set declined_at = now() where handle_hash = p_pending_hash;
    update public.fit_trial_chains set status = 'declined', updated_at = now()
     where id = v_p.chain_id and status = 'pending';
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- 3-5. 체험 종료(공용 기기): 현재 머리로만 — 체인 폐기, 기록은 비연결
create function public.fit_trial_abandon(p_head_hash text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_chain public.fit_trial_chains%rowtype;
begin
  select * into v_chain from public.fit_trial_chains where head_hash = p_head_hash and status = 'active' for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'no_chain');
  end if;
  update public.fit_trial_tokens set used_at = coalesce(used_at, now()) where token_hash = p_head_hash;
  update public.fit_trial_chains set status = 'abandoned', head_hash = null, updated_at = now() where id = v_chain.id;
  return jsonb_build_object('ok', true);
end $$;

-- 3-5b. 철회(비파괴 분리): 소유자 확인 → 원장 · 기록 잠금 → withdrawn_at 1회 · records.user_id = NULL. 다른 것은 바꾸지 않는다
create function public.fit_trial_withdraw(p_link uuid, p_user uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_cid   uuid;
  v_claim public.fit_trial_claims%rowtype;
  v_now   timestamptz := now();
begin
  if p_link is null or p_user is null then
    return jsonb_build_object('ok', false, 'code', 'bad_request');
  end if;
  select chain_id into v_cid from public.fit_trial_claims where id = p_link;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'link_missing');
  end if;
  perform 1 from public.fit_trial_chains where id = v_cid for update;
  select * into v_claim from public.fit_trial_claims where id = p_link for update;
  if v_claim.user_id <> p_user then
    return jsonb_build_object('ok', false, 'code', 'link_other_account');
  end if;
  if v_claim.withdrawn_at is not null then
    return jsonb_build_object('ok', true, 'replayed', true, 'link_id', v_claim.id, 'withdrawn_at', v_claim.withdrawn_at);
  end if;
  if v_claim.record_id is not null then
    perform 1 from public.fit_trial_records where id = v_claim.record_id for update;
    update public.fit_trial_records set user_id = null where id = v_claim.record_id and user_id = p_user;
  end if;
  update public.fit_trial_claims set withdrawn_at = v_now where id = v_claim.id;
  return jsonb_build_object('ok', true, 'replayed', false, 'link_id', v_claim.id, 'withdrawn_at', v_now);
end $$;

-- 3-6. 소유자 결과: 세션 user 의 연결된 체험 기록만
create function public.fit_trial_result(p_user uuid)
returns jsonb language sql security definer set search_path = '' as $$
  select jsonb_build_object('ok', true, 'records', coalesce(jsonb_agg(jsonb_build_object(
      'record_id', r.id, 'link_id', c.id, 'item_id', r.item_id, 'choice', r.choice, 'correct', r.correct,
      'response_count', r.response_count, 'first_at', r.first_at, 'last_at', r.last_at,
      'linked_at', c.consented_at, 'assistance', r.assistance, 'consent_version', c.consent_version)
      order by c.consented_at), '[]'::jsonb))
  from public.fit_trial_records r
  join public.fit_trial_claims c on c.record_id = r.id and c.user_id = r.user_id
  where p_user is not null and r.user_id = p_user and c.withdrawn_at is null;
$$;

revoke all on function
  public.fit_trial_freeze(uuid, text),
  public.fit_trial_summary(uuid, timestamptz),
  public.fit_trial_record(text, text, integer, boolean, boolean),
  public.fit_trial_prepare(text, uuid, text),
  public.fit_trial_pending_summary(text, uuid),
  public.fit_trial_claim(text, uuid, text, text),
  public.fit_trial_decline(text, uuid),
  public.fit_trial_abandon(text),
  public.fit_trial_withdraw(uuid, uuid),
  public.fit_trial_result(uuid)
from public, anon, authenticated, service_role;

grant execute on function
  public.fit_trial_record(text, text, integer, boolean, boolean),
  public.fit_trial_prepare(text, uuid, text),
  public.fit_trial_pending_summary(text, uuid),
  public.fit_trial_claim(text, uuid, text, text),
  public.fit_trial_decline(text, uuid),
  public.fit_trial_abandon(text),
  public.fit_trial_withdraw(uuid, uuid),
  public.fit_trial_result(uuid)
to service_role;

commit;

-- ── 4. 비파괴 비활성화 · 롤백 계획(실행하지 않음 — 필요 시 별도 승인) ─────
-- 단계 A(코드, DB 무변경): FIT_TRIAL_LINK_ENABLED · NEXT_PUBLIC_FIT_TRIAL_LINK 를 비우면
--   라우트가 서비스 클라이언트를 만들기 전에 404 gate_disabled 로 거부한다.
-- 단계 B(DB, 데이터 보존):
--   revoke execute on function public.fit_trial_record(text, text, integer, boolean, boolean),
--     public.fit_trial_prepare(text, uuid, text), public.fit_trial_pending_summary(text, uuid), public.fit_trial_claim(text, uuid, text, text),
--     public.fit_trial_decline(text, uuid), public.fit_trial_abandon(text), public.fit_trial_withdraw(uuid, uuid),
--     public.fit_trial_result(uuid)
--   from service_role;
--   → 모든 쓰기 · 읽기 경로가 닫히고 표 · 원장은 그대로 남는다(감사 가능).
-- 단계 C(삭제 — 이 제안에 포함하지 않음): 표 · 함수 DROP 이나 만료 행 정리는 데이터 삭제이므로
--   내용을 따로 밝힌 별도 명시 승인 대상이다.
