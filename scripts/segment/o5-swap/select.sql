-- scripts/segment/o5-swap/select.sql
-- O5 FAIL csat_korean original texts with 1-3 blocking word types, ordered by id.
-- part-a = rows 1-25, part-b = 26-50, part-c = 51-74.
with base as (
  select a.id, a.title, a.content_hash, (a.composed_spec->>'target_v_level')::int as t, a.readable_from_v as rv
  from library_articles a
  where a.source = 'original' and a.status = 'ready'
    and coalesce(a.composed_spec->>'track','csat_korean') = 'csat_korean'
    and a.composed_spec->>'target_v_level' is not null
    and a.readable_from_v - (a.composed_spec->>'target_v_level')::int > 1
), blk as (
  select b.id, v.word, max(coverage_calc_v(d.word, d.v_level, d.cefrj_wordlist_band)) as rung
  from base b
  join library_article_vocabularies v on v.library_article_id = b.id
  join shared_dictionary d on d.word = v.word
  where coverage_calc_v(d.word, d.v_level, d.cefrj_wordlist_band) > b.t + 1
  group by b.id, v.word
)
select row_number() over (order by b.id) as n, b.id, b.title, b.content_hash, b.t, b.rv,
       string_agg(k.word || '(' || k.rung || ')', ', ' order by k.word) as blockers
from base b join blk k on k.id = b.id
group by b.id, b.title, b.content_hash, b.t, b.rv
having count(*) between 1 and 3
order by b.id;
