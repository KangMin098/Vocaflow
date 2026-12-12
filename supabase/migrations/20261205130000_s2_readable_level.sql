-- supabase/migrations/20261205130000_s2_readable_level.sql
-- S2 A1·A2: 「읽히는 칸」(단어의 95%를 아는 첫 칸)·「편한 칸」(98%) 을 책·글에 더한다.
-- 새 컬럼·함수만 더한다. book_v_level / article_v_level 계산식, shared_dictionary.v_level 은 건드리지 않는다.
-- 정의: 칸 g 의 커버리지 = 사전 v_level 이 g 이하인 토큰 / 사전 v_level 이 있는 전체 토큰 (compute_book_coverage 와 동일, g = 1..10, V11 은 분모에만).

-- 1) 순수 판정 함수 — lexical_coverage({"1":27.3,...,"10":98.3}) 에서 threshold 이상이 되는 첫 칸. 없으면 NULL.
create or replace function public.readable_from_cov(p_cov jsonb, p_threshold numeric)
returns smallint
language sql
immutable
parallel safe
set search_path to 'public'
as $$
  select min(g)::smallint
  from generate_series(1, 10) g
  where p_cov ? g::text and (p_cov ->> g::text)::numeric >= p_threshold
$$;

-- 2) 컬럼 (NULL 허용 추가 — 테이블 재작성 없음. library_articles 는 총 1.3GB 라 GENERATED 컬럼을 쓰지 않는다)
alter table public.library_books
  add column if not exists readable_from_v smallint,
  add column if not exists comfortable_from_v smallint;
alter table public.library_articles
  add column if not exists lexical_coverage jsonb,
  add column if not exists readable_from_v smallint,
  add column if not exists comfortable_from_v smallint;

comment on column public.library_books.readable_from_v is '단어의 95%를 아는 첫 칸(읽히는 칸) — lexical_coverage 에서 트리거가 채운다. NULL = 커버리지 없음 또는 V10 에서도 95% 미만';
comment on column public.library_books.comfortable_from_v is '단어의 98%를 아는 첫 칸(편한 칸)';
comment on column public.library_articles.lexical_coverage is '칸별 누적 커버리지 {"1":..,"10":..} — library_books.lexical_coverage 와 같은 정의';
comment on column public.library_articles.readable_from_v is '단어의 95%를 아는 첫 칸(읽히는 칸)';
comment on column public.library_articles.comfortable_from_v is '단어의 98%를 아는 첫 칸(편한 칸)';

-- 3) 트리거 — lexical_coverage 가 바뀔 때만 두 컬럼을 다시 계산한다(그 밖의 UPDATE 는 영향 없음)
create or replace function public.trg_set_readable_from_v()
returns trigger
language plpgsql
set search_path to 'public'
as $$
begin
  new.readable_from_v := public.readable_from_cov(new.lexical_coverage, 95);
  new.comfortable_from_v := public.readable_from_cov(new.lexical_coverage, 98);
  return new;
end $$;

drop trigger if exists trg_books_readable_from_v on public.library_books;
create trigger trg_books_readable_from_v
  before insert or update of lexical_coverage on public.library_books
  for each row execute function public.trg_set_readable_from_v();

drop trigger if exists trg_articles_readable_from_v on public.library_articles;
create trigger trg_articles_readable_from_v
  before insert or update of lexical_coverage on public.library_articles
  for each row execute function public.trg_set_readable_from_v();

-- 4) 도서 백필 — 커버리지가 있는 책 340권(2026-12-05 실측). SET 목록에 컬럼이 있으면 값이 같아도 트리거가 돈다.
update public.library_books set lexical_coverage = lexical_coverage where lexical_coverage is not null;

-- 5) 글 커버리지 — 단어 목록(표면형+빈도)에서 계산. 읽기 전용(쓰지 않는다). Node 백필 스크립트도 이 함수를 쓴다.
create or replace function public.article_coverage_from_words(p_words text[], p_freqs integer[])
returns jsonb
language sql
stable
set search_path to 'public'
as $$
  with w as (
    select lower(trim(x)) as word, f::numeric as f
    from unnest(p_words, p_freqs) as u(x, f)
  ),
  r as (
    select w.f, coalesce(
      (select d.v_level from shared_dictionary d
        where d.word = w.word and d.v_level is not null and d.classified_by is not null
          and d.meaning_ko is not null and length(d.meaning_ko) > 0),
      (select id2.v_level from unnest(en_inflection_bases(w.word)) cand(c)
         join shared_dictionary id2 on id2.word = cand.c
        where id2.v_level is not null and id2.classified_by is not null
          and id2.meaning_ko is not null and length(id2.meaning_ko) > 0
          and en_negation_preserved(w.word, id2.word)
          and coalesce(id2.word_register, 'standard') <> 'abbreviation'
        order by id2.frequency_rank nulls last, length(id2.word) desc, id2.word
        limit 1)
    ) as v
    from w
  ),
  h as (select v, sum(f) as n from r where v is not null group by v),
  t as (select sum(n) as total from h)
  select jsonb_object_agg(g::text,
           round(100.0 * coalesce((select sum(n) from h where h.v <= g), 0) / t.total, 1))
  from t cross join generate_series(1, 10) g
  where t.total > 0
$$;

-- 6) 글 한 편 — library_article_vocabularies 행으로 계산해 lexical_coverage 를 쓴다(행이 없거나 해결된 토큰이 없으면 아무것도 안 한다)
create or replace function public.compute_article_coverage(p_article_id uuid)
returns boolean
language plpgsql
security definer
set search_path to 'public'
as $$
declare v_cov jsonb;
begin
  select public.article_coverage_from_words(array_agg(word), array_agg(frequency_in_article))
    into v_cov
  from library_article_vocabularies
  where library_article_id = p_article_id and frequency_in_article > 0;
  if v_cov is null then return false; end if;
  update library_articles set lexical_coverage = v_cov where id = p_article_id;
  return true;
end $$;

-- 7) 배치 — 이어 돌기: lexical_coverage IS NULL 인 글만, id 커서(p_after) 이후부터. 끊겨도 같은 인자로 다시 부르면 이어진다.
--    상태는 published 먼저, 그다음 ready (호출자가 p_status 로 순서를 정한다). 어휘 행이 없는 글은 건너뛴다(skipped).
create or replace function public.compute_article_coverage_batch(
  p_status text, p_after uuid default null, p_limit integer default 200)
returns table(last_id uuid, processed integer, skipped integer)
language plpgsql
security definer
set search_path to 'public'
set statement_timeout to '120000'
as $$
declare r record; v_last uuid; v_ok integer := 0; v_skip integer := 0;
begin
  for r in
    select a.id from library_articles a
    where a.status = p_status and a.lexical_coverage is null
      and (p_after is null or a.id > p_after)
      and exists (select 1 from library_article_vocabularies v where v.library_article_id = a.id)
    order by a.id limit greatest(p_limit, 1)
  loop
    if public.compute_article_coverage(r.id) then v_ok := v_ok + 1; else v_skip := v_skip + 1; end if;
    v_last := r.id;
  end loop;
  last_id := v_last; processed := v_ok; skipped := v_skip;
  return next;
end $$;

-- 글 쪽 함수는 서비스·어드민 전용 (쓰기)
revoke all on function public.compute_article_coverage(uuid) from public, anon, authenticated;
revoke all on function public.compute_article_coverage_batch(text, uuid, integer) from public, anon, authenticated;
