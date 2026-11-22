-- supabase/migrations/20261122229000_knowledge_csat_origin_host.sql
--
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
