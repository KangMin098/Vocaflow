-- supabase/migrations/20261115060000_csat_item_difficulty_index.sql
--
-- S2 SA1 — 문항 난도 지표(트랙 A 소유 · 트랙 B 읽기만). 정의 · 산식: 공유 폴더 _s/difficulty-index.md.
-- 새 표 하나만 추가한다(기존 표 · 열 · 행 변경 없음). 값은 별도 적재 SQL(같은 이름의 .load 주석)로 채운다.
-- 서버 전용: 오답률 · 선택률 숫자는 학습자에게 보내지 않는다 → anon/authenticated 권한 없음, RLS 켜고 정책 없음.
--
-- 복구(롤백) SQL:
--   drop table if exists public.csat_item_difficulty_index;

create table if not exists public.csat_item_difficulty_index (
  item_id               text primary key references public.csat_items(id),
  analysis_id           uuid not null references public.csat_item_analyses(id),
  analysis_version      integer not null,
  method_version        text not null,
  -- ① 요구 어휘
  vocab_req_n           integer,
  vocab_req_matched     integer,
  vocab_req_p80         integer,
  vocab_req_beyond5k    numeric(5,4),
  vocab_tokens          integer,
  vocab_tokens_matched  integer,
  vocab_cov95_rank      integer,
  vocab_level           smallint check (vocab_level between 1 and 4),
  -- ② 요구 문장
  sentence_source       text check (sentence_source in ('units','split')),
  sent_n                integer,
  sent_words_mean       numeric(6,2),
  sent_words_p90        numeric(6,2),
  sent_long_share       numeric(5,4),
  clause_per_sent       numeric(6,3),
  modifier_len          numeric(6,2),
  sentence_score        numeric(8,4),
  sentence_level        smallint check (sentence_level between 1 and 4),
  -- ③ 관측 난도
  observed_wrong_rate   numeric(5,4) check (observed_wrong_rate between 0 and 1),
  observed_source       text not null default 'none' check (observed_source in ('official','map_rate','response_stats','none')),
  -- ④ 난도 요인 표준 범주
  driver_categories     text[],
  drivers_mapped        jsonb,
  computed_at           timestamptz not null default now()
);

comment on table public.csat_item_difficulty_index is
  'S2 SA1 문항 난도 지표(트랙 A). 정의 _s/difficulty-index.md. 서버 전용 — 오답률 숫자 화면 표시 금지.';

alter table public.csat_item_difficulty_index enable row level security;
revoke all on public.csat_item_difficulty_index from anon, authenticated;
