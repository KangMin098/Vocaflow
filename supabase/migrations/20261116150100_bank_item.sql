-- supabase/migrations/20261116150100_bank_item.sql
--
-- 교재 은행 뼈대 ② — 문항 상태 `bank_item`(K1 관문의 결과).
-- 설계: F1_DESIGN_bank-skeleton.md §3 K1 · _f/A_REDESIGN_supply.md §1-3
--
-- 약속: **행이 있고 state = 'admitted' 이고 admitted_digest = 지금 문항의 판** 인 것만 은행 문항이다.
--   기존 csat_dcp_items(테스트 데이터)에는 행이 없다 = 은행이 읽지 않는다(지우지 않는다).
--   문항이 바뀌면 판이 달라져 통과가 저절로 풀린다(bank_item_is_current).
-- 판(digest)은 DB 안에서 계산한다 — 읽는 함수가 같은 계산을 쓰도록. 검수 기록의 reviewed_digest(TS 계산)와는
--   별개의 값이다: 그것은 「검수자가 읽은 판」, 이것은 「은행에 들인 판」.
-- 쓰는 쪽: 서비스 역할(스크립트)만. 학습자 · 관리자 화면은 함수로만 닿는다. RLS 켜고 정책 없음.
-- 되돌리기: _rollback_20261116150100_bank_item.sql

create or replace function public.bank_item_digest(p_payload jsonb, p_answer_key jsonb)
returns text
language sql
immutable
set search_path to 'public'
as $$
  select encode(extensions.digest(convert_to(
    jsonb_build_object('answer_key', coalesce(p_answer_key, 'null'::jsonb),
                       'payload',    coalesce(p_payload,    'null'::jsonb))::text, 'UTF8'), 'sha256'), 'hex')
$$;

create table if not exists public.bank_item (
  item_id               uuid primary key references public.csat_dcp_items(id) on delete cascade,
  state                 text not null default 'candidate'
                        check (state in ('candidate','in_review','admitted','held','rejected','retired')),
  admitted_digest       text check (admitted_digest is null or admitted_digest ~ '^[0-9a-f]{64}$'),
  source_article_id     uuid not null references public.library_articles(id),
  source_policy_version smallint,
  source_checked_at     timestamptz,
  maker_model           text not null,
  maker_session         text not null,
  maker_batch           text,
  review_summary        jsonb not null default '{}'::jsonb,
  run_id                text not null,
  state_reason          text,
  admitted_at           timestamptz,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  constraint bank_item_admitted_has_digest check (state <> 'admitted' or (admitted_digest is not null and admitted_at is not null))
);
create index if not exists bank_item_state_idx on public.bank_item(state);
create index if not exists bank_item_run_idx on public.bank_item(run_id);
create index if not exists bank_item_source_idx on public.bank_item(source_article_id);

alter table public.bank_item enable row level security;
revoke all on public.bank_item from anon, authenticated;

comment on table public.bank_item is
  '교재 은행의 문항 상태(K1). admitted + 판 일치만 은행 문항. 기존 csat_dcp_items 에는 행이 없다 = 은행 밖. 서비스 역할만 쓴다.';

-- 지금 문항의 판이 들인 판과 같은가(읽는 함수 · 엮기 · 검증이 같은 잣대를 쓴다).
create or replace function public.bank_item_is_current(p_item_id uuid)
returns boolean
language sql
stable
security definer
set search_path to 'public'
as $$
  select exists (
    select 1 from public.bank_item b
    join public.csat_dcp_items i on i.id = b.item_id
    where b.item_id = p_item_id
      and b.state = 'admitted'
      and b.admitted_digest = public.bank_item_digest(i.payload, i.answer_key)
  )
$$;
revoke all on function public.bank_item_is_current(uuid) from public, anon, authenticated;
grant execute on function public.bank_item_is_current(uuid) to service_role;
revoke all on function public.bank_item_digest(jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.bank_item_digest(jsonb, jsonb) to service_role;
