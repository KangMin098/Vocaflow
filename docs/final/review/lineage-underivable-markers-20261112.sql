-- docs/final/review/lineage-underivable-markers-20261112.sql
-- 계보 「도출 불가」 명시 표식 — 사용자 결정 2026-11-12(R0 Cycle 5 · VG-L2-C1 · VG-L3-C1-01 · R0-CONTENT).
-- NOT APPLIED — Team Lead 승인 후 적용. 값을 지어내지 않는다: 비어 있는 계보 컬럼은 그대로 NULL/[] 로 두고,
-- 「왜 비었는가」를 jsonb lineage 키에 기록한다. 선행: lineage-backfill-20261112.sql(적용 완료).
--
-- 표식 키(모든 변경 행 공통): lineage.underivable_marked = '20261112' → 롤백이 정확히 그 행만 되돌린다.
-- 기대 건수(2026-11-12 read-only 실측):
--   A shared_word_sets.source_run_id 도출 불가      11,311  (공개 10,857 + 비공개 454; curation_query NULL 7 포함)
--   B 블루프린트 세트 source_attributions 도출 불가     49  (공개 · 빈 배열 · curation_query.blueprint 있음 — A 의 부분집합)
--   C library_books.source_fetched_at 도출 불가        363  (published 271 · archived 82 · ready 9 · failed 1; queued 0)
--     · queued 는 표식하지 않는다 — 앞으로 수집할 때 기록되므로 「도출 불가」가 아니다.
--
-- 블루프린트 49 추적 결과(read-only): 생성 기록은 있다 — curation_query.generated_by='lib/vcb/compose/publish.ts' ·
--   blueprint · recipe.population(dictionary 15 · topics 18 · except 4 · exam_items 3 · roots 1 · list 8
--   [kcurr2022_0/1/2 · moel_1.0 · nawl_1.2 · ngsl_1.2×2 · csat-prep-core-2k]). 그러나 단어 목록 태그에는
--   출처·라이선스를 담은 레지스트리 테이블이 없고(shared_dictionary.list_tags 만 존재), dictionary/topics/roots/
--   exam_items 모집단은 내부 사전 파생이라 권리 근거 레코드가 없다. source_attributions 를 채우면 감사가 이를
--   「권리 근거 있음」으로 세므로 채우지 않는다 → 추적됨 0 · 도출 불가 표식 49(추적한 생성 정보는 traced_generation 에 보존).
-- 트리거 영향: shared_word_sets 에는 사용자 트리거 없음. library_books 는 curation_metadata 만 바꾸므로
--   UPDATE OF license/status/title… 트리거 미발동, trg_lb_set_updated_at 만 updated_at 갱신.
--   ※ csat_source_eligibility 는 library_articles 기준이라 도서 updated_at 변화와 무관.

-- ── A: 세트 source_run_id 도출 불가 (배치: 0행이 될 때까지 반복, 기대 합계 11,311) ──
UPDATE shared_word_sets s
SET curation_query = coalesce(s.curation_query, '{}'::jsonb) || jsonb_build_object('lineage',
  coalesce(s.curation_query->'lineage', '{}'::jsonb) || jsonb_build_object(
    'source_run_id_status', 'underivable',
    'source_run_id_reason', 'VCB run(vocab_runs) 이외 생산자(도서·지문 RPC·컴포저·스크립트)가 만든 세트 — 생성 당시 실행 참조를 기록하지 않았고 세트↔실행을 잇는 레코드가 없다',
    'underivable_marked', '20261112',
    'cq_was_null', s.curation_query IS NULL))
WHERE s.id IN (SELECT id FROM shared_word_sets
               WHERE source_run_id IS NULL
                 AND coalesce(curation_query->'lineage'->>'run_ref', '') = ''
                 AND coalesce(curation_query->'lineage'->>'source_run_id_status', '') <> 'underivable'
               ORDER BY id LIMIT 2000);

-- ── B: 블루프린트 세트 source_attributions 도출 불가 (기대 49, A 다음에 실행) ──
UPDATE shared_word_sets s
SET curation_query = jsonb_set(s.curation_query, '{lineage}',
  (s.curation_query->'lineage') || jsonb_build_object(
    'source_attributions_status', 'underivable',
    'source_attributions_reason', '블루프린트 컴포저 세트 — 모집단이 내부 사전/단어 목록 태그이며 목록별 출처·라이선스 레코드가 DB 에 없다',
    'traced_generation', jsonb_build_object(
      'generated_by', s.curation_query->'generated_by',
      'blueprint', s.curation_query->'blueprint',
      'population', s.curation_query->'recipe'->'population')))
WHERE s.is_published
  AND (s.source_attributions IS NULL OR jsonb_typeof(s.source_attributions) <> 'array' OR jsonb_array_length(s.source_attributions) = 0)
  AND s.curation_query ? 'blueprint'
  AND s.curation_query->'lineage'->>'underivable_marked' = '20261112'
  AND NOT (s.curation_query->'lineage' ? 'source_attributions_status');

-- ── C: 도서 source_fetched_at 도출 불가 (기대 363) ──
UPDATE library_books b
SET curation_metadata = coalesce(b.curation_metadata, '{}'::jsonb) || jsonb_build_object('lineage',
  coalesce(b.curation_metadata->'lineage', '{}'::jsonb) || jsonb_build_object(
    'source_fetched_at_status', 'underivable',
    'source_fetched_at_reason', '수집기가 원문 수집 시각을 기록하지 않던 시기의 도서 — 실제 수집 시각 레코드가 없다(개정 근거는 lineage.revision_hash 로 대체 가능)',
    'underivable_marked', '20261112',
    'cm_was_null', b.curation_metadata IS NULL))
WHERE b.source_fetched_at IS NULL
  AND b.status <> 'queued'
  AND coalesce(b.curation_metadata->'lineage'->>'source_fetched_at_status', '') <> 'underivable';

-- ── 검증(적용 후 기대: 11,311 · 공개 10,857 · 49 · 363 · 공개 도서 271) ──
SELECT count(*) total, count(*) FILTER (WHERE is_published) published,
       count(*) FILTER (WHERE curation_query->'lineage' ? 'source_attributions_status') blueprint_attr
FROM shared_word_sets WHERE curation_query->'lineage'->>'underivable_marked' = '20261112';
SELECT status, count(*) FROM library_books WHERE curation_metadata->'lineage'->>'underivable_marked' = '20261112' GROUP BY 1;
-- 값 불변 확인(지어낸 값 0): 표식 행의 source_run_id · source_attributions · source_fetched_at 는 그대로여야 한다.
SELECT count(*) FILTER (WHERE source_run_id IS NOT NULL) must_be_0 FROM shared_word_sets WHERE curation_query->'lineage'->>'underivable_marked' = '20261112';
SELECT count(*) FILTER (WHERE source_fetched_at IS NOT NULL) must_be_0 FROM library_books WHERE curation_metadata->'lineage'->>'underivable_marked' = '20261112';

-- ── 롤백(표식 행만 · 표식 키만 제거, lineage 가 비면 키 삭제, 원래 NULL 이면 NULL 복원) ──
-- UPDATE shared_word_sets SET curation_query = CASE
--     WHEN (curation_query->'lineage'->>'cq_was_null')::boolean
--          AND ((curation_query - 'lineage') = '{}'::jsonb)
--          AND ((curation_query->'lineage') - ARRAY['source_run_id_status','source_run_id_reason','underivable_marked','cq_was_null','source_attributions_status','source_attributions_reason','traced_generation']) = '{}'::jsonb
--       THEN NULL
--     WHEN ((curation_query->'lineage') - ARRAY['source_run_id_status','source_run_id_reason','underivable_marked','cq_was_null','source_attributions_status','source_attributions_reason','traced_generation']) = '{}'::jsonb
--       THEN curation_query - 'lineage'
--     ELSE jsonb_set(curation_query, '{lineage}', (curation_query->'lineage') - ARRAY['source_run_id_status','source_run_id_reason','underivable_marked','cq_was_null','source_attributions_status','source_attributions_reason','traced_generation'])
--   END
--  WHERE curation_query->'lineage'->>'underivable_marked' = '20261112';
-- UPDATE library_books SET curation_metadata = CASE
--     WHEN (curation_metadata->'lineage'->>'cm_was_null')::boolean
--          AND ((curation_metadata - 'lineage') = '{}'::jsonb)
--          AND ((curation_metadata->'lineage') - ARRAY['source_fetched_at_status','source_fetched_at_reason','underivable_marked','cm_was_null']) = '{}'::jsonb
--       THEN NULL
--     WHEN ((curation_metadata->'lineage') - ARRAY['source_fetched_at_status','source_fetched_at_reason','underivable_marked','cm_was_null']) = '{}'::jsonb
--       THEN curation_metadata - 'lineage'
--     ELSE jsonb_set(curation_metadata, '{lineage}', (curation_metadata->'lineage') - ARRAY['source_fetched_at_status','source_fetched_at_reason','underivable_marked','cm_was_null'])
--   END
--  WHERE curation_metadata->'lineage'->>'underivable_marked' = '20261112';
