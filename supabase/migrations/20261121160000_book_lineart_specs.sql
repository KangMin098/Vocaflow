-- supabase/migrations/20261121160000_book_lineart_specs.sql
-- 작업 L — 읽기 화면 「라인아트 보기」 장면 스펙(도서 · 장 단위 JSON). 이미지 · 영상 파일 없이 스펙만 저장한다.
--   spec 형식 계약: packages/lineart/spec.schema.json (+ validateSpec 교차 규칙). lines[].sentence 는 DB 문장 인덱스
--   (library_chapters_master.sentence_offsets 의 순번)이고, spec.content_hash 는 그 장 본문 sha256 — 본문이 바뀌면 화면이 토글을 숨긴다.
--   읽기: 발행(published) 행만 anon · authenticated. 쓰기: service_role 만(정책 없음 = 거부).
-- 되돌리기: supabase/migrations/_rollback_20261121160000_book_lineart_specs.sql

create table if not exists public.book_lineart_specs (
  id          uuid primary key default gen_random_uuid(),
  book_id     uuid not null references public.library_books(id) on delete cascade,
  chapter_idx integer not null check (chapter_idx >= 1),
  version     integer not null default 1 check (version >= 1),
  status      text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  spec        jsonb not null check (jsonb_typeof(spec) = 'object' and spec->>'version' = '1' and jsonb_typeof(spec->'lines') = 'array'),
  created_at  timestamptz not null default now(),
  unique (book_id, chapter_idx, version)
);

-- 한 장에 발행본은 하나만
create unique index if not exists book_lineart_specs_one_published
  on public.book_lineart_specs (book_id, chapter_idx)
  where status = 'published';

comment on table public.book_lineart_specs is
  '작업 L — 읽기 화면 라인아트 장면 스펙(도서·장). spec 계약 packages/lineart/spec.schema.json. 발행본만 공개 읽기, 쓰기는 service_role.';

alter table public.book_lineart_specs enable row level security;

drop policy if exists book_lineart_specs_read_published on public.book_lineart_specs;
create policy book_lineart_specs_read_published on public.book_lineart_specs
  for select to anon, authenticated
  using (status = 'published');

revoke all on public.book_lineart_specs from anon, authenticated;
grant select on public.book_lineart_specs to anon, authenticated;
grant all on public.book_lineart_specs to service_role;
