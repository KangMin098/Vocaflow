-- supabase/migrations/20261205260000_readable_method.sql
-- 그림책의 자(검수 판정 2026-12-05 「그림책의 자 · 발행 · /start」 A-1~3·6). **승인 대기 — 적용하지 않음.**
-- 1) library_books / library_articles 에 readable_method · new_words_at_readable 열(NULL 허용 추가 — 재작성 없음)
-- 2) compute_book_readable_picture(p_book_id) — 그림책 읽히는 칸 계산(읽기 전용 · 값을 돌려줄 뿐 쓰지 않는다)
-- 3) dictionary_kid_core.source 에 'hand_picked' 허용 + picture_book_audit 행을 hand_picked 로 표시(지우지 않음)
-- 정의 정본: apps/web/src/lib/library/readable-level.ts pictureBookReadableFromV. 규칙: docs/V_LEVEL_KR_BASELINES.md §그림책의 자.
-- 저장값(readable_from_v) 갱신은 이 파일에 없다 — 상식 점검표 통과 + 백업 뒤 별도 승인.

-- 1) 열
alter table public.library_books
  add column if not exists readable_method text,
  add column if not exists new_words_at_readable integer;
alter table public.library_articles
  add column if not exists readable_method text,
  add column if not exists new_words_at_readable integer;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'library_books_readable_method_check') then
    alter table public.library_books add constraint library_books_readable_method_check
      check (readable_method is null or readable_method in ('coverage95', 'picture_book'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'library_articles_readable_method_check') then
    alter table public.library_articles add constraint library_articles_readable_method_check
      check (readable_method is null or readable_method in ('coverage95', 'picture_book')) not valid;
  end if;
end $$;

comment on column public.library_books.readable_method is 'readable_from_v 를 잰 자 — coverage95(95% 커버리지) | picture_book(그림책의 자). NULL = 기존 값(coverage95 와 같음)';
comment on column public.library_books.new_words_at_readable is '읽히는 칸에서 모르는 낱말 종류 수(그림책: ≤5 · 전부 명사·의성어)';
comment on column public.library_articles.readable_method is 'library_books.readable_method 와 같은 정의';
comment on column public.library_articles.new_words_at_readable is 'library_books.new_words_at_readable 와 같은 정의';

-- 2) 그림책 읽히는 칸 — 가장 낮은 칸 g(0..11): ① 명사·의성어 제외 토큰 커버리지 ≥ 95
--    ② v_level > g 인 표제어 종류 ≤ 5 이고 전부 명사·의성어. 품사 = shared_dictionary.primary_pos
--    ('noun' | 'interjection' = 명사·의성어, NULL·그 밖 = 명사 아님). 칸이 없으면 v = NULL.
create or replace function public.compute_book_readable_picture(p_book_id uuid)
returns table(v smallint, new_words integer, non_noun_cov numeric)
language sql
stable
security definer
set search_path to 'public'
as $$
  with t as (
    select v.lemma,
           sum(v.frequency_in_book)::numeric as f,
           min(sd.v_level) as vl,
           bool_and(coalesce(sd.primary_pos, '') in ('noun', 'interjection')) as is_noun
    from library_book_vocabularies v
    join shared_dictionary sd on sd.word = v.lemma
    where v.library_book_id = p_book_id
      and v.lemma is not null and sd.v_level is not null and v.frequency_in_book > 0
    group by v.lemma
  ),
  g as (
    select gg,
           coalesce(100.0 * sum(f) filter (where not is_noun and vl <= gg)
                    / nullif(sum(f) filter (where not is_noun), 0), 100) as cov,
           count(*) filter (where vl > gg) as unk,
           count(*) filter (where vl > gg and not is_noun) as unk_non_noun
    from t cross join generate_series(0, 11) gg
    group by gg
  )
  select gg::smallint, unk::integer, round(cov, 1)
  from g
  where cov >= 95 and unk <= 5 and unk_non_noun = 0
  order by gg
  limit 1
$$;

revoke all on function public.compute_book_readable_picture(uuid) from public, anon, authenticated;

-- 3) dictionary_kid_core — 책에서 손으로 고른 행은 hand_picked 로 표시(계산에서 뺀다 · 지우지 않는다)
alter table public.dictionary_kid_core drop constraint if exists dictionary_kid_core_source_check;
alter table public.dictionary_kid_core add constraint dictionary_kid_core_source_check
  check (source = any (array['v0_fill_report', 'picture_book_audit', 'hand_picked',
                             'dispersion_corpus', 'dolch', 'fry', 'aoa']));
-- 영향: 2026-12-05 실측 113행
update public.dictionary_kid_core set source = 'hand_picked' where source = 'picture_book_audit';

-- 되돌리기:
--   update public.dictionary_kid_core set source = 'picture_book_audit' where source = 'hand_picked';
--   (제약은 hand_picked 를 포함한 채 두어도 무해)
--   drop function if exists public.compute_book_readable_picture(uuid);
--   alter table public.library_books drop constraint if exists library_books_readable_method_check,
--     drop column if exists readable_method, drop column if exists new_words_at_readable;
--   alter table public.library_articles drop constraint if exists library_articles_readable_method_check,
--     drop column if exists readable_method, drop column if exists new_words_at_readable;
