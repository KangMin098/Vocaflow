-- docs/final/review/lineage-backfill-20261112.sql
-- 계보(lineage) 백필 — 사용자 결정 2026-11-12 ①. 기존 레코드에서만 채운다. NOT APPLIED (Team Lead 승인 후 적용).
-- 원칙: NULL/빈 값만 채운다(비어 있지 않은 값 덮어쓰기 0). 모든 변경 행에 lineage_backfill='20261112' 표식 → 롤백이 정확히 그 행만 되돌린다.
-- 기대 건수(2026-11-12 read-only 실측):
--   A library_book 세트   10,523  (curation_query.book_id → library_books, 전부 published · source/license 있음)
--   B library_article 세트   279  (curation_query.article_id → library_articles, 전부 source/license 있음)
--   C themed 세트(source_book_id)  6 (→ library_books, source/license 있음)
--   D published 도서 revision 271 (curation_metadata.lineage.revision_hash = 장 content_hash 순서 결합 md5, 271권 전 장 해시 있음)
-- 정직하게 도출 불가(손대지 않음):
--   - shared_word_sets.source_run_id: 10,857 전부 NULL 유지(세트↔실행 기록 연결 근거 없음)
--   - source_attributions: themed/csat/middle 등 블루프린트 생성 세트 49개(원천 도서·지문 참조 없음)
--   - library_books.source_fetched_at: 271 NULL 유지(실제 수집 시각 기록 없음 — revision 근거는 D 로 대체)
-- 주의: R0 감사의 도서 revision 정의(source_fetched_at)는 D 를 인정하도록 감사 쿼리 갱신이 필요하다.
-- 트리거: library_books BEFORE UPDATE lb_compute_kr_safe 재계산 — 271권 중 값이 바뀌는 행 0(실측). status 불변이라 publish/requeue 트리거 미발동.

-- ── A: library_book 세트 (배치: 0행이 될 때까지 반복) ──
UPDATE shared_word_sets s
SET source_attributions = jsonb_build_array(jsonb_build_object(
  'kind','library_book','book_id',b.id,'source',b.source,'source_id',b.source_id,'source_url',b.source_url,
  'license',b.license,'rights_basis','library_books.license','derived_from','curation_query.book_id',
  'lineage_backfill','20261112'))
FROM library_books b
WHERE s.id IN (SELECT id FROM shared_word_sets
               WHERE is_published AND category='library_book'
                 AND jsonb_typeof(source_attributions)='array' AND jsonb_array_length(source_attributions)=0
               ORDER BY id LIMIT 2000)
  AND b.id::text = s.curation_query->>'book_id'
  AND coalesce(b.source,'')<>'' AND coalesce(b.license,'')<>''
  AND jsonb_array_length(s.source_attributions)=0;

-- ── B: library_article 세트 ──
UPDATE shared_word_sets s
SET source_attributions = jsonb_build_array(jsonb_build_object(
  'kind','library_article','article_id',a.id,'source',a.source,'source_id',a.source_id,'source_url',a.source_url,
  'license',a.license,'license_class',a.license_class,'content_hash',a.content_hash,
  'rights_basis','library_articles.license','derived_from','curation_query.article_id',
  'lineage_backfill','20261112'))
FROM library_articles a
WHERE s.is_published AND s.category='library_article'
  AND jsonb_typeof(s.source_attributions)='array' AND jsonb_array_length(s.source_attributions)=0
  AND a.id::text = s.curation_query->>'article_id'
  AND coalesce(a.source,'')<>'' AND coalesce(a.license,'')<>'';

-- ── C: themed 세트(source_book_id 있는 것만) ──
UPDATE shared_word_sets s
SET source_attributions = jsonb_build_array(jsonb_build_object(
  'kind','library_book','book_id',b.id,'source',b.source,'source_id',b.source_id,'source_url',b.source_url,
  'license',b.license,'rights_basis','library_books.license','derived_from','curation_query.source_book_id',
  'lineage_backfill','20261112'))
FROM library_books b
WHERE s.is_published AND s.category NOT IN ('library_book','library_article')
  AND jsonb_typeof(s.source_attributions)='array' AND jsonb_array_length(s.source_attributions)=0
  AND b.id::text = s.curation_query->>'source_book_id'
  AND coalesce(b.source,'')<>'' AND coalesce(b.license,'')<>'';

-- ── D: 도서 revision (source_fetched_at NULL 인 published 도서) ──
UPDATE library_books b
SET curation_metadata = coalesce(b.curation_metadata,'{}'::jsonb) || jsonb_build_object('lineage', jsonb_build_object(
  'revision_hash', h.rev, 'chapter_count', h.n,
  'derived_from','md5(library_chapters_master.content_hash ORDER BY chapter_idx)',
  'lineage_backfill','20261112'))
FROM (SELECT library_book_id, md5(string_agg(content_hash, '|' ORDER BY chapter_idx)) rev, count(*) n
      FROM library_chapters_master GROUP BY 1
      HAVING bool_and(coalesce(content_hash,'')<>'')) h
WHERE h.library_book_id = b.id
  AND b.status='published' AND b.source_fetched_at IS NULL
  AND NOT (coalesce(b.curation_metadata,'{}'::jsonb) ? 'lineage');

-- ── 검증(적용 후 기대: 10,523 / 279 / 6 / 271) ──
SELECT source_attributions->0->>'kind' kind, category, count(*) FROM shared_word_sets
 WHERE source_attributions @> '[{"lineage_backfill":"20261112"}]' GROUP BY 1,2;
SELECT count(*) FROM library_books WHERE curation_metadata->'lineage'->>'lineage_backfill'='20261112';

-- ── 롤백(표식 행만 원상태 '[]' / lineage 키 제거) ──
-- UPDATE shared_word_sets SET source_attributions='[]'::jsonb
--  WHERE jsonb_array_length(source_attributions)=1 AND source_attributions @> '[{"lineage_backfill":"20261112"}]';
-- 도서(2026-11-12 검토 F4 수정): 백필이 만든 4키(revision_hash·chapter_count·derived_from·lineage_backfill)만,
--   현재 값이 백필 값과 같을 때만 제거한다 — 후속 lineage-underivable-markers 의 키(source_fetched_at_status 등)는
--   보존. 남은 lineage 가 비면 lineage 키를 지운다. 순서 무관(표식 롤백 전·후 모두 안전).
--   한계: 백필 전 curation_metadata 가 NULL 이었는지는 기록되지 않아 '{}' 로 남을 수 있다(의미 동일).
-- UPDATE library_books b SET curation_metadata = CASE
--     WHEN ((b.curation_metadata->'lineage') - ARRAY['revision_hash','chapter_count','derived_from','lineage_backfill']) = '{}'::jsonb
--       THEN b.curation_metadata - 'lineage'
--     ELSE jsonb_set(b.curation_metadata, '{lineage}',
--            (b.curation_metadata->'lineage') - ARRAY['revision_hash','chapter_count','derived_from','lineage_backfill'])
--   END
--   FROM (SELECT library_book_id, md5(string_agg(content_hash, '|' ORDER BY chapter_idx)) rev, count(*) n
--           FROM library_chapters_master GROUP BY 1) h
--  WHERE h.library_book_id = b.id
--    AND b.curation_metadata->'lineage'->>'lineage_backfill' = '20261112'
--    AND b.curation_metadata->'lineage'->>'derived_from' = 'md5(library_chapters_master.content_hash ORDER BY chapter_idx)'
--    AND b.curation_metadata->'lineage'->>'revision_hash' = h.rev
--    AND (b.curation_metadata->'lineage'->>'chapter_count')::int = h.n;
