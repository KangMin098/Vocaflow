-- docs/final/review/lineage-rebind-20261112.sql
-- 계보 재결속 실행(lineage rebind run) — R0 Cycle 6 · VG-L2-C1 · VG-L3-C1-01 · 사용자 결정 2026-11-12 「계보 기록하며 재발행」.
-- NOT APPLIED — Team Lead 승인 후 적용. 설명: lineage-rebind-20261112.md
--
-- 원칙: 세트 id·단어 내용은 그대로 둔다. 「지금」 생산자 선택 함수(select_book_chapter_vocab / select_article_vocab)를
--   다시 돌려 현재 세트의 단어 목록(sort_order 순 word 열)과 **정확히 같을 때만** 이 트랜잭션의 실행 참조를 기록한다.
--   다르면 결속하지 않고 lineage.rebind_check='mismatch' 로 남긴다(underivable 표식 유지 → 감사는 documented_gap 그대로).
--   run_ref = 'lineage_rebind:<set_id>:tx<txid>:<UTC>' — 생성 당시 run 이 아니라 「오늘 재선택·대조한 실행」임을 이름에 드러낸다.
-- 대상: is_published 세트 중 underivable_marked='20261112' 이고 run_ref 없음. c102_unpublished 세트는 is_published=false 라 자동 제외.
-- 트리거: shared_word_sets 는 UPDATE OF is_published 트리거뿐 → curation_query 갱신에 미발동.
--
-- 기대 건수(2026-11-12 read-only 실측, 12 청크 대조 — 적용 시 재계산되므로 차이는 그 사이 데이터 변화):
--   R1 도서 챕터 세트 9,522(290권): 일치 5,515 · 불일치 4,000 · 선택 결과에 챕터 없음 7 → 결속 5,515 · mismatch 4,007 (이 실측은 cap 을 무시한 전체 선택과 비교 — cap 있는 360 세트는 적용 SQL 이 cap 으로 잘라 비교하므로 결속 수가 최대 +360 늘 수 있다)
--   R2 지문 세트 279: 일치 106 · 불일치 119 · 선택 결과 0행 54 → 결속 106 · mismatch 173
--   R3 themed 6: 생산자 함수 없음(스크립트 생성) → 대조 불가, 손대지 않음(underivable 유지)
--   A  library_articles.content_hash 공백(published) 3 → sha256(content UTF-8) hex 채움
--   (도서 source_fetched_at: 쓰지 않음 — md 의 선택지 참조)

-- ── R1: 도서 챕터 세트 (배치: 한 번에 20권, 결과 0 이 될 때까지 반복 · 약 15회. 한 번이 statement timeout 에 걸리면 LIMIT 을 줄인다) ──
DO $$
DECLARE
  v_book uuid;
  v_now text := to_char(clock_timestamp() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
  v_tx text := txid_current()::text;
  n_ok int := 0; n_bad int := 0; c int;
BEGIN
  FOR v_book IN
    SELECT DISTINCT (curation_query->>'book_id')::uuid FROM shared_word_sets
     WHERE is_published AND category = 'library_book'
       AND curation_query->'lineage'->>'underivable_marked' = '20261112'
       AND coalesce(curation_query->'lineage'->>'run_ref', '') = ''
       AND NOT (curation_query->'lineage' ? 'rebind_check')
     ORDER BY 1 LIMIT 20
  LOOP
    CREATE TEMP TABLE IF NOT EXISTS _rb_sel(chapter_idx int, w text) ON COMMIT DROP;
    TRUNCATE _rb_sel;  -- 임시 테이블만(실데이터 아님)
    INSERT INTO _rb_sel
      SELECT s.chapter_idx, string_agg(s.word, '|' ORDER BY s.sort_order, s.word)
      FROM select_book_chapter_vocab(v_book) s GROUP BY 1;

    WITH cur AS (
      SELECT ws.id, (ws.curation_query->>'chapter_idx')::int ch, (ws.curation_query->>'cap')::int cap
      FROM shared_word_sets ws
      WHERE ws.is_published AND ws.category = 'library_book'
        AND (ws.curation_query->>'book_id')::uuid = v_book
        AND ws.curation_query->'lineage'->>'underivable_marked' = '20261112'
        AND coalesce(ws.curation_query->'lineage'->>'run_ref', '') = ''),
    cw AS (
      SELECT cur.id, string_agg(w.word, '|' ORDER BY w.sort_order, w.word) w
      FROM cur LEFT JOIN shared_words w ON w.set_id = cur.id GROUP BY cur.id),
    cmp AS (
      SELECT cur.id, (cw.w IS NOT NULL AND cw.w = sel.w) ok
      FROM cur JOIN cw USING (id)
      LEFT JOIN LATERAL (
        -- cap 이 있던 세트는 생산자와 같이 sort_order<=cap 로 자른다(현재 실측: cap 있는 공개 세트 360)
        SELECT CASE WHEN cur.cap IS NULL THEN r.w
                    ELSE (SELECT string_agg(x.word, '|' ORDER BY x.sort_order, x.word)
                          FROM select_book_chapter_vocab(v_book) x
                          WHERE x.chapter_idx = cur.ch AND x.sort_order <= cur.cap) END w
        FROM _rb_sel r WHERE r.chapter_idx = cur.ch) sel ON true)
    UPDATE shared_word_sets s SET curation_query = jsonb_set(s.curation_query, '{lineage}',
      CASE WHEN cmp.ok THEN
        ((s.curation_query->'lineage') - ARRAY['source_run_id_status','source_run_id_reason','underivable_marked','cq_was_null'])
        || jsonb_build_object(
          'run_ref', 'lineage_rebind:' || s.id::text || ':tx' || v_tx || ':' || v_now,
          'producer', 'publish_book_word_sets',
          'rebind', 'lineage_rebind_20261112',
          'recorded_at', v_now,
          'verified_word_match', true,
          'rebind_prev', jsonb_build_object(  -- 롤백용: 지운 표식 원본
            'source_run_id_status', s.curation_query->'lineage'->'source_run_id_status',
            'source_run_id_reason', s.curation_query->'lineage'->'source_run_id_reason',
            'underivable_marked',   s.curation_query->'lineage'->'underivable_marked',
            'cq_was_null',          s.curation_query->'lineage'->'cq_was_null'))
      ELSE
        (s.curation_query->'lineage') || jsonb_build_object(
          'rebind_check', 'mismatch', 'rebind_checked_at', v_now, 'rebind', 'lineage_rebind_20261112')
      END)
    FROM cmp WHERE s.id = cmp.id;
  END LOOP;
  SELECT count(*) INTO c FROM shared_word_sets WHERE curation_query->'lineage'->>'rebind' = 'lineage_rebind_20261112' AND category = 'library_book';
  RAISE NOTICE 'R1 누적 처리 세트 %', c;
END $$;

-- R1 남은 도서 수(0 이면 종료)
SELECT count(DISTINCT curation_query->>'book_id') remaining_books FROM shared_word_sets
 WHERE is_published AND category = 'library_book'
   AND curation_query->'lineage'->>'underivable_marked' = '20261112'
   AND coalesce(curation_query->'lineage'->>'run_ref', '') = ''
   AND NOT (curation_query->'lineage' ? 'rebind_check');

-- ── R2: 지문 세트 (한 번, 기대 결속 106 · mismatch 173) ──
WITH v AS (SELECT to_char(clock_timestamp() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') now_s, txid_current()::text tx),
ws AS (
  SELECT id, (curation_query->>'article_id')::uuid aid, coalesce((curation_query->>'cap')::int, 40) cap
  FROM shared_word_sets
  WHERE is_published AND category = 'library_article'
    AND curation_query->'lineage'->>'underivable_marked' = '20261112'
    AND coalesce(curation_query->'lineage'->>'run_ref', '') = ''
    AND NOT (curation_query->'lineage' ? 'rebind_check')),
cw AS (SELECT ws.id, string_agg(w.word, '|' ORDER BY w.sort_order, w.word) w FROM ws LEFT JOIN shared_words w ON w.set_id = ws.id GROUP BY ws.id),
sel AS (SELECT ws.id, string_agg(x.word, '|' ORDER BY x.sort_order, x.word) w FROM ws CROSS JOIN LATERAL select_article_vocab(ws.aid) x WHERE x.sort_order <= ws.cap GROUP BY ws.id),
cmp AS (SELECT ws.id, (cw.w IS NOT NULL AND cw.w = sel.w) ok FROM ws JOIN cw USING (id) LEFT JOIN sel USING (id))
UPDATE shared_word_sets s SET curation_query = jsonb_set(s.curation_query, '{lineage}',
  CASE WHEN cmp.ok THEN
    ((s.curation_query->'lineage') - ARRAY['source_run_id_status','source_run_id_reason','underivable_marked','cq_was_null'])
    || jsonb_build_object(
      'run_ref', 'lineage_rebind:' || s.id::text || ':tx' || v.tx || ':' || v.now_s,
      'producer', 'publish_article_word_set',
      'rebind', 'lineage_rebind_20261112',
      'recorded_at', v.now_s,
      'verified_word_match', true,
      'rebind_prev', jsonb_build_object(
        'source_run_id_status', s.curation_query->'lineage'->'source_run_id_status',
        'source_run_id_reason', s.curation_query->'lineage'->'source_run_id_reason',
        'underivable_marked',   s.curation_query->'lineage'->'underivable_marked',
        'cq_was_null',          s.curation_query->'lineage'->'cq_was_null'))
  ELSE
    (s.curation_query->'lineage') || jsonb_build_object(
      'rebind_check', 'mismatch', 'rebind_checked_at', v.now_s, 'rebind', 'lineage_rebind_20261112')
  END)
FROM cmp, v WHERE s.id = cmp.id;

-- ── A: 공개 지문 content_hash 채움 (기대 3행: 026e7019 · 0389e9bd · 893b8c4d, 연결 문항 84) ──
-- 규약: scripts/acp/*(process-queue · plos-*) 의 sha256(body, utf8) hex 와 동일. 표식은 lineage 키가 없는 테이블이라
-- 대상 id 를 고정하고 롤백은 같은 id 를 NULL 로 되돌린다(이전 값이 모두 NULL/빈 문자열임을 WHERE 로 보장).
-- 트리거: trg_la_set_updated_at(updated_at 갱신) · trg_la_require_compose_gates(합성 지문 아님 — usgs/factbook).
-- 적격 캐시: 세 행 모두 source_input_hash(본문 지문) 결속이라 updated_at 변화로 부적격이 되지 않는다.
UPDATE library_articles
SET content_hash = encode(extensions.digest(convert_to(content, 'UTF8'), 'sha256'), 'hex')
WHERE id IN ('026e7019-cc35-4fe3-87d4-85c8812ce51f', '0389e9bd-304c-4b99-9aad-a44d5a685b2f', '893b8c4d-1ecf-4c38-8199-be441f6740d8')
  AND coalesce(content_hash, '') = '' AND content IS NOT NULL;
-- (선택, 기본 미포함) 비공개 archived 2편도 기출 문항에 연결돼 있다: 4e921343(9문항) · 0e401c59(83문항). 같은 식으로 채울 수 있다.

-- ── 검증 ──
-- 1) 분류별 결과(기대: library_book 5,515/4,007 · library_article 106/173)
SELECT category,
  count(*) FILTER (WHERE curation_query->'lineage'->>'verified_word_match' = 'true') rebound,
  count(*) FILTER (WHERE curation_query->'lineage'->>'rebind_check' = 'mismatch') mismatch
FROM shared_word_sets WHERE curation_query->'lineage'->>'rebind' = 'lineage_rebind_20261112' GROUP BY 1;
-- 2) 결속 행에 표식이 남지 않았고 mismatch 행은 표식이 남아 있어야 한다(둘 다 0)
SELECT count(*) FILTER (WHERE curation_query->'lineage' ? 'run_ref' AND curation_query->'lineage' ? 'source_run_id_status') rebound_still_marked,
       count(*) FILTER (WHERE curation_query->'lineage' ? 'rebind_check' AND NOT (curation_query->'lineage' ? 'source_run_id_status')) mismatch_unmarked
FROM shared_word_sets WHERE curation_query->'lineage'->>'rebind' = 'lineage_rebind_20261112';
-- 3) 단어 내용 불변: 이 SQL 은 shared_words 를 쓰지 않는다(UPDATE 대상 테이블은 shared_word_sets · library_articles 뿐).
-- 4) 지문 해시(기대 3, mismatch 0)
SELECT count(*) filled, count(*) FILTER (WHERE content_hash <> encode(extensions.digest(convert_to(content,'UTF8'),'sha256'),'hex')) bad
FROM library_articles WHERE id IN ('026e7019-cc35-4fe3-87d4-85c8812ce51f','0389e9bd-304c-4b99-9aad-a44d5a685b2f','893b8c4d-1ecf-4c38-8199-be441f6740d8');
-- 5) 감사 재측정: R0-CONTENT-AUDIT-20261112.md §6-2 (세트 s 축 = run_ref 존재 → 결속 세트는 complete 로 이동)

-- ── 롤백(이 실행 행만 · 결속 행은 rebind_prev 로 표식 복원) ──
-- UPDATE shared_word_sets SET curation_query = jsonb_set(curation_query, '{lineage}',
--   CASE WHEN curation_query->'lineage' ? 'rebind_prev' THEN
--     ((curation_query->'lineage') - ARRAY['run_ref','producer','rebind','recorded_at','verified_word_match','rebind_prev'])
--     || jsonb_strip_nulls(curation_query->'lineage'->'rebind_prev')
--   ELSE (curation_query->'lineage') - ARRAY['rebind_check','rebind_checked_at','rebind'] END)
-- WHERE curation_query->'lineage'->>'rebind' = 'lineage_rebind_20261112';
-- (주의: 결속 세트의 원래 lineage 에 producer/recorded_at 키는 없었다 — 백필·표식 SQL 이 쓰지 않음. 적용 전 확인:
--   SELECT count(*) FROM shared_word_sets WHERE curation_query->'lineage' ?| ARRAY['producer','recorded_at','rebind_prev'] AND is_published; → 0 이어야 함)
-- UPDATE library_articles SET content_hash = NULL
-- WHERE id IN ('026e7019-cc35-4fe3-87d4-85c8812ce51f','0389e9bd-304c-4b99-9aad-a44d5a685b2f','893b8c4d-1ecf-4c38-8199-be441f6740d8');
