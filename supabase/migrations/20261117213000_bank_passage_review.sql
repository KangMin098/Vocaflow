-- supabase/migrations/20261117213000_bank_passage_review.sql
--
-- 교재 은행 — 지문 관문(S34 §1-1 · 사용자 승인). 문항을 만들기 전에, 문항을 쓰는 모델과 다른 모델(Codex)이
-- 지문만 읽고 판정한다: 사실 오류 · 결론이 근거에서 안 나옴 · 앞뒤 충돌 · 깨진 문장 · 문법.
--   pass       교재에 실어도 된다
--   light_fix  가볍게 고치면 된다(무엇을 — fix_note). 이번에는 이 판정의 지문으로 문항을 만들지 않는다(지문을 고치면 원장 대조가 깨진다)
--   reject     탈락(이유 — reasons)
-- 원장의 판정(source_ledger)은 「읽을 만한 재료」 까지이고, 교재에 싣는 판정은 은행이 이 표로 한다.
-- 행은 추가만 한다(같은 지문을 다시 보면 새 행 — 마지막 행이 지금 판정). 지문은 글자의 해시로 묶는다:
--   원장 길의 지문은 구간의 글자(= source_ledger_span.span_content_sha256), 그 밖(준비 글 · 창으로 자른 지문)은 문항 지문의 글자.
-- 기존 표 · 함수는 바꾸지 않는다. 되돌리기: _rollback_20261117213000_bank_passage_review.sql

create table public.bank_passage_review (
  id               uuid primary key default gen_random_uuid(),
  passage_sha256   text not null check (passage_sha256 ~ '^[0-9a-f]{64}$'),
  span_id          uuid references public.source_ledger_span(id) on delete restrict,
  article_id       uuid not null references public.library_articles(id) on delete restrict,
  verdict          text not null check (verdict in ('pass', 'light_fix', 'reject')),
  reasons          jsonb not null default '[]'::jsonb check (jsonb_typeof(reasons) = 'array'),
  fix_note         text,
  checked          jsonb not null default '[]'::jsonb check (jsonb_typeof(checked) = 'array'),
  reviewer_model   text not null check (length(btrim(reviewer_model)) > 0),
  reviewer_session text not null check (length(btrim(reviewer_session)) > 0),
  run_id           text not null check (run_id ~ '^[A-Za-z0-9-]{3,64}$'),
  created_at       timestamptz not null default now(),
  constraint bank_passage_review_once unique (passage_sha256, run_id, reviewer_session),
  constraint bank_passage_review_reason check (verdict = 'pass' or jsonb_array_length(reasons) > 0),
  constraint bank_passage_review_fix check (verdict <> 'light_fix' or length(btrim(coalesce(fix_note, ''))) > 0)
);
create index bank_passage_review_passage_idx on public.bank_passage_review(passage_sha256, created_at desc);
create index bank_passage_review_span_idx on public.bank_passage_review(span_id);
create index bank_passage_review_article_idx on public.bank_passage_review(article_id);

alter table public.bank_passage_review enable row level security;
revoke all on public.bank_passage_review from public, anon, authenticated;
revoke all on public.bank_passage_review from service_role;
grant select, insert on public.bank_passage_review to service_role;

comment on table public.bank_passage_review is
  '교재 은행 지문 관문(S34). 지문만 읽고 pass / light_fix / reject. 추가만 · 지문 글자의 해시로 묶음 · 마지막 행이 지금 판정. 서비스 역할만.';
