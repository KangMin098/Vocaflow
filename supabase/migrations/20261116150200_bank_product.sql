-- supabase/migrations/20261116150200_bank_product.sql
--
-- 교재 은행 뼈대 ③ — 품목의 구조(K2): 품목 → 단원(한 주) → 꼭지(하루) → 꼭지의 문항 차례.
-- 설계: F1_DESIGN_bank-skeleton.md §3 K2 · _f/A_REDESIGN_supply.md §2-1
--
-- 품목은 고치지 않는다 — 고치면 revision 을 올린 새 행(옛 판은 closed).
-- 「닿는 칸」 은 넣지 않는다(F1 §6-1 — 학습지도가 유형 평균으로 계산한다). 과제 코드는 map_task(공장의 R0~R13 과 다른 열).
-- 쓰는 쪽: 서비스 역할(엮기 스크립트)만. 학습자는 ④ 의 함수로만 읽는다. RLS 켜고 정책 없음.
-- 되돌리기: _rollback_20261116150200_bank_product.sql

create table if not exists public.bank_product (
  id                uuid primary key default gen_random_uuid(),
  kind              text not null default 'type_practice' check (kind in ('type_practice')),
  title             text not null,
  basis             text not null check (basis in ('g1','g2','kice3')),
  map_task          text not null,
  item_types        text[] not null check (cardinality(item_types) between 1 and 4),
  units             smallint not null check (units between 1 and 8),
  lessons_per_unit  smallint not null check (lessons_per_unit between 1 and 7),
  items_per_lesson  smallint not null check (items_per_lesson between 1 and 6),
  lesson_minutes    smallint not null check (lesson_minutes between 1 and 60),
  passage_band      text not null check (passage_band in ('below','in','above')),
  passage_vl_avg    numeric(5,3),
  passage_sent_avg  numeric(5,2),
  method            text not null default 'basic',
  edition           smallint not null default 1,
  revision          smallint not null default 1,
  state             text not null default 'draft' check (state in ('draft','open','closed')),
  spec              jsonb not null default '{}'::jsonb,
  run_id            text not null,
  created_at        timestamptz not null default now(),
  opened_at         timestamptz,
  closed_at         timestamptz
);
create index if not exists bank_product_lookup_idx on public.bank_product(basis, map_task, state);
create index if not exists bank_product_run_idx on public.bank_product(run_id);

create table if not exists public.bank_unit (
  id          uuid primary key default gen_random_uuid(),
  product_id  uuid not null references public.bank_product(id) on delete cascade,
  no          smallint not null check (no >= 1),
  item_type   text not null,
  unique (product_id, no)
);

create table if not exists public.bank_lesson (
  id           uuid primary key default gen_random_uuid(),
  unit_id      uuid not null references public.bank_unit(id) on delete cascade,
  no           smallint not null check (no >= 1),
  est_minutes  smallint not null check (est_minutes between 1 and 60),
  unique (unit_id, no)
);

create table if not exists public.bank_lesson_item (
  lesson_id    uuid not null references public.bank_lesson(id) on delete cascade,
  pos          smallint not null check (pos >= 1),
  item_id      uuid references public.bank_item(item_id),
  item_digest  text check (item_digest is null or item_digest ~ '^[0-9a-f]{64}$'),
  -- 기출 번호표 등 바깥 참조(뒤로) — 뼈대에서는 비워 둔다. 둘 중 하나만.
  external_ref text,
  primary key (lesson_id, pos),
  constraint bank_lesson_item_one_ref check ((item_id is null) <> (external_ref is null))
);
create index if not exists bank_lesson_item_item_idx on public.bank_lesson_item(item_id);

alter table public.bank_product enable row level security;
alter table public.bank_unit enable row level security;
alter table public.bank_lesson enable row level security;
alter table public.bank_lesson_item enable row level security;
revoke all on public.bank_product, public.bank_unit, public.bank_lesson, public.bank_lesson_item from anon, authenticated;

comment on table public.bank_product is '교재 은행의 품목(유형 연습 교재 한 판). 꼬리표 = basis · map_task · item_types · 분량 · passage_band · method · edition. 고치면 새 revision.';
comment on table public.bank_lesson_item is '꼭지의 문항 차례. item_digest = 엮을 때의 판(bank_item_digest).';
