-- supabase/migrations/20261122220000_knowledge_csat_origins_kind.sql
--
-- 기출 원천 서지(knowledge_csat_origins)에 원천 종류 · 독자 수준 · 공개 여부 열을 더한다(19:10 · 더하기만).
-- 판정자가 서지(제목 · 출판사 · 연도)만 보고 붙인다 — scripts/source-genre/origins-export.mjs → origins-import.mjs(빈 값만 채움).
-- field 는 기존 열을 쓰고 닫힌 값 CHECK 만 더한다(지금 713행 모두 null → 기존 값과 부딪치지 않음 · null 허용).
-- 기존 열 · 값 · 권한은 바꾸지 않는다. 새 열은 모두 null 허용 · 기본값 없음(기존 행을 덮지 않음).

alter table public.knowledge_csat_origins
  add column if not exists source_kind text,
  add column if not exists audience_level text,
  add column if not exists oa_status text,
  add column if not exists kind_run_id text,
  add column if not exists kind_judged_at timestamptz;

alter table public.knowledge_csat_origins
  add constraint knowledge_csat_origins_field_check
    check (field is null or field in ('humanities', 'social', 'natural', 'technology', 'arts', 'life')),
  add constraint knowledge_csat_origins_source_kind_check
    check (source_kind is null or source_kind in ('academic_monograph', 'university_textbook', 'trade_nonfiction', 'journal', 'agency_report', 'web')),
  add constraint knowledge_csat_origins_audience_level_check
    check (audience_level is null or audience_level in ('specialist', 'intro', 'general')),
  add constraint knowledge_csat_origins_oa_status_check
    check (oa_status is null or oa_status in ('oa', 'closed', 'unknown'));

comment on column public.knowledge_csat_origins.source_kind is '원천 종류(서지만 보고 판정): academic_monograph · university_textbook · trade_nonfiction · journal · agency_report · web';
comment on column public.knowledge_csat_origins.audience_level is '독자 수준: specialist · intro · general';
comment on column public.knowledge_csat_origins.oa_status is '공개 여부: oa · closed · unknown';
comment on column public.knowledge_csat_origins.kind_run_id is '종류 판정을 넣은 드레인 run id(origins-import)';
