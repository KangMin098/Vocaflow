-- scripts/vcb/authored-dict/targets.sql — 1차 대상 5,272 낱말(읽기 전용). 뜻·예문 열은 일부러 고르지 않는다.
-- 청크: rn 범위로 자른다(:from ~ :to).
with s as (
  select id from shared_word_sets
  where slug in ('cat-antonym','cat-collocation','cat-facet-500','cat-level-v1-v3','cat-level-v4-v7','cat-level-v8-v10','cat-mnemonic','cat-phrasal','cat-polysemy','cat-pos-verbs','cat-rhyme','cat-synonym','cat-word-family','confusable-pairs-300','facet-ladder-300','cat-uncovered-600','cat-uncovered-v1','cat-uncovered-v2','cat-uncovered-v3','cat-etymology-1500','cat-curriculum-elem','cat-curriculum-high','cat-curriculum-mid','cat-book-pride','cat-chapter-pride-1-3','recycle-pride-1-5','unlock-pride-and-prejudice','cat-day-30','cat-freq-2k','cat-academic-nawl','cat-domain-medical')
    and not is_published
    and (curation_query ? 'c102_unpublished' or curation_query ? 'c8_unpublished')
    and not (curation_query ? 'superseded_by')
), t as (
  select row_number() over (order by d.word) rn, d.word, d.primary_pos, d.pos_set, d.cefr_level, d.v_level
  from shared_dictionary d
  where d.source in ('imported','kice-orphan')
    and d.word in (select sw.word from shared_words sw join s on s.id = sw.set_id)
)
select * from t where rn between :from and :to order by rn;
