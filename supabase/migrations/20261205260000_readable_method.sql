-- supabase/migrations/20261205260000_readable_method.sql
-- 함께 읽는 칸(검수 판정 2026-12-05 17:35 「자를 더 구부리지 않는다」 2). **승인 대기 — 적용하지 않음.**
-- 판정 A 의 「그림책의 자」(명사 제외·5종 허용 · readable_method)는 폐기됐다. 이 파일은 그것을 대신한다.
-- 1) library_books.read_along_from_v · new_words_at_read_along 열(NULL 허용 추가 — 재작성 없음 · 그림책만 채움)
-- 2) compute_book_read_along(p_book_id) — 커버리지 ≥ 85%(초안값)가 되는 가장 낮은 칸 + 그 칸의 모르는 낱말 종류 수
-- 3) 그림책(출처 storyweaver/book_dash/gdl 또는 is_picture_book · word_count < 600)에 값 채우기
-- 4) curriculum_supply() 에 자산 'book_read_along' 줄 추가(나머지 정의는 2026-12-05 pg_get_functiondef 그대로)
-- 5) dictionary_kid_core.source 에 'hand_picked' 허용 + picture_book_audit 행을 hand_picked 로 표시(지우지 않음)
-- 정의 정본: apps/web/src/lib/library/readable-level.ts readAlongFromV · READ_ALONG_THRESHOLD(초안 85).
-- 규칙: docs/V_LEVEL_KR_BASELINES.md §함께 읽는 칸. readable_from_v(혼자 읽기 · 95%)는 바꾸지 않는다.

-- 1) 열
alter table public.library_books
  add column if not exists read_along_from_v smallint,
  add column if not exists new_words_at_read_along smallint;

comment on column public.library_books.read_along_from_v is
  '함께 읽는 칸 — lexical_coverage 가 85%(초안값) 이상이 되는 가장 낮은 칸. 그림책(600낱말 미만)만 채움, 그 밖 NULL';
comment on column public.library_books.new_words_at_read_along is
  'read_along_from_v 칸에서 모르는 낱말 종류 수(v_level > 칸인 표제어 수). 그림책만 채움';

-- 2) 계산(읽기 전용 — 값을 돌려줄 뿐 쓰지 않는다)
--    칸 = lexical_coverage {"1".."10"} 에서 값 ≥ 85 인 가장 낮은 칸(readable_from_cov 와 같은 방식, 문턱만 85)
--    새 낱말 = library_book_vocabularies ⋈ shared_dictionary 에서 v_level > 칸 인 표제어 종류 수
create or replace function public.compute_book_read_along(p_book_id uuid)
returns table(v smallint, new_words smallint)
language sql
stable
security definer
set search_path to 'public'
as $$
  with lv as (
    select (
      select g::smallint
      from library_books b, generate_series(1, 10) g
      where b.id = p_book_id
        and (b.lexical_coverage ->> g::text) ~ '^[0-9.]+$'
        and (b.lexical_coverage ->> g::text)::numeric >= 85
      order by g
      limit 1
    ) as v
  )
  select lv.v,
         case when lv.v is null then null else (
           select count(*)::smallint from (
             select v2.lemma
             from library_book_vocabularies v2
             join shared_dictionary sd on sd.word = v2.lemma
             where v2.library_book_id = p_book_id
               and v2.lemma is not null and sd.v_level is not null and v2.frequency_in_book > 0
             group by v2.lemma
             having min(sd.v_level) > lv.v
           ) u
         ) end
  from lv
$$;

revoke all on function public.compute_book_read_along(uuid) from public, anon, authenticated;

-- 3) 그림책만 채운다
update public.library_books b
set read_along_from_v = r.v,
    new_words_at_read_along = r.new_words
from public.library_books p
cross join lateral public.compute_book_read_along(p.id) r
where b.id = p.id
  and (p.source in ('storyweaver', 'book_dash', 'gdl') or p.is_picture_book = true)
  and p.word_count > 0 and p.word_count < 600;

-- 4) curriculum_supply — 'book_read_along' 줄 추가(그 밖은 그대로)
create or replace function public.curriculum_supply()
 returns table(level smallint, asset text, published bigint, candidates bigint)
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  with src as (
    select readable_from_v lv, 'book'::text a, (status = 'published') pub from library_books
      where status not in ('archived','failed')
    union all
    select read_along_from_v, 'book_read_along', (status = 'published') from library_books
      where status not in ('archived','failed') and read_along_from_v is not null
    union all
    select readable_from_v, 'article', (status = 'published') from library_articles
      where status in ('published','ready') and readable_from_v is not null
    union all
    select set_learn_v, 'word_set', coalesce(is_published,false) from shared_word_sets
    union all
    select coalesce(readable_from_v, v_level)::smallint, 'comic', (status = 'published') from pd_comic_issues
      where status not in ('archived')
    union all
    select a.readable_from_v, 'bank_item', (b.state = 'admitted') from bank_item b
      join library_articles a on a.id = b.source_article_id
      where b.state <> 'rejected'
  )
  select l.level::smallint, x.a, count(src.lv) filter (where src.pub), count(src.lv) filter (where not src.pub)
  from generate_series(0, 11) l(level)
  cross join (values ('book'),('book_read_along'),('article'),('word_set'),('comic'),('bank_item')) x(a)
  left join src on src.lv = l.level and src.a = x.a
  group by 1, 2 order by 1, 2;
$function$;

-- 5) dictionary_kid_core — 책에서 손으로 고른 행은 hand_picked 로 표시(계산에서 뺀다 · 지우지 않는다)
alter table public.dictionary_kid_core drop constraint if exists dictionary_kid_core_source_check;
alter table public.dictionary_kid_core add constraint dictionary_kid_core_source_check
  check (source = any (array['v0_fill_report', 'picture_book_audit', 'hand_picked',
                             'dispersion_corpus', 'dolch', 'fry', 'aoa']));
-- 영향: 2026-12-05 실측 113행
update public.dictionary_kid_core set source = 'hand_picked' where source = 'picture_book_audit';

-- 되돌리기:
--   update public.dictionary_kid_core set source = 'picture_book_audit' where source = 'hand_picked';
--   (제약은 hand_picked 를 포함한 채 두어도 무해)
--   curriculum_supply(): 4) 에서 'book_read_along' 의 union 블록과 values 항목을 뺀 정의로 다시 create or replace
--   drop function if exists public.compute_book_read_along(uuid);
--   alter table public.library_books drop column if exists read_along_from_v, drop column if exists new_words_at_read_along;
