-- supabase/migrations/20261112150000_lineage_forward_required.sql
-- 계보 전방 기록 강제(R0 Cycle 5 · VG-L2-C1 · VG-L3-C1-01 · 사용자 결정 2026-11-12).
--
-- 무엇을: 앞으로 「공개로 전환되는」 행만 계보를 갖도록 강제한다. 기존 공개 행은 검사하지 않는다
--   (CHECK … NOT VALID 는 옛 행의 UPDATE 에도 걸리므로 쓰지 않고, 공개 전환 시점 트리거로 한정).
--   · shared_word_sets: INSERT(is_published=true) 또는 is_published false→true 일 때
--       source_run_id IS NOT NULL  또는  curation_query.lineage.run_ref 비어 있지 않음
--       또는  curation_query.lineage.source_run_id_status='underivable'(2026-11-12 도출 불가 표식 행의 재공개)
--   · library_books: INSERT(status='published') 또는 status 비published→published 일 때
--       source_fetched_at IS NOT NULL  또는  curation_metadata.lineage.source_fetched_at_status='underivable'
--   규칙 정본(애플리케이션 쪽 동일 술어): packages/library-pipeline/src/lineage/forward.ts
-- 생산자 갱신: DB 안의 두 세트 생산자(publish_book_word_sets · publish_article_word_set)가
--   curation_query.lineage.run_ref 와 원천 레코드 기반 source_attributions 를 쓴다(본문은 그 외 동일).
--   vcb_publish_commit 은 이미 source_run_id 를 쓴다(변경 없음).
-- 영향: 기존 행 UPDATE 0 · 데이터 변경 0. 함수 ACL·COMMENT 는 CREATE OR REPLACE 로 보존된다.
-- 선행 권장: docs/final/review/lineage-underivable-markers-20261112.sql(아카이브/비공개 옛 행 재공개가 막히지 않도록).
-- 롤백: docs/final/review/lineage-forward-required-rollback-20261112.sql

-- ── 1. 세트 공개 전환 계보 검사 ──
CREATE OR REPLACE FUNCTION public.shared_word_sets_lineage_forward_required()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF NEW.is_published IS TRUE
     AND (TG_OP = 'INSERT' OR OLD.is_published IS DISTINCT FROM TRUE)
     AND NEW.source_run_id IS NULL
     AND coalesce(btrim(NEW.curation_query->'lineage'->>'run_ref'), '') = ''
     AND coalesce(NEW.curation_query->'lineage'->>'source_run_id_status', '') <> 'underivable'
  THEN
    RAISE EXCEPTION 'shared_word_sets % 공개 차단 — 계보 run 참조 없음(source_run_id 또는 curation_query.lineage.run_ref 필요)', coalesce(NEW.slug, NEW.id::text)
      USING ERRCODE = 'check_violation',
            HINT = 'packages/library-pipeline/src/lineage/forward.ts 의 wordSetRunLineage/withRunLineage 로 기록할 것';
  END IF;
  RETURN NEW;
END $function$;

DROP TRIGGER IF EXISTS trg_sws_lineage_forward_required ON public.shared_word_sets;
CREATE TRIGGER trg_sws_lineage_forward_required
  BEFORE INSERT OR UPDATE OF is_published ON public.shared_word_sets
  FOR EACH ROW EXECUTE FUNCTION public.shared_word_sets_lineage_forward_required();

-- ── 2. 도서 공개 전환 계보 검사 ──
CREATE OR REPLACE FUNCTION public.library_books_lineage_forward_required()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF NEW.status = 'published'
     AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'published')
     AND NEW.source_fetched_at IS NULL
     AND coalesce(NEW.curation_metadata->'lineage'->>'source_fetched_at_status', '') <> 'underivable'
  THEN
    RAISE EXCEPTION 'library_books % 공개 차단 — source_fetched_at(원문 수집 시각) 없음', NEW.id
      USING ERRCODE = 'check_violation',
            HINT = '수집 단계에서 RawBook.fetched_at 을 source_fetched_at 으로 기록할 것(bookSourceFetchedAt)';
  END IF;
  RETURN NEW;
END $function$;

DROP TRIGGER IF EXISTS trg_lb_lineage_forward_required ON public.library_books;
CREATE TRIGGER trg_lb_lineage_forward_required
  BEFORE INSERT OR UPDATE OF status ON public.library_books
  FOR EACH ROW EXECUTE FUNCTION public.library_books_lineage_forward_required();

REVOKE ALL ON FUNCTION public.shared_word_sets_lineage_forward_required() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.library_books_lineage_forward_required() FROM PUBLIC;

-- ── 3. 도서 챕터 세트 생산자: run_ref + source_attributions 기록 ──
CREATE OR REPLACE FUNCTION public.publish_book_word_sets(p_book_id uuid, p_cap integer DEFAULT NULL::integer)
 RETURNS TABLE(chapter_idx integer, set_id uuid, word_count integer)
 LANGUAGE plpgsql
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
DECLARE
  v_book RECORD;
  v_set_id uuid;
  v_chapter RECORD;
  v_count int;
  v_run_ref text;
  v_attr jsonb;
BEGIN
  SELECT id, title, book_v_level, cefr_level, source, source_id, source_url, license INTO v_book
  FROM library_books WHERE id = p_book_id;
  IF v_book IS NULL THEN RAISE EXCEPTION 'Book % not found', p_book_id; END IF;
  IF v_book.book_v_level IS NULL THEN
    RAISE EXCEPTION 'Book % has no book_v_level', p_book_id;
  END IF;

  IF NOT content_gate_publishable('book', p_book_id) THEN
    RAISE EXCEPTION 'Book % 콘텐츠 품질 게이트 FAIL — 게시 차단(run_content_quality_gates(book) critical 확인)', p_book_id;
  END IF;

  -- 계보 전방 기록(2026-11-12): 이 호출(트랜잭션) 참조 + 원천 도서 레코드 기반 권리 근거.
  v_run_ref := 'publish_book_word_sets:' || p_book_id::text || ':tx' || txid_current()::text || ':' || to_char(clock_timestamp() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
  v_attr := CASE WHEN coalesce(v_book.source, '') <> '' AND coalesce(v_book.license, '') <> '' THEN
    jsonb_build_array(jsonb_build_object(
      'kind', 'library_book', 'book_id', v_book.id, 'source', v_book.source, 'source_id', v_book.source_id,
      'source_url', v_book.source_url, 'license', v_book.license, 'rights_basis', 'library_books.license',
      'derived_from', 'publish_book_word_sets'))
    ELSE '[]'::jsonb END;

  DROP TABLE IF EXISTS _sel;
  CREATE TEMP TABLE _sel ON COMMIT DROP AS
    SELECT * FROM select_book_chapter_vocab(p_book_id);

  FOR v_chapter IN
    SELECT DISTINCT s.chapter_idx FROM _sel s ORDER BY s.chapter_idx
  LOOP
    SELECT id INTO v_set_id FROM shared_word_sets
    WHERE (curation_query->>'book_id') = p_book_id::text
      AND (curation_query->>'chapter_idx')::int = v_chapter.chapter_idx;
    IF v_set_id IS NOT NULL THEN CONTINUE; END IF;

    INSERT INTO shared_word_sets (
      title, description, category, cefr_level, is_published, auto_curated,
      slug, cover_emoji, version, curation_query, source_attributions
    ) VALUES (
      v_book.title || ' — Ch.' || v_chapter.chapter_idx,
      v_book.title || ' 챕터 ' || v_chapter.chapter_idx || ' 핵심 어휘 (V'
        || GREATEST(v_book.book_v_level - 1, 1) || '~V'
        || LEAST(v_book.book_v_level + 3, 11) || ')',
      'library_book', v_book.cefr_level, true, true,
      'book-' || v_book.id::text || '-ch-' || v_chapter.chapter_idx,
      '📖', 3,
      jsonb_build_object(
        'book_id', v_book.id,
        'chapter_idx', v_chapter.chapter_idx,
        'filter', 'select_book_chapter_vocab',
        'book_v_level', v_book.book_v_level,
        'band_floor', GREATEST(v_book.book_v_level - 1, 1),
        'band_ceil', LEAST(v_book.book_v_level + 3, 11),
        'cap', p_cap,
        'selection', 'ADR 0004 D1+D2 relative band + D7 cap 제거(분량은 L2 deliver_chapter_vocab 이 결정)',
        'lineage', jsonb_build_object('run_ref', v_run_ref, 'producer', 'publish_book_word_sets',
                                      'recorded_at', to_char(clock_timestamp() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'))
      ),
      v_attr
    ) RETURNING id INTO v_set_id;

    INSERT INTO shared_words (
      set_id, word, lemma, meaning_ko, cefr_level, v_level, sort_order,
      library_book_vocabulary_id, source_sentence,
      part_of_speech, example_en, ipa
    )
    SELECT v_set_id, s.word, s.lemma, s.meaning_ko, s.cefr_level, s.v_level, s.sort_order,
           s.library_book_vocabulary_id, s.first_sentence,
           s.pos, s.example_en, d.ipa
    FROM _sel s
    LEFT JOIN shared_dictionary d ON d.word = s.lemma
    WHERE s.chapter_idx = v_chapter.chapter_idx
      AND (p_cap IS NULL OR s.sort_order <= p_cap)   -- ★ NULL = 무제한
    ORDER BY s.sort_order;

    GET DIAGNOSTICS v_count = ROW_COUNT;
    UPDATE shared_word_sets SET word_count = v_count WHERE id = v_set_id;

    chapter_idx := v_chapter.chapter_idx;
    set_id := v_set_id;
    word_count := v_count;
    RETURN NEXT;
  END LOOP;

  DROP TABLE IF EXISTS _sel;
END;
$function$;

-- ── 4. 지문 세트 생산자: run_ref + source_attributions 기록 ──
CREATE OR REPLACE FUNCTION public.publish_article_word_set(p_article_id uuid, p_cap integer DEFAULT 40)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
DECLARE
  v_art RECORD;
  v_set_id uuid;
  v_count int;
  v_attr jsonb;
BEGIN
  PERFORM public._assert_admin_or_service();  -- 2026-10-06 G2 접근 검사
  SELECT id, title, cefr_level, source, source_id, source_url, license, license_class, content_hash INTO v_art
  FROM library_articles WHERE id = p_article_id;
  IF v_art IS NULL THEN RAISE EXCEPTION 'Article % not found', p_article_id; END IF;

  IF NOT content_gate_publishable('article', p_article_id) THEN
    RAISE EXCEPTION 'Article % 콘텐츠 품질 게이트 FAIL — 게시 차단', p_article_id;
  END IF;

  SELECT id INTO v_set_id FROM shared_word_sets
   WHERE category = 'library_article'
     AND (curation_query->>'article_id') = p_article_id::text;
  IF v_set_id IS NOT NULL THEN RETURN v_set_id; END IF;

  -- 2026-09-24 가드: 어휘 행이 없으면 빈 단어장을 공개하지 않는다.
  IF NOT EXISTS (SELECT 1 FROM library_article_vocabularies WHERE library_article_id = p_article_id) THEN
    RAISE EXCEPTION 'Article % 어휘 행이 없다 — 빈 단어장 공개 차단', p_article_id
      USING ERRCODE = 'check_violation',
            HINT = '글을 다시 분석(analyzeArticle → compute_article_vrl)한 뒤 발행할 것';
  END IF;

  -- 계보 전방 기록(2026-11-12)
  v_attr := CASE WHEN coalesce(v_art.source, '') <> '' AND coalesce(v_art.license, '') <> '' THEN
    jsonb_build_array(jsonb_build_object(
      'kind', 'library_article', 'article_id', v_art.id, 'source', v_art.source, 'source_id', v_art.source_id,
      'source_url', v_art.source_url, 'license', v_art.license, 'license_class', v_art.license_class,
      'content_hash', v_art.content_hash, 'rights_basis', 'library_articles.license',
      'derived_from', 'publish_article_word_set'))
    ELSE '[]'::jsonb END;

  INSERT INTO shared_word_sets (
    title, description, category, cefr_level, is_published, auto_curated,
    slug, cover_emoji, version, curation_query, source_attributions
  ) VALUES (
    v_art.title,
    '스크립트 핵심 어휘 — ' || COALESCE(v_art.source, 'article'),
    'library_article', v_art.cefr_level, true, true,
    'article-' || v_art.id::text,
    '📄', 1,
    jsonb_build_object(
      'article_id', v_art.id,
      'filter', 'select_article_vocab',
      'cap', p_cap,
      'selection', 'v06.79 learning-optimal (P1+P2+P3: floor=V6, composite=4-axis, cap)',
      'lineage', jsonb_build_object(
        'run_ref', 'publish_article_word_set:' || p_article_id::text || ':tx' || txid_current()::text || ':' || to_char(clock_timestamp() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
        'producer', 'publish_article_word_set',
        'recorded_at', to_char(clock_timestamp() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'))
    ),
    v_attr
  ) RETURNING id INTO v_set_id;

  INSERT INTO shared_words (
    set_id, word, lemma, meaning_ko, cefr_level, sort_order,
    source_sentence, part_of_speech, example_en
  )
  SELECT v_set_id, s.word, s.lemma, s.meaning_ko, s.cefr_level, s.sort_order,
         s.first_sentence, s.pos, s.example_en
  FROM select_article_vocab(p_article_id) s
  WHERE s.sort_order <= p_cap
  ORDER BY s.sort_order;

  GET DIAGNOSTICS v_count = ROW_COUNT;
  UPDATE shared_word_sets SET word_count = v_count WHERE id = v_set_id;

  RETURN v_set_id;
END;
$function$;
