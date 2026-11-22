-- supabase/migrations/20261122207000_source_span_register.sql
-- 원장 구간의 글 성격(register) 다시 붙이기 — 구간 하나에 판정 하나(GENRE_RULES 의 register 닫힌 값).
-- 구간 해시(span_content_sha256)에 묶인다 — 본문이 바뀌면 그 판정은 무효(읽는 쪽이 해시를 견준다).
-- 드레인: scripts/source-genre/register-export.mjs → 판정자 chunk-NN.out.json → register-import.mjs --commit. RLS 켬 · service_role 만.

create table if not exists public.source_span_register (
  span_id uuid primary key references public.source_ledger_span(id) on delete cascade,
  span_content_sha256 text not null check (span_content_sha256 ~ '^[0-9a-f]{64}$'),
  register text not null check (register in ('academic','essay','news','story','notice')),
  reason_ko text not null check (length(btrim(reason_ko)) > 0),
  run_id text not null check (run_id ~ '^[A-Za-z0-9-]{3,64}$'),
  judged_at timestamptz not null default now()
);

alter table public.source_span_register enable row level security;
revoke all on public.source_span_register from public, anon, authenticated;
grant select, insert on public.source_span_register to service_role;
