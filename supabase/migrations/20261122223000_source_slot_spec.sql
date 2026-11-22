-- supabase/migrations/20261122223000_source_slot_spec.sql
--
-- 자리 규격(SOURCE_DESIGN_demand-first §2 · §6 · W2 19:20) — 자리 = 수요원 × 띠 × 유형마다 「그 자리의 글은 어떤 글인가」 를 닫힌 값으로.
-- 기본값은 scripts/source-genre/slot-spec-fill.mjs 가 기출 갈래(csat_item_genre) + 기출 출처(knowledge_csat_origins)로 채운다(status=proposed · basis 한 줄).
-- 사용자가 admin 에서 고쳐 confirmed 로. 더하기만(새 표 · 새 함수) — 기존 표 · 값 · 권한은 바꾸지 않는다.
--
-- 몫(mix) jsonb 꼴: genre_mix = { "n": 기출 문항 수, "cells": [{ "mode", "register", "field", "share" }] } ·
--   source_kind_mix · decade_mix · audience_mix = { "n": 원천 수, "scope": "type"|"all", "shares": { 값: 몫 } } · 몫 합 = 1(반올림 오차 허용).
-- length_window = { "min": 낱말, "max": 낱말, "basis": 한 줄 }.

create table if not exists public.source_slot_spec (
  demand_source text not null check (demand_source ~ '^[a-z0-9_]{1,64}$'),
  band text not null check (band in ('hak1', 'hak2', 'top', 'below')),
  item_type text not null check (item_type in (
    'topic', 'main_point', 'claim', 'title', 'summary', 'blank', 'implication', 'content_match',
    'vocab_choice', 'grammar_choice', 'irrelevant', 'order_choice', 'insert', 'long_reference', 'purpose', 'mood')),
  genre_mix jsonb check (genre_mix is null or jsonb_typeof(genre_mix) = 'object'),
  source_kind_mix jsonb check (source_kind_mix is null or jsonb_typeof(source_kind_mix) = 'object'),
  decade_mix jsonb check (decade_mix is null or jsonb_typeof(decade_mix) = 'object'),
  audience_mix jsonb check (audience_mix is null or jsonb_typeof(audience_mix) = 'object'),
  length_window jsonb check (length_window is null or (jsonb_typeof(length_window) = 'object'
    and (length_window->>'min')::int >= 1 and (length_window->>'max')::int >= (length_window->>'min')::int)),
  -- 구조 요건(설계 §2 표) — 닫힌 코드 배열 · 빈 배열 = 요건 없음.
  structure_req text[] not null default '{}' check (structure_req <@ array[
    'first_sentence_cue',        -- 순서: 덩이 첫 문장에 앞 덩이를 잇는 단서
    'reference_connective_cue',  -- 넣기: 지시어 · 연결어 단서
    'unexplained_metaphor',      -- 함축: 풀이되지 않은 비유
    'general_statement_slot',    -- 빈칸: 일반 진술 자리
    'referent_chain',            -- 지칭: 인물 지칭이 이어지는 서사
    'letter_notice',             -- 목적: 편지 · 공지 꼴
    'emotion_shift_episode'      -- 심경: 감정이 바뀌는 일화
  ]::text[]),
  edit_rules_ref text check (edit_rules_ref is null or length(edit_rules_ref) between 1 and 300),
  authored_only boolean not null default false,
  status text not null default 'proposed' check (status in ('proposed', 'confirmed')),
  basis text not null check (length(basis) between 1 and 1000),
  updated_by uuid,
  updated_at timestamptz not null default now(),
  primary key (demand_source, band, item_type)
);

comment on table public.source_slot_spec is '자리(수요원 × 띠 × 유형) 지문 규격 — SOURCE_DESIGN_demand-first §2 · 기본값 slot-spec-fill.mjs(proposed)';
comment on column public.source_slot_spec.authored_only is '원전 0건 유형(목적 · 심경 · 장문 서사 등) — 읽기 조달 없이 처음부터 집필';

alter table public.source_slot_spec enable row level security;
revoke all on table public.source_slot_spec from public, anon, authenticated;
grant select, insert, update on table public.source_slot_spec to service_role;

create or replace function public.admin_source_slot_spec()
returns setof public.source_slot_spec
language plpgsql stable security definer set search_path = public as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' and not public.is_admin_or_curator() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query select * from public.source_slot_spec order by demand_source, band, item_type;
end $$;

revoke all on function public.admin_source_slot_spec() from public, anon;
grant execute on function public.admin_source_slot_spec() to authenticated, service_role;
