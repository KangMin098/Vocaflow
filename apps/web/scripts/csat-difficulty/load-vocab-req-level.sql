-- apps/web/scripts/csat-difficulty/load-vocab-req-level.sql
--
-- 요구 어휘 수준(B 정의 · 공유 폴더 _s/vocab-level-definition.md)을 csat_item_difficulty_index 의 vocab_req_level* 열에 계산한다.
-- Supabase MCP execute_sql 로 실행. 재실행 안전(같은 입력이면 같은 값). 기존 vocab_level 은 건드리지 않는다.
--
-- 대응 방법(A 가 정한 것 — _s/difficulty-index.md §1b):
--  · 표제어가 사전에 그대로 있으면 그 순위. 없으면 낱말로 쪼개 굴절 후보(-s · -es · -ies · -ed · -ied · -ing · -ly · -er · -est · 겹자음)를 찾고,
--    구(여러 낱말)는 구성 낱말 중 가장 드문 순위를 쓴다.
--  · 사전에 있지만 빈도 순위가 없는 낱말은 그 낱말 V-Level 의 중앙 순위로 대체한다(순위 있는 표제어에서 구한 값 · 아래 배열).
--  · 고유명사(대문자 시작 + 사전에 없음) · 숫자가 든 항목은 제외. 낱말 3개 미만 또는 미대응 30% 초과는 null.
with p as (
  select distinct on (item_id) item_id, version, required_vocab
  from public.csat_item_analyses where status = 'published' order by item_id, version desc
),
d as (
  select lower(word) w,
    min(coalesce(frequency_rank,
      case frequency_band when 'top1k' then 1000 when 'top2k' then 2000 when 'top3k' then 3000 when 'top5k' then 5000
        when 'top10k' then 10000 when 'top15k' then 15000 when 'top20k' then 20000 when 'top25k' then 25000 when 'rare' then 30000 end,
      (array[378,1230,2368,1986,2601,4207,5944,7500,11500,20008,20500])[v_level])) r
  from public.shared_dictionary group by 1
),
e as (
  select p.item_id, x.ord, trim(x.w0) raw, replace(lower(trim(x.w0)), '’', '''') lw
  from p cross join lateral unnest(p.required_vocab) with ordinality x(w0, ord)
  where trim(x.w0) <> '' and x.w0 !~ '[0-9]'
),
whole as (select e.*, d.r wr, (d.w is not null) wk from e left join d on d.w = e.lw),
part as (
  select w.item_id, w.ord, t.tok
  from whole w cross join lateral regexp_split_to_table(w.lw, '[^a-z'']+') t(tok)
  where not w.wk and t.tok <> ''
),
cand as (
  select pt.item_id, pt.ord, pt.tok, c.f
  from part pt cross join lateral (values (pt.tok),
    (regexp_replace(pt.tok, 'ies$', 'y')), (regexp_replace(pt.tok, 'ied$', 'y')), (regexp_replace(pt.tok, 'es$', '')), (regexp_replace(pt.tok, 's$', '')),
    (regexp_replace(pt.tok, 'ed$', '')), (regexp_replace(pt.tok, 'd$', '')), (regexp_replace(pt.tok, '(.)\1ed$', '\1')),
    (regexp_replace(pt.tok, 'ing$', '')), (regexp_replace(pt.tok, 'ing$', 'e')), (regexp_replace(pt.tok, '(.)\1ing$', '\1')),
    (regexp_replace(pt.tok, 'ly$', '')), (regexp_replace(pt.tok, 'ily$', 'y')), (regexp_replace(pt.tok, 'er$', '')), (regexp_replace(pt.tok, 'est$', '')),
    (regexp_replace(pt.tok, '''s$', ''))) c(f)
),
tokr as (select c.item_id, c.ord, c.tok, min(d.r) r, bool_or(d.w is not null) known from cand c left join d on d.w = c.f group by 1, 2, 3),
partr as (select item_id, ord, max(r) r, bool_or(known) known from tokr group by 1, 2),
r as (
  select w.item_id, w.raw, coalesce(w.wr, pr.r) rnk, (w.wk or coalesce(pr.known, false)) known
  from whole w left join partr pr on pr.item_id = w.item_id and pr.ord = w.ord
),
f as (select * from r where not (raw ~ '^[A-Z]' and not known)),
agg as (
  select item_id, count(*) n, avg((rnk is null)::int) unmatched,
    percentile_disc(0.8) within group (order by rnk) filter (where rnk is not null) p80,
    avg((rnk > 5000)::int) filter (where rnk is not null) b5k
  from f group by 1
)
update public.csat_item_difficulty_index t set
  vocab_req_level_n = coalesce(a.n, 0),
  vocab_req_level_unmatched = round(a.unmatched, 4),
  vocab_req_level_p80 = a.p80,
  vocab_req_level_beyond5k = round(a.b5k, 4),
  vocab_req_level = case when a.n is null or a.n < 3 or a.unmatched > 0.30 or a.p80 is null then null
    when a.p80 <= 2000 then 1 when a.p80 <= 5000 then 2 when a.p80 <= 10000 then 3 else 4 end
from p left join agg a on a.item_id = p.item_id
where t.item_id = p.item_id and t.analysis_version = p.version;
