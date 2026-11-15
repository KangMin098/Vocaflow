-- supabase/migrations/20261115110000_csat_dx_option_trap_family.sql
--
-- S3 H11 — 오답 함정 표준 계열(19). 자유 문구 trap_key 525종을 표준 계열로 통일한다.
-- 새 표 하나만 추가한다. 기존 csat_dx_option_trap(분류 원본)은 지우지도 고치지도 않는다.
-- 선지마다 서로 다른 모델 세 판정자의 값과 다수값(family · 셋이 다 다르면 null · agreement = none)을 둔다.
-- 정의 · 경계 규칙: 공유 폴더 _s/trap-families.md. 적재: apps/web/scripts/csat-traps/import.mts. 서버 전용.
--
-- 복구(롤백) SQL:
--   drop table if exists public.csat_dx_option_trap_family;

create table if not exists public.csat_dx_option_trap_family (
  item_id          text not null,
  option_no        smallint not null check (option_no between 1 and 5),
  analysis_version integer not null,
  trap_key         text not null,                 -- 판정 때의 옛 문구(원본 표 값의 사본)
  family           text,                          -- 다수값(2명 이상 일치) · 없으면 null
  agreement        text not null check (agreement in ('3of3', '2of3', 'none')),
  judge_a          text not null,
  judge_b          text not null,
  judge_c          text not null,
  taxonomy_rev     text not null default 'trap-families-1',
  loaded_at        timestamptz not null default now(),
  primary key (item_id, option_no)
);

comment on table public.csat_dx_option_trap_family is
  'S3 H11 오답 함정 표준 계열(19) — 서로 다른 모델 세 판정의 다수값. 기존 csat_dx_option_trap 은 그대로. 정의 _s/trap-families.md. 서버 전용.';

alter table public.csat_dx_option_trap_family enable row level security;
revoke all on public.csat_dx_option_trap_family from anon, authenticated;
