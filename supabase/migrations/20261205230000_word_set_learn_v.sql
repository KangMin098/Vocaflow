-- supabase/migrations/20261205230000_word_set_learn_v.sql
-- 2차 판정 §0-2-3 — 단어장 「배울 칸」 = 소속 단어 v_level 의 가운데값(P50).
-- set_v_level(P75)은 그대로 둔다(V9 이상 85%로 몰림). 칸별 단어 수 set_v_hist 를 함께 저장해
-- 화면이 「내 칸보다 높은 단어 %」(새 단어 비율)를 계산한다.
-- 실측(2026-12-05, 읽기): P75 → V9 9,449 · V10 4,447 · V11 503 (V9+ 85%) / P50 → V9 8,648 · V10 375 · V11 54 (V9+ 57.6%).
--   P50 분포: V1 25 · V2 18 · V3 18 · V4 14 · V5 103 · V6 401 · V7 1,993 · V8 4,119 · V9 8,648 · V10 375 · V11 54.
-- 영향: shared_word_sets 컬럼 2개 추가 + 약 15,768행 UPDATE(shared_words 112만 행 집계 · 읽기) ·
--       trg_word_set_levels_on_publish 함수 교체(같은 트리거가 새 컬럼도 채운다) · curriculum_supply() 의 단어장 줄을 set_learn_v 로.
-- 복구: 파일 끝.

set statement_timeout = '600s';

alter table public.shared_word_sets
  add column if not exists set_learn_v smallint,
  add column if not exists set_v_hist jsonb;
comment on column public.shared_word_sets.set_learn_v is '배울 칸 — 소속 단어 shared_words.v_level 가운데값(P50). 학습자 화면·추천·공급 지도는 이 값을 쓴다(set_v_level=P75 는 참고)';
comment on column public.shared_word_sets.set_v_hist is '칸별 단어 수 {"0":n,…,"11":n} — 내 칸보다 높은 단어 비율 계산용';

create or replace function public.trg_word_set_levels_on_publish()
returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  if new.is_published and (tg_op = 'INSERT' or old.is_published is distinct from true) then
    select percentile_disc(0.75) within group (order by v_level)::smallint,
           percentile_disc(0.5)  within group (order by v_level)::smallint,
           min(v_level)::smallint, max(v_level)::smallint
      into new.set_v_level, new.set_learn_v, new.set_v_min, new.set_v_max
      from shared_words where set_id = new.id and v_level is not null;
    select jsonb_object_agg(v_level::text, n) into new.set_v_hist
      from (select v_level, count(*) n from shared_words
             where set_id = new.id and v_level is not null group by v_level) h;
  end if;
  return new;
end $$;

create or replace function public.compute_word_set_levels(p_set_id uuid)
returns void language sql security definer set search_path to 'public' as $$
  update shared_word_sets s set
    set_v_level = a.p75, set_learn_v = a.p50, set_v_min = a.vmin, set_v_max = a.vmax, set_v_hist = a.hist
  from (select percentile_disc(0.75) within group (order by v_level)::smallint p75,
               percentile_disc(0.5)  within group (order by v_level)::smallint p50,
               min(v_level)::smallint vmin, max(v_level)::smallint vmax,
               (select jsonb_object_agg(v_level::text, n) from (select v_level, count(*) n from shared_words
                  where set_id = p_set_id and v_level is not null group by v_level) h) hist
          from shared_words where set_id = p_set_id and v_level is not null) a
  where s.id = p_set_id;
$$;
revoke all on function public.compute_word_set_levels(uuid) from public, anon, authenticated;

-- 백필 — 칸별 수를 한 번 집계하고, 가운데값은 누적이 절반 이상이 되는 첫 칸(percentile_disc 0.5 와 같다)
with h as (
  select set_id, v_level, count(*) n from public.shared_words where v_level is not null group by set_id, v_level
), agg as (
  select set_id, jsonb_object_agg(v_level::text, n) hist from h group by set_id
), p50 as (
  select h.set_id, min(h.v_level) p50 from (
    select set_id, v_level, sum(n) over (partition by set_id order by v_level) cum, sum(n) over (partition by set_id) tot
    from h) h
  where h.cum >= h.tot * 0.5 group by h.set_id
)
update public.shared_word_sets s set set_learn_v = p50.p50::smallint, set_v_hist = agg.hist
from agg join p50 using (set_id)
where s.id = agg.set_id;

-- 공급 지도의 단어장 줄 = 배울 칸
create or replace function public.curriculum_supply()
returns table(level smallint, asset text, published bigint, candidates bigint)
language sql stable security definer set search_path to 'public' as $$
  with src as (
    select readable_from_v lv, 'book'::text a, (status = 'published') pub from library_books
      where status not in ('archived','failed')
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
  cross join (values ('book'),('article'),('word_set'),('comic'),('bank_item')) x(a)
  left join src on src.lv = l.level and src.a = x.a
  group by 1, 2 order by 1, 2;
$$;

-- 복구:
-- (1) curriculum_supply 의 단어장 줄을 set_v_level 로 되돌린다(20261205220000 원문 재실행)
-- (2) 트리거 함수·compute_word_set_levels 를 20261205220000 원문으로 되돌린다
-- (3) alter table public.shared_word_sets drop column if exists set_learn_v, drop column if exists set_v_hist;
