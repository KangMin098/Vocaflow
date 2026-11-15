-- apps/web/scripts/csat-difficulty/load-metrics.sql
--
-- S2 SA1 ①~③ 적재(요구 어휘 · 요구 문장 · 관측 난도). 정의: 공유 폴더 _s/difficulty-index.md.
-- Supabase MCP execute_sql 로 실행한다. 재실행 안전(upsert · 같은 입력이면 같은 값). ④ 범주 칸은 건드리지 않는다.
-- 복구: update public.csat_item_difficulty_index set ... 가 아니라 표가 새 것이므로 표 롤백(drop)으로 되돌린다.
with p as (
  select distinct on (item_id) id, item_id, version, required_vocab, units_version
  from public.csat_item_analyses where status = 'published'
  order by item_id, version desc
),
d as (
  select lower(word) w,
         min(coalesce(frequency_rank,
           case frequency_band when 'top1k' then 1000 when 'top2k' then 2000 when 'top3k' then 3000 when 'top5k' then 5000
             when 'top10k' then 10000 when 'top15k' then 15000 when 'top20k' then 20000 when 'top25k' then 25000 when 'rare' then 30000 end)) r
  from public.shared_dictionary group by 1
),
-- 낱말 → 순위(없으면 어미를 한 번 떼어 다시)
look as (select w, r from d where r is not null),
req as (
  select p.item_id, x.w
  from p cross join lateral unnest(p.required_vocab) x0(w0)
  cross join lateral (select lower(regexp_replace(x0.w0, '[^A-Za-z'']', '', 'g')) w) x
  where x.w <> ''
),
req_r as (
  select q.item_id, coalesce(a.r, b.r) r
  from req q left join look a on a.w = q.w
  left join look b on a.w is null and b.w = regexp_replace(q.w, '(es|s|ed|ing|ly)$', '')
),
req_agg as (
  select item_id, count(*) n, count(r) matched,
         percentile_disc(0.8) within group (order by r) filter (where r is not null) p80,
         avg((r > 5000)::int) filter (where r is not null) beyond5k
  from req_r group by 1
),
tok as (
  select p.item_id, t[1] w
  from p join public.csat_items i on i.id = p.item_id
  cross join lateral regexp_matches(lower(i.passage), '[a-z]+(?:''[a-z]+)?', 'g') t
),
tok_r as (
  select t.item_id, coalesce(a.r, b.r) r
  from tok t left join look a on a.w = t.w
  left join look b on a.w is null and b.w = regexp_replace(t.w, '(es|s|ed|ing|ly)$', '')
),
tok_agg as (
  select item_id, count(*) n, count(r) matched,
         percentile_disc(0.95) within group (order by r) filter (where r is not null) cov95
  from tok_r group by 1
),
-- 문장: 같은 판의 단위, 없으면 최신 단위, 그래도 없으면 지문 분할
u as (
  select distinct on (p.item_id) p.item_id, cu.units
  from p join public.csat_item_units cu on cu.item_id = p.item_id
  order by p.item_id, (cu.units_version = p.units_version) desc, cu.units_version desc
),
sent as (
  select u.item_id, 'units'::text src, e->>'text' s
  from u cross join lateral jsonb_array_elements(u.units) e where e->>'kind' = 'sentence'
  union all
  select p.item_id, 'split', s
  from p join public.csat_items i on i.id = p.item_id
  cross join lateral regexp_split_to_table(i.passage, '(?<=[.!?])\s+') s
  where not exists (select 1 from u where u.item_id = p.item_id)
),
sent_m as (
  select item_id, src,
    cardinality(regexp_split_to_array(trim(s), '\s+')) words,
    (select count(*) from regexp_matches(lower(s), '\m(that|which|who|whom|whose|what|when|where|while|whether|if|because|although|though|since|unless|until|once|whereas)\M', 'g')) clauses,
    (select max(cardinality(regexp_split_to_array(trim(seg), '\s+'))) from regexp_split_to_table(s, ',') seg where trim(seg) <> '') maxseg
  from sent where trim(s) <> ''
),
sent_agg as (
  select item_id, min(src) src, count(*) n, avg(words) wmean,
         percentile_cont(0.9) within group (order by words) wp90,
         avg((words >= 30)::int) longshare, sum(clauses)::numeric / count(*) cps, avg(maxseg) modlen
  from sent_m group by 1
),
z as (
  select item_id,
    (wmean - avg(wmean) over ()) / nullif(stddev_pop(wmean) over (), 0)
    + (cps - avg(cps) over ()) / nullif(stddev_pop(cps) over (), 0)
    + (longshare - avg(longshare) over ()) / nullif(stddev_pop(longshare) over (), 0) score
  from sent_agg
),
zl as (select item_id, score, ntile(4) over (order by score) lvl from z),
obs as (
  select p.item_id,
    case when i.official_error_rate is not null then least(1, i.official_error_rate / case when i.official_error_rate > 1 then 100 else 1 end)
         when mr.error_rate is not null then least(1, mr.error_rate / case when mr.error_rate > 1 then 100 else 1 end)
         when rs.correct_rate is not null then 1 - least(1, rs.correct_rate / case when rs.correct_rate > 1 then 100 else 1 end) end rate,
    case when i.official_error_rate is not null then 'official' when mr.error_rate is not null then 'map_rate'
         when rs.correct_rate is not null then 'response_stats' else 'none' end src
  from p join public.csat_items i on i.id = p.item_id
  left join public.csat_map_item_rate mr on mr.exam_id = i.exam_id and mr.no = i.no
  left join public.csat_item_response_stats rs on rs.exam_id = i.exam_id and rs.no = i.no
)
insert into public.csat_item_difficulty_index as t (
  item_id, analysis_id, analysis_version, method_version,
  vocab_req_n, vocab_req_matched, vocab_req_p80, vocab_req_beyond5k, vocab_tokens, vocab_tokens_matched, vocab_cov95_rank, vocab_level,
  sentence_source, sent_n, sent_words_mean, sent_words_p90, sent_long_share, clause_per_sent, modifier_len, sentence_score, sentence_level,
  observed_wrong_rate, observed_source, computed_at)
select p.item_id, p.id, p.version, 'sa1-v1',
  ra.n, ra.matched, ra.p80, round(ra.beyond5k, 4), ta.n, ta.matched, ta.cov95,
  case when greatest(coalesce(ta.cov95, 0), coalesce(ra.p80, 0)) = 0 then null
       when greatest(coalesce(ta.cov95, 0), coalesce(ra.p80, 0)) <= 3000 then 1
       when greatest(coalesce(ta.cov95, 0), coalesce(ra.p80, 0)) <= 5000 then 2
       when greatest(coalesce(ta.cov95, 0), coalesce(ra.p80, 0)) <= 10000 then 3 else 4 end,
  sa.src, sa.n, round(sa.wmean, 2), round(sa.wp90::numeric, 2), round(sa.longshare, 4), round(sa.cps, 3), round(sa.modlen, 2),
  round(zl.score, 4), zl.lvl,
  round(o.rate, 4), o.src, now()
from p
left join req_agg ra on ra.item_id = p.item_id
left join tok_agg ta on ta.item_id = p.item_id
left join sent_agg sa on sa.item_id = p.item_id
left join zl on zl.item_id = p.item_id
left join obs o on o.item_id = p.item_id
on conflict (item_id) do update set
  analysis_id = excluded.analysis_id, analysis_version = excluded.analysis_version, method_version = excluded.method_version,
  vocab_req_n = excluded.vocab_req_n, vocab_req_matched = excluded.vocab_req_matched, vocab_req_p80 = excluded.vocab_req_p80,
  vocab_req_beyond5k = excluded.vocab_req_beyond5k, vocab_tokens = excluded.vocab_tokens, vocab_tokens_matched = excluded.vocab_tokens_matched,
  vocab_cov95_rank = excluded.vocab_cov95_rank, vocab_level = excluded.vocab_level,
  sentence_source = excluded.sentence_source, sent_n = excluded.sent_n, sent_words_mean = excluded.sent_words_mean,
  sent_words_p90 = excluded.sent_words_p90, sent_long_share = excluded.sent_long_share, clause_per_sent = excluded.clause_per_sent,
  modifier_len = excluded.modifier_len, sentence_score = excluded.sentence_score, sentence_level = excluded.sentence_level,
  observed_wrong_rate = excluded.observed_wrong_rate, observed_source = excluded.observed_source, computed_at = excluded.computed_at;
