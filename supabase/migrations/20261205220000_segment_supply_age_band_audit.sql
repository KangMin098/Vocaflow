-- supabase/migrations/20261205220000_segment_supply_age_band_audit.sql
-- 구간 설계 지시함 ②-1·②-2·③-1·③-6·③-7·④-1·④-2·⑦-4 — 새 컬럼·새 표·새 함수만 더한다.
-- 바꾸지 않는 것: shared_dictionary.v_level · book_v_level/article_v_level 계산식 · vocaflow_levels 기존 컬럼 ·
--                 shared_word_sets.ladder_step(작성자가 정하는 7단 사다리 — 계산값이 아니라서 새 컬럼을 쓴다).
-- 영향(실측 2026-12-05):
--   shared_word_sets 16,042행에 set_v_level·set_v_min·set_v_max 채움(shared_words 112만 행 집계 · 읽기) + age_band(NULL)
--   library_books 414 · library_articles 95,600 · pd_comic_issues 969 에 age_band(NULL) — 기본값 없는 NULL 컬럼이라 재작성 없음
--   pd_comic_issues 에 lexical_coverage·readable_from_v·comfortable_from_v(NULL) + 기존 트리거 함수 재사용
--   shared_dictionary 에 kid_safe(NULL)
--   새 표 dictionary_exam_frequency(기출 3,714편에서 채움) · audit_logs(행 0)
--   새 함수 compute_word_set_levels · curriculum_supply · log_audit
-- 복구: 파일 끝.

-- ══ ②-1·②-2 단어장 칸 ══════════════════════════════════════════
alter table public.shared_word_sets
  add column if not exists set_v_level smallint,
  add column if not exists set_v_min smallint,
  add column if not exists set_v_max smallint,
  add column if not exists age_band text;
alter table public.shared_word_sets drop constraint if exists shared_word_sets_age_band_check;
alter table public.shared_word_sets add constraint shared_word_sets_age_band_check
  check (age_band is null or age_band in ('kids','teen','all','adult'));
comment on column public.shared_word_sets.set_v_level is '소속 단어 shared_words.v_level 의 75% 지점(percentile_disc 0.75) — 이 칸에 서면 묶음의 3/4 이 칸 안. ladder_step(작성 사다리)과 다른 값';
comment on column public.shared_word_sets.age_band is '연령 적합성 kids·teen·all·adult. NULL = 미판정';

create or replace function public.compute_word_set_levels(p_set_id uuid)
returns void language sql security definer set search_path to 'public' as $$
  update shared_word_sets s set
    set_v_level = a.p75, set_v_min = a.vmin, set_v_max = a.vmax
  from (select percentile_disc(0.75) within group (order by v_level)::smallint p75,
               min(v_level)::smallint vmin, max(v_level)::smallint vmax
          from shared_words where set_id = p_set_id and v_level is not null) a
  where s.id = p_set_id;
$$;
revoke all on function public.compute_word_set_levels(uuid) from public, anon, authenticated;

-- 발행·재발행 때 다시 계산(is_published 가 true 로 바뀌는 UPDATE·INSERT)
create or replace function public.trg_word_set_levels_on_publish()
returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  if new.is_published and (tg_op = 'INSERT' or old.is_published is distinct from true) then
    select percentile_disc(0.75) within group (order by v_level)::smallint, min(v_level)::smallint, max(v_level)::smallint
      into new.set_v_level, new.set_v_min, new.set_v_max
      from shared_words where set_id = new.id and v_level is not null;
  end if;
  return new;
end $$;
drop trigger if exists trg_word_set_levels_on_publish on public.shared_word_sets;
create trigger trg_word_set_levels_on_publish
  before insert or update of is_published on public.shared_word_sets
  for each row execute function public.trg_word_set_levels_on_publish();

-- 백필(한 번 집계)
update public.shared_word_sets s set set_v_level = a.p75, set_v_min = a.vmin, set_v_max = a.vmax
from (select set_id, percentile_disc(0.75) within group (order by v_level)::smallint p75,
             min(v_level)::smallint vmin, max(v_level)::smallint vmax
        from public.shared_words where v_level is not null group by set_id) a
where s.id = a.set_id;

-- ══ ③-7 자산 연령대 · ③-6 만화 읽히는 칸 ═══════════════════════════
alter table public.library_books add column if not exists age_band text;
alter table public.library_articles add column if not exists age_band text;
alter table public.pd_comic_issues
  add column if not exists age_band text,
  add column if not exists lexical_coverage jsonb,
  add column if not exists readable_from_v smallint,
  add column if not exists comfortable_from_v smallint;
alter table public.library_books drop constraint if exists library_books_age_band_check;
alter table public.library_books add constraint library_books_age_band_check check (age_band is null or age_band in ('kids','teen','all','adult')) not valid;
alter table public.library_articles drop constraint if exists library_articles_age_band_check;
alter table public.library_articles add constraint library_articles_age_band_check check (age_band is null or age_band in ('kids','teen','all','adult')) not valid;
alter table public.pd_comic_issues drop constraint if exists pd_comic_issues_age_band_check;
alter table public.pd_comic_issues add constraint pd_comic_issues_age_band_check check (age_band is null or age_band in ('kids','teen','all','adult')) not valid;
-- not valid: 모든 행이 NULL 이라 위반이 없지만 95,600행 검증 스캔을 피한다(새 행·갱신 행은 검사된다)
drop trigger if exists trg_comics_readable_from_v on public.pd_comic_issues;
create trigger trg_comics_readable_from_v
  before insert or update of lexical_coverage on public.pd_comic_issues
  for each row execute function public.trg_set_readable_from_v();

-- ══ ④-2 kid_safe ═══════════════════════════════════════════════
alter table public.shared_dictionary add column if not exists kid_safe boolean;
comment on column public.shared_dictionary.kid_safe is '어린이 구간에 보여도 되는 낱말인가. NULL = 미판정';

-- ══ ④-1 기출 출현 빈도 ══════════════════════════════════════════
create table if not exists public.dictionary_exam_frequency (
  word        text     not null,
  grade       smallint not null,
  kind        text     not null,
  occurrences integer  not null,
  exams       integer  not null,
  primary key (word, grade, kind)
);
comment on table public.dictionary_exam_frequency is 'csat_items.passage 토큰(소문자 · 사전 표제어로 환원) × 시험 학년·종류별 출현 수(occurrences)와 출현 시험 수(exams). 재계산은 이 마이그레이션의 INSERT 를 다시 돌린다';
alter table public.dictionary_exam_frequency enable row level security;
drop policy if exists def_read on public.dictionary_exam_frequency;
create policy def_read on public.dictionary_exam_frequency for select to anon, authenticated using (true);
revoke all on public.dictionary_exam_frequency from anon, authenticated;
grant select on public.dictionary_exam_frequency to anon, authenticated;

insert into public.dictionary_exam_frequency (word, grade, kind, occurrences, exams)
with tok as (
  select e.id exam_id, e.grade::smallint grade, e.kind, lower(t) w
  from public.csat_items i join public.csat_exams e on e.id = i.exam_id,
       regexp_split_to_table(i.passage, '[^A-Za-z''-]+') t
  where i.passage is not null and length(t) > 1
), uw as (select distinct w from tok),
res as (
  select uw.w, coalesce(
    (select d.word from public.shared_dictionary d where d.word = uw.w and coalesce(d.archived,false) = false limit 1),
    (select d2.word from unnest(public.en_inflection_bases(uw.w)) c(c)
       join public.shared_dictionary d2 on d2.word = c.c and coalesce(d2.archived,false) = false
      order by d2.frequency_rank nulls last limit 1)) hw
  from uw
)
select r.hw, t.grade, t.kind, count(*), count(distinct t.exam_id)
from tok t join res r on r.w = t.w
where r.hw is not null
group by 1, 2, 3
on conflict (word, grade, kind) do update set occurrences = excluded.occurrences, exams = excluded.exams;

-- ══ ③-1 칸별 공급 ═══════════════════════════════════════════════
-- 칸 = 읽히는 칸(도서·글·만화 · 만화는 없으면 v_level), 단어장 = set_v_level, 교재 문항 = 출처 글의 읽히는 칸.
-- published = 학습자에게 열린 수, candidates = 아직 안 열렸지만 진행 중인 수(archived·failed·rejected 제외).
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
    select set_v_level, 'word_set', coalesce(is_published,false) from shared_word_sets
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
grant execute on function public.curriculum_supply() to anon, authenticated;

-- ══ ⑦-4 열람 기록 ══════════════════════════════════════════════
create table if not exists public.audit_logs (
  id             bigint generated always as identity primary key,
  actor_id       uuid not null,
  action         text not null,
  target_user_id uuid,
  target_table   text,
  detail         jsonb not null default '{}'::jsonb,
  created_at     timestamptz not null default now(),
  constraint audit_logs_action_format check (action ~ '^[a-z][a-z0-9_.]{1,63}$')
);
comment on table public.audit_logs is '학습자 개인 기록·동의 기록 열람 로그. 쓰기는 log_audit() 만, 읽기는 admin. 수정·삭제 권한 없음';
create index if not exists audit_logs_target on public.audit_logs (target_user_id, created_at desc);
alter table public.audit_logs enable row level security;
drop policy if exists audit_logs_admin_read on public.audit_logs;
create policy audit_logs_admin_read on public.audit_logs for select to authenticated using (public.is_admin());
revoke all on public.audit_logs from public, anon, authenticated;
grant select on public.audit_logs to authenticated;

create or replace function public.log_audit(p_action text, p_target_user uuid, p_target_table text, p_detail jsonb default '{}'::jsonb)
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if auth.uid() is null then raise exception 'log_audit: 로그인 필요' using errcode = '42501'; end if;
  insert into audit_logs (actor_id, action, target_user_id, target_table, detail)
  values (auth.uid(), p_action, p_target_user, p_target_table, coalesce(p_detail, '{}'::jsonb));
end $$;
revoke all on function public.log_audit(text, uuid, text, jsonb) from public, anon;
grant execute on function public.log_audit(text, uuid, text, jsonb) to authenticated;

-- ─── 복구(새 객체만 지운다 · audit_logs·dictionary_exam_frequency 의 쌓인 행도 사라지므로 별도 확인) ───
-- drop function if exists public.log_audit(text,uuid,text,jsonb);
-- drop table if exists public.audit_logs;
-- drop function if exists public.curriculum_supply();
-- drop table if exists public.dictionary_exam_frequency;
-- alter table public.shared_dictionary drop column if exists kid_safe;
-- drop trigger if exists trg_comics_readable_from_v on public.pd_comic_issues;
-- alter table public.pd_comic_issues drop column if exists age_band, drop column if exists lexical_coverage,
--   drop column if exists readable_from_v, drop column if exists comfortable_from_v;
-- alter table public.library_articles drop column if exists age_band;
-- alter table public.library_books drop column if exists age_band;
-- drop trigger if exists trg_word_set_levels_on_publish on public.shared_word_sets;
-- drop function if exists public.trg_word_set_levels_on_publish();
-- drop function if exists public.compute_word_set_levels(uuid);
-- alter table public.shared_word_sets drop column if exists set_v_level, drop column if exists set_v_min,
--   drop column if exists set_v_max, drop column if exists age_band;
