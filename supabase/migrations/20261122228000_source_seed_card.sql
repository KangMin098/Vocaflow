-- supabase/migrations/20261122228000_source_seed_card.sql
--
-- 씨앗 원천 · 씨앗 카드(SOURCE_DESIGN_demand-first 맨 위 ★ 19:25 · ★★ 19:28).
--   ★  이용 허락 길(P6)은 없다 — 권리 B(NC · ND) · C(저작권) 원천은 재작업 길(P4′ · 주문 종류 seed_rewrite)로만:
--      원문에서 주제 · 핵심 개념어 · 논지 뼈대(주장 → 근거 → 사례의 종류)만 씨앗 카드로 뽑고, 집필자는 카드와 자리 규격만 보고 새 글을 쓴다.
--   ★★ 씨앗 원천은 권리가 아니라 기출 원천과의 가까움(closeness 0~5)으로 고른다.
-- 지킬 것(표 꼴로 막는다): **원문 문장 칸이 없다**(본문 · 인용 · 발췌 열 없음) · 개념어 · 뼈대 칸은 짧은 길이 상한 · 원문 본문은 DB 에 두지 않는다.
-- 더하기만(새 표 둘 · 새 함수) + 맨 아래 [CHECK 교체] 한 부분(source_slot_order.kind 에 seed_rewrite 를 더함 — 기존 값은 그대로).

-- 1) 씨앗 원천 — 서지만(본문 없음). from_origin_id = 이 원천을 고른 근거가 된 기출 출처(knowledge_csat_origins.passage_sha256).
create table if not exists public.source_seed_origin (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(title) between 1 and 500),
  authors text[] not null default '{}',
  publisher text check (publisher is null or length(publisher) between 1 and 300),
  year int check (year is null or year between 1500 and 2100),
  series text check (series is null or length(series) between 1 and 300),
  source_url text check (source_url is null or source_url ~ '^https?://'),
  field text check (field is null or field in ('humanities', 'social', 'natural', 'technology', 'arts', 'life')),
  source_kind text check (source_kind is null or source_kind in ('academic_monograph', 'university_textbook', 'trade_nonfiction', 'journal', 'agency_report', 'web')),
  audience_level text check (audience_level is null or audience_level in ('specialist', 'intro', 'general')),
  -- 가까움의 차례(★★): 1 = 기출 출처로 확인된 책의 다른 장 · 2 = 같은 저자 · 출판사 · 총서 · 3 = 같은 갈래 교양 에세이 · 해설 · 4 = 열린 학술서 · 논문 · Wikipedia
  closeness_tier smallint check (closeness_tier is null or closeness_tier between 1 and 4),
  closeness smallint not null check (closeness between 0 and 5),
  -- 정당한 접근만(불법 공유 · 무단 전문 사본 금지): 출판사 미리보기 · 저자 공개 · 열린 접근 · 없음(사용자가 넣어 줄 책 목록으로)
  public_scope text not null check (public_scope in ('publisher_preview', 'author_open', 'open_access', 'none')),
  rights_bundle text not null check (rights_bundle in ('A', 'B', 'C')),
  from_origin_id text references public.knowledge_csat_origins(passage_sha256),
  basis text check (basis is null or length(basis) between 1 and 500),
  picked_by text check (picked_by is null or length(picked_by) between 1 and 100),
  created_at timestamptz not null default now()
);
create index if not exists source_seed_origin_closeness_idx on public.source_seed_origin(closeness desc);

-- 2) 씨앗 카드 — 주제 · 개념어 · 논지 뼈대 · 주소만. 원문 문장 칸 없음.
-- thesis_skeleton = [{ "role": "claim"|"evidence"|"example"|"counter"|"conclusion", "kind": 짧은 종류 이름(≤ 80자 · 원문 문장 금지) }] · 1~8 칸.
create or replace function public.source_seed_skeleton_valid(p jsonb)
returns boolean language sql immutable set search_path = public as $$
  select jsonb_typeof(p) = 'array' and jsonb_array_length(p) between 1 and 8 and not exists (
    select 1 from jsonb_array_elements(p) e
     where jsonb_typeof(e) <> 'object'
        or (select count(*) from jsonb_object_keys(e)) <> 2
        or coalesce(e ->> 'role', '') not in ('claim', 'evidence', 'example', 'counter', 'conclusion')
        or length(coalesce(e ->> 'kind', '')) not between 1 and 80
  )
$$;
revoke all on function public.source_seed_skeleton_valid(jsonb) from public, anon;

create or replace function public.source_seed_terms_valid(p text[])
returns boolean language sql immutable set search_path = public as $$
  select cardinality(p) between 1 and 20 and not exists (select 1 from unnest(p) t where length(t) not between 1 and 40)
$$;
revoke all on function public.source_seed_terms_valid(text[]) from public, anon;

create table if not exists public.source_seed_card (
  id uuid primary key default gen_random_uuid(),
  origin_ref uuid not null references public.source_seed_origin(id),
  source_url text check (source_url is null or source_url ~ '^https?://'),
  rights_bundle text not null check (rights_bundle in ('A', 'B', 'C')),
  topic text not null check (length(topic) between 1 and 120),
  key_terms text[] not null check (public.source_seed_terms_valid(key_terms)),
  thesis_skeleton jsonb not null check (public.source_seed_skeleton_valid(thesis_skeleton)),
  mode text check (mode is null or mode in ('argument', 'exposition', 'narrative', 'practical', 'biography', 'chart')),
  register text check (register is null or register in ('academic', 'essay', 'news', 'story', 'notice')),
  field text check (field is null or field in ('humanities', 'social', 'natural', 'technology', 'arts', 'life')),
  closeness smallint not null check (closeness between 0 and 5),
  picked_by text check (picked_by is null or length(picked_by) between 1 and 100),
  created_at timestamptz not null default now()
);
create index if not exists source_seed_card_origin_idx on public.source_seed_card(origin_ref);
create index if not exists source_seed_card_closeness_idx on public.source_seed_card(closeness desc);

comment on table public.source_seed_origin is '씨앗 원천 서지(본문 없음) — 가까움(closeness 0~5) 차례로 고른다 · 설계 ★★';
comment on table public.source_seed_card is '씨앗 카드 — 주제 · 핵심 개념어 · 논지 뼈대 · 주소만(원문 문장 칸 없음) · 재작업 주문(seed_rewrite)의 입력 · 설계 ★';

alter table public.source_seed_origin enable row level security;
alter table public.source_seed_card enable row level security;
revoke all on table public.source_seed_origin from public, anon, authenticated;
revoke all on table public.source_seed_card from public, anon, authenticated;
grant select, insert, update on table public.source_seed_origin to service_role;
grant select, insert, update on table public.source_seed_card to service_role;

-- 관리자 읽기 — 카드 + 원천 서지(가까움 큰 것부터).
create or replace function public.admin_source_seed_cards()
returns table(card_id uuid, topic text, key_terms text[], thesis_skeleton jsonb, mode text, register text, field text, closeness smallint,
              rights_bundle text, source_url text, picked_by text, created_at timestamptz,
              origin_id uuid, origin_title text, origin_publisher text, origin_year int, origin_kind text, origin_closeness smallint, public_scope text)
language plpgsql stable security definer set search_path = public as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' and not public.is_admin_or_curator() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
  select c.id, c.topic, c.key_terms, c.thesis_skeleton, c.mode, c.register, c.field, c.closeness,
         c.rights_bundle, c.source_url, c.picked_by, c.created_at,
         o.id, o.title, o.publisher, o.year, o.source_kind, o.closeness, o.public_scope
    from public.source_seed_card c join public.source_seed_origin o on o.id = c.origin_ref
   order by c.closeness desc, c.created_at desc;
end $$;
revoke all on function public.admin_source_seed_cards() from public, anon;
grant execute on function public.admin_source_seed_cards() to authenticated, service_role;

-- ───────────────────────────────────────────────────────────────────────────────
-- [CHECK 교체] source_slot_order.kind 에 seed_rewrite(재작업 · P4′)를 더한다.
--   지금 CHECK = kind in ('read','write') — permission 은 처음부터 목록에 없었다(뺄 것 없음).
--   2026-11-22 조회: 기존 행 read 1 · write 18 · permission 0 → 새 목록에서 모두 통과.
--   같은 이름의 CHECK 를 지우고 새 목록으로 다시 건다(기존 두 값 그대로 + seed_rewrite).
alter table public.source_slot_order drop constraint if exists source_slot_order_kind_check;
alter table public.source_slot_order add constraint source_slot_order_kind_check
  check (kind in ('read', 'write', 'seed_rewrite'));

-- [route 교체] 226000 은 P1~P6 으로 이미 적용됨 → 19:25 결정(P6 이용 허락 없앰 · P4R 재작업 더함). 기존 결과 행은 P2 하나뿐이라 모두 통과.
alter table public.source_slot_order_result drop constraint if exists source_slot_order_result_route_check;
alter table public.source_slot_order_result add constraint source_slot_order_result_route_check
  check (route in ('P1', 'P2', 'P3', 'P4', 'P4R', 'P5'));

-- ───────────────────────────────────────────────────────────────────────────────
-- [CHECK 교체] source_slot_order_result.route — P6(이용 허락)을 빼고 P4R(재작업 · 씨앗 카드 → 새 집필 · 설계 ★ P4′)을 더한다(11-22 19:25 사용자 결정).
--   2026-11-22 조회: 기존 행 P2 1 · P6 0 → 새 목록에서 모두 통과.
alter table public.source_slot_order_result drop constraint if exists source_slot_order_result_route_check;
alter table public.source_slot_order_result add constraint source_slot_order_result_route_check
  check (route in ('P1', 'P2', 'P3', 'P4', 'P4R', 'P5'));
comment on table public.source_slot_order_result is '주문 한 바퀴의 결과 — 넣은 수 · 통과 수 · 탈락 까닭(닫힌 코드) · 비용 · 걸린 시간 · 조달 길 P1~P5 · P4R(재작업) · P6 없음';

-- ───────────────────────────────────────────────────────────────────────────────
-- 기출 출처 증거 주소의 호스트 갈래(19:40) — knowledge_csat_origins.evidence 배열의 주소마다 한 행(곁 표 · 원래 표는 건드리지 않음).
--   official_preview       출판사 · 공식 미리보기 · 발췌(pageplace · Google Books · 출판사 excerpt · Wiley 발췌 · OUP · Springer · Cambridge · TED …)
--   author_or_institution  대학 저장소 · 저자 페이지 · PMC · World Bank · UN · 공개 잡지
--   unofficial_copy        studylib · dokumen.pub · pdfcoffee · fliphtml5 · scribd 사본 · 출처 불분명 PDF — 씨앗 읽기에 쓰지 않는다(설계 ★★ 읽는 길)
--   metadata_only          서지 · 목록 · 서평만(본문 없음)
-- 붙이는 길: scripts/source-genre/origin-host-class.mjs(호스트 규칙 · rule 열에 맞은 규칙 이름 · 재실행 안전 · 기존 행 안 덮음).
create table if not exists public.knowledge_csat_origin_host (
  passage_sha256 text not null references public.knowledge_csat_origins(passage_sha256),
  evidence_index int not null check (evidence_index >= 0),
  url text not null check (url ~ '^https?://'),
  host text not null check (length(host) between 1 and 253),
  evidence_kind text,
  host_class text not null check (host_class in ('official_preview', 'author_or_institution', 'unofficial_copy', 'metadata_only')),
  rule text not null check (length(rule) between 1 and 100),
  run_id text,
  classified_at timestamptz not null default now(),
  primary key (passage_sha256, evidence_index)
);
create index if not exists knowledge_csat_origin_host_class_idx on public.knowledge_csat_origin_host(host_class);
comment on table public.knowledge_csat_origin_host is '기출 출처 증거 주소의 호스트 갈래(official_preview · author_or_institution · unofficial_copy · metadata_only) — origin-host-class.mjs';
alter table public.knowledge_csat_origin_host enable row level security;
revoke all on table public.knowledge_csat_origin_host from public, anon, authenticated;
grant select, insert, update on table public.knowledge_csat_origin_host to service_role;
