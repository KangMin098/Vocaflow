-- supabase/migrations/20261123021600_source_span_structure.sql
-- W6 — 원장 구간 × 목표 유형의 구조 요건 판정(자리 규격 structure_req 닫힌 코드 14 · 20261122232000 과 같은 목록).
-- 구간 해시(span_content_sha256)에 묶인다 — 본문이 바뀌면 무효(읽는 쪽이 해시를 견준다).
-- 드레인: scripts/source-genre/attach-genre.mjs --commit(struct-chunk-NN.json) → 판정자 struct-chunk-NN.out.json → structure-import.mjs --run <run> --commit.
-- order-run --import 가 읽어 요건 코드 하나라도 missing 이면 주문 결과 reject_codes 에 structure_missing(이미 닫힌 코드 · 탈락 코드 목록은 안 바꿈).
-- 더하기만(새 표) · RLS 켬 · service_role 만.

create table if not exists public.source_span_structure (
  id uuid primary key default gen_random_uuid(),
  span_id uuid not null references public.source_ledger_span(id) on delete cascade,
  span_content_sha256 text not null check (span_content_sha256 ~ '^[0-9a-f]{64}$'),
  item_type text not null check (item_type in (
    'topic', 'main_point', 'claim', 'title', 'summary', 'blank', 'implication', 'content_match',
    'vocab_choice', 'grammar_choice', 'irrelevant', 'order_choice', 'insert', 'long_reference', 'purpose', 'mood')),
  met text[] not null default '{}',
  missing text[] not null default '{}',
  unsure text[] not null default '{}',
  reason_ko text not null check (length(btrim(reason_ko)) >= 8),
  run_id text not null check (run_id ~ '^[A-Za-z0-9-]{3,64}$'),
  judged_at timestamptz not null default now(),
  unique (span_id, item_type),
  check ((met || missing || unsure) <@ array[
    'first_sentence_cue', 'reference_connective_cue', 'unexplained_metaphor', 'general_statement_slot',
    'referent_chain', 'letter_notice', 'emotion_shift_episode',
    'unique_order_cue', 'single_antecedent_gap', 'no_adjacent_gloss', 'purpose_not_surfaced',
    'single_emotion_cue', 'grammatical_outside_underline', 'no_article_clue'
  ]::text[])
);

alter table public.source_span_structure enable row level security;
revoke all on public.source_span_structure from public, anon, authenticated;
grant select, insert on public.source_span_structure to service_role;
