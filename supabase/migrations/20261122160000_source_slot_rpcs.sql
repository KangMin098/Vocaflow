-- supabase/migrations/20261122160000_source_slot_rpcs.sql
-- 작업 S · 원천 자리표(읽기 전용) 관리자 RPC 4종. 더하기만 — 표·행 변경 없음.
-- 띠 = source_ledger_span_band(ruler exam-band-2.1 · span_content_sha256 가 지금 구간과 같을 때 · band_fit in/edge).
-- 쓰인 구간 = bank_item.review_summary.source.span_id 로 참조된 구간.
-- as_type → 공장 유형: 주제 topic · 요지 main_point · 주장 claim · 제목 title · 요약 summary · 빈칸 blank · 함축 implication
--   · 내용 일치 content_match · 어휘 vocab_choice · 어법 grammar_choice · 무관한 문장 irrelevant · 순서 order_choice
--   · 넣기 insert · 장문 이야기 long_reference · 목적 purpose · 심경 mood. 「장문 설명」은 공장 유형이 없어 매핑하지 않는다.

create or replace function public.source_slot_type_of(p_as_type text)
returns text language sql immutable set search_path = public as $$
  select case p_as_type
    when '주제' then 'topic' when '요지' then 'main_point' when '주장' then 'claim'
    when '제목' then 'title' when '요약' then 'summary' when '빈칸' then 'blank'
    when '함축' then 'implication' when '내용 일치' then 'content_match'
    when '어휘' then 'vocab_choice' when '어법' then 'grammar_choice'
    when '무관한 문장' then 'irrelevant' when '순서' then 'order_choice'
    when '넣기' then 'insert' when '장문 이야기' then 'long_reference'
    when '목적' then 'purpose' when '심경' then 'mood' else null end
$$;
revoke all on function public.source_slot_type_of(text) from public, anon;

create or replace function public.admin_source_slot_counts()
returns table(band text, type text, typed_spans int, all_spans int, used_spans int)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin_or_curator() then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
  with used as (
    select distinct (bi.review_summary -> 'source' ->> 'span_id') as sid
    from public.bank_item bi where bi.review_summary -> 'source' ->> 'span_id' is not null
  ), sb as (
    select b.exam_band, public.source_slot_type_of(b.as_type) as t, (u.sid is not null) as is_used
    from public.source_ledger_span_band b
    join public.source_ledger_span s on s.id = b.span_id and s.span_content_sha256 = b.span_content_sha256
    left join used u on u.sid = s.id::text
    where b.ruler_version = 'exam-band-2.1' and b.band_fit in ('in','edge')
  ), bands(band) as (values ('hak1'),('hak2'),('top'),('below')),
  types(type, ord) as (select * from unnest(array['topic','main_point','claim','title','summary','blank','implication',
    'content_match','vocab_choice','grammar_choice','irrelevant','order_choice','insert','long_reference','purpose','mood'])
    with ordinality)
  select bd.band, ty.type,
    (select count(*) from sb where sb.exam_band = bd.band and sb.t = ty.type and not sb.is_used)::int,
    (select count(*) from sb where sb.exam_band = bd.band and not sb.is_used)::int,
    (select count(*) from sb where sb.exam_band = bd.band and sb.t = ty.type and sb.is_used)::int
  from bands bd cross join types ty
  order by array_position(array['hak1','hak2','top','below'], bd.band), ty.ord;
end $$;

create or replace function public.admin_source_slot_spans(p_band text, p_type text, p_limit int default 50)
returns table(span_id uuid, article_id uuid, title text, source text, band_fit text, as_type text,
              level text, quality int, word_count int, used boolean, exclude_reason text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin_or_curator() then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
  select s.id, l.article_id, a.title, a.source, b.band_fit, b.as_type, s.level, s.quality, s.word_count,
    exists (select 1 from public.bank_item bi where bi.review_summary -> 'source' ->> 'span_id' = s.id::text),
    l.exclude_reason
  from public.source_ledger_span_band b
  join public.source_ledger_span s on s.id = b.span_id and s.span_content_sha256 = b.span_content_sha256
  join public.source_ledger l on l.id = s.ledger_id
  join public.library_articles a on a.id = l.article_id
  where b.ruler_version = 'exam-band-2.1' and b.exam_band = p_band
    and (p_band = 'below' or b.band_fit in ('in','edge'))
    and (p_type is null or public.source_slot_type_of(b.as_type) = p_type)
  order by s.quality desc, s.id
  limit least(greatest(coalesce(p_limit, 50), 1), 500);
end $$;

create or replace function public.admin_source_yield()
returns table(source text, articles int, judged int, in_band int, below int, not_used int, unjudged int, exclude_reasons jsonb)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin_or_curator() then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
  with a as (
    select la.id, la.source from public.library_articles la where la.status <> 'archived'
  ), j as (select distinct l.article_id from public.source_ledger l),
  ib as (
    select distinct l.article_id, b.exam_band, b.band_fit
    from public.source_ledger_span_band b
    join public.source_ledger_span s on s.id = b.span_id
    join public.source_ledger l on l.id = s.ledger_id
    where b.ruler_version = 'exam-band-2.1'
  ), ex as (
    select l.article_id, l.exclude_reason from public.source_ledger l where l.decision = 'exclude'
  )
  select a.source,
    count(*)::int,
    count(*) filter (where a.id in (select article_id from j))::int,
    count(*) filter (where a.id in (select article_id from ib where band_fit in ('in','edge')))::int,
    count(*) filter (where a.id in (select article_id from ib where exam_band = 'below'))::int,
    count(*) filter (where a.id in (select article_id from ex))::int,
    count(*) filter (where a.id not in (select article_id from j))::int,
    coalesce((select jsonb_object_agg(r.exclude_reason, r.n) from (
      select ex.exclude_reason, count(distinct ex.article_id) as n from ex
      join a a2 on a2.id = ex.article_id where a2.source = a.source group by ex.exclude_reason) r), '{}'::jsonb)
  from a group by a.source order by count(*) desc;
end $$;

create or replace function public.admin_source_ledger_gaps()
returns table(label text, expected int, loaded int, missing int)
language plpgsql stable security definer set search_path = public as $$
declare v_e int; v_l int;
begin
  if not public.is_admin_or_curator() then raise exception 'forbidden' using errcode = '42501'; end if;
  select count(*), count(*) filter (where exists (select 1 from public.source_ledger l where l.article_id = la.id))
    into v_e, v_l from public.library_articles la where la.source = 'wikinews' and la.status <> 'archived';
  label := '위키뉴스 원장'; expected := v_e; loaded := v_l; missing := v_e - v_l; return next;

  select count(*), count(*) filter (where exists (select 1 from public.source_ledger l where l.article_id = la.id))
    into v_e, v_l from public.library_articles la where la.status <> 'archived';
  label := '전체 원장(비보관 글)'; expected := v_e; loaded := v_l; missing := v_e - v_l; return next;

  select count(*), count(*) filter (where exists (select 1 from public.source_ledger_span_band b
      where b.span_id = s.id and b.ruler_version = 'exam-band-2.1' and b.span_content_sha256 = s.span_content_sha256))
    into v_e, v_l from public.source_ledger_span s where s.passage;
  label := '지문 구간 띠 판정'; expected := v_e; loaded := v_l; missing := v_e - v_l; return next;

  select count(distinct l.article_id), count(distinct l.article_id) filter (where exists (
      select 1 from public.source_ledger_span s join public.source_ledger_span_band b on b.span_id = s.id
      where s.ledger_id = l.id and b.ruler_version = 'exam-band-2.1'))
    into v_e, v_l from public.source_ledger l where l.decision <> 'exclude';
  label := '띠 판정 글(제외 아닌 원장 글)'; expected := v_e; loaded := v_l; missing := v_e - v_l; return next;
end $$;

revoke all on function public.admin_source_slot_counts() from public, anon;
revoke all on function public.admin_source_slot_spans(text, text, int) from public, anon;
revoke all on function public.admin_source_yield() from public, anon;
revoke all on function public.admin_source_ledger_gaps() from public, anon;
grant execute on function public.admin_source_slot_counts() to authenticated;
grant execute on function public.admin_source_slot_spans(text, text, int) to authenticated;
grant execute on function public.admin_source_yield() to authenticated;
grant execute on function public.admin_source_ledger_gaps() to authenticated;
