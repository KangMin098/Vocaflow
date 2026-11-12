-- docs/final/review/wordset-republish-20261112.sql
-- R0 Cycle 7 — run_ref 없는 공개 shared_word_sets 를 「새 버전으로 재생산」(사용자 결정 2026-11-12).
-- NOT APPLIED — SQL 전문·SHA-256 을 사용자가 대화에서 승인한 뒤에만 적용한다. 행 삭제 0.
--
-- 대상(2026-11-12 read-only 실측, vocaflow-dev): is_published AND source_run_id IS NULL AND lineage.run_ref 빈 값 = 4,186
--   · library_book    4,007 (도서 273권, 모두 library_books.status='published', cap NULL 3,651 · cap 40 356)
--   · library_article   173 (재생산 가능 119 = 지문 published·게이트 통과·어휘 있음 · 선택 0행 0
--                            / 재생산 불가 54 = archived 53 + ready 1, 게이트 FAIL·어휘 행 없음 → 비공개 c7_unpublish_20261112, 구독 1건 행 유지)
--   · themed              6 (lib/vcb/compose/publish.ts 앱 컴포저 산출 — 컴포저 재실행 → scripts/vcb/c7-themed-republish.mts 가 별도 SQL 생성)
--   4,186 행 전부 lineage.underivable_marked='20261112' 표식 보유 → 롤백 재공개가 트리거를 통과한다(아래 0-b 로 재확인).
--   옛 세트 구독 89(도서 83 · 재생산 지문 5 · 비공개 지문 1): 재생산 대상 88 은 새 버전으로 set_id 이전(사용자 결정 2026-11-12,
--   H 의 pg_temp.c7_supersede, 이전 user_id 를 새 행에 기록 → 롤백이 원위치). vocabularies.shared_set_id 225 는 손대지 않는다.
--
-- 방식: 두 생산자(publish_book_word_sets · publish_article_word_set, 20261112160000 판)는 같은 book/chapter·article 세트가
--   있으면 SKIP 하므로 함수를 부르지 않고, 그 선택·필드·계보 산식을 그대로 옮긴 DO 블록으로 새 버전을 INSERT 한다.
--   · slug 는 생산자 형식 그대로, version = 같은 slug 의 max(version)+1 (유일 인덱스 idx_shared_word_sets_slug_version).
--   · parent_version_id = 옛 세트 id. curation_query 에 republish_of(옛 id)·republish_marker 추가.
--   · lineage.run_ref/producer/recorded_at · source_attributions 는 생산자와 같은 산식(run_ref 접두는 생산자 이름).
--   · 옛 세트: is_published=false + curation_query.superseded_by=<새 id>, superseded_marker. lineage 키는 손대지 않는다
--     (underivable_marked 동결 트리거 — 표식을 새로 붙이거나 바꾸지 않는다).
--   · 도서: 선택 0행 챕터·게이트 FAIL·book_v_level 없음은 빈 세트를 만들지 않고 옛 세트를 공개로 유지,
--     curation_query.c7_republish_skip={marker, reason} 만 남긴다(재실행이 같은 행을 다시 집지 않도록).
--   · 지문: 재생산 불가(게이트 FAIL·어휘 없음·빈 선택)는 비공개 + c7_unpublish={marker:'c7_unpublish_20261112', reason}.
--   · cap: 옛 세트의 curation_query.cap 그대로(도서 NULL=무제한). 지문 cap NULL 2건은 생산자 기본값 40.
-- 실행 시간(read-only 실측): 도서 1권 select_book_chapter_vocab ≈ 8.2s + content_gate_publishable ≈ 4.5s
--   → 5권/배치 ≈ 65s, 273권 ≈ 55 배치·약 1시간. 지문은 1건 1초 미만.
-- 롤백(삭제 없음): 구독 원위치 + 새 버전 비공개 + 옛 세트 재공개(superseded 키 제거) + skip 표식 제거 + 비공개 지문 재공개.
--   새 행 삭제는 별도 승인.

-- ── 0. 사전 점검 (read-only) ──
-- 0-a 대상 수(기대: library_book 4007 · library_article 173 · themed 6)
SELECT category, count(*) FROM public.shared_word_sets
 WHERE is_published AND source_run_id IS NULL
   AND coalesce(btrim(curation_query->'lineage'->>'run_ref'), '') = ''
 GROUP BY 1 ORDER BY 1;
-- 0-b 표식 없는 대상(기대 0 — 0 이 아니면 롤백 재공개가 트리거에 막히므로 중단)
SELECT count(*) AS unmarked FROM public.shared_word_sets
 WHERE is_published AND source_run_id IS NULL AND category IN ('library_book', 'library_article')
   AND coalesce(btrim(curation_query->'lineage'->>'run_ref'), '') = ''
   AND coalesce(curation_query->'lineage'->>'underivable_marked', '') <> '20261112';

-- ── H. 세션 보조 함수 (pg_temp — 영구 스키마 변경 없음, 세션 종료 시 사라짐) ──
-- 배치(1·2)와 themed SQL 은 이 블록과 **같은 세션(한 번의 execute_sql 호출)** 에서 실행한다.
-- c7_supersede(옛, 새): 옛 세트 구독의 set_id 를 새 버전으로 옮기고(삭제·중복 생성 없음) 옮긴 user_id 를
--   새 행 curation_query.republish_moved_subs 에 기록한다. 같은 사용자가 이미 새 버전을 구독 중이면(PK 충돌)
--   옛 구독 행을 그대로 두고 republish_sub_conflicts 에 기록 + NOTICE(사용자는 새 버전 구독을 이미 가졌다).
--   subscriber_count 는 INSERT/DELETE 트리거만 있으므로 직접 맞춘다. 마지막으로 옛 세트를 비공개 + superseded 표식.
-- @@BEGIN helpers
CREATE OR REPLACE FUNCTION pg_temp.c7_supersede(p_old uuid, p_new uuid)
RETURNS integer LANGUAGE plpgsql AS $h$
DECLARE v_moved uuid[]; v_conf uuid[];
BEGIN
  SELECT coalesce(array_agg(o.user_id ORDER BY o.user_id), '{}') INTO v_conf
    FROM public.user_word_set_subscriptions o
   WHERE o.set_id = p_old
     AND EXISTS (SELECT 1 FROM public.user_word_set_subscriptions n WHERE n.set_id = p_new AND n.user_id = o.user_id);
  WITH m AS (
    UPDATE public.user_word_set_subscriptions s SET set_id = p_new
     WHERE s.set_id = p_old AND NOT (s.user_id = ANY (v_conf))
    RETURNING s.user_id)
  SELECT coalesce(array_agg(m.user_id ORDER BY m.user_id), '{}') INTO v_moved FROM m;

  UPDATE public.shared_word_sets
     SET subscriber_count = subscriber_count + cardinality(v_moved),
         curation_query = curation_query || jsonb_build_object(
           'republish_moved_subs', to_jsonb(v_moved), 'republish_sub_conflicts', to_jsonb(v_conf))
   WHERE id = p_new;
  UPDATE public.shared_word_sets
     SET is_published = false,
         subscriber_count = GREATEST(0, subscriber_count - cardinality(v_moved)),
         curation_query = curation_query || jsonb_build_object('superseded_by', p_new, 'superseded_marker', 'c7_republish_20261112')
   WHERE id = p_old;
  IF cardinality(v_conf) > 0 THEN
    RAISE NOTICE 'c7 구독 충돌: old=% new=% users=% — 옛 구독 행 유지(삭제 안 함)', p_old, p_new, v_conf;
  END IF;
  RETURN cardinality(v_moved);
END
$h$;
-- @@END helpers

-- ── 1. 도서 챕터 세트 재생산 (배치: NOTICE 의 remaining_books 가 0 이 될 때까지 반복, 5권/회) ──
-- 실행: H 블록 + 아래 블록을 한 호출로. 그 앞에 SET statement_timeout = '15min';
-- @@BEGIN book_batch
DO $c7b$
DECLARE
  c_marker constant text := 'c7_republish_20261112';
  r_book record; v_book record; r_old record;
  v_reason text; v_chapter int; v_cap int; v_slug text; v_ver int; v_new uuid; v_count int;
  v_run_ref text; v_attr jsonb; v_now text;
  n_new int := 0; n_skip int := 0; n_moved int := 0; n_tmp int; v_remaining int;
BEGIN
  FOR r_book IN
    SELECT DISTINCT (s.curation_query->>'book_id')::uuid AS book_id
      FROM public.shared_word_sets s
     WHERE s.is_published AND s.category = 'library_book' AND s.source_run_id IS NULL
       AND coalesce(btrim(s.curation_query->'lineage'->>'run_ref'), '') = ''
       AND NOT (s.curation_query ? 'superseded_by') AND NOT (s.curation_query ? 'c7_republish_skip')
     ORDER BY 1 LIMIT 5
  LOOP
    SELECT id, title, book_v_level, cefr_level, source, source_id, source_url, license INTO v_book
      FROM public.library_books WHERE id = r_book.book_id;
    v_reason := CASE
      WHEN v_book.id IS NULL THEN 'book_not_found'
      WHEN v_book.book_v_level IS NULL THEN 'no_book_v_level'
      WHEN NOT public.content_gate_publishable('book', r_book.book_id) THEN 'content_gate_fail'
    END;
    IF v_reason IS NOT NULL THEN
      UPDATE public.shared_word_sets s
         SET curation_query = s.curation_query || jsonb_build_object('c7_republish_skip', jsonb_build_object('marker', c_marker, 'reason', v_reason))
       WHERE s.is_published AND s.category = 'library_book' AND s.source_run_id IS NULL
         AND coalesce(btrim(s.curation_query->'lineage'->>'run_ref'), '') = ''
         AND NOT (s.curation_query ? 'superseded_by') AND NOT (s.curation_query ? 'c7_republish_skip')
         AND s.curation_query->>'book_id' = r_book.book_id::text;
      GET DIAGNOSTICS n_tmp = ROW_COUNT; n_skip := n_skip + n_tmp;
      RAISE NOTICE 'c7 book % skip(%) sets=%', r_book.book_id, v_reason, n_tmp;
      CONTINUE;
    END IF;

    -- publish_book_word_sets 와 같은 계보 산식
    v_now := to_char(clock_timestamp() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
    v_run_ref := 'publish_book_word_sets:' || v_book.id::text || ':tx' || txid_current()::text || ':' || v_now;
    v_attr := CASE WHEN coalesce(v_book.source, '') <> '' AND coalesce(v_book.license, '') <> '' THEN
      jsonb_build_array(jsonb_build_object(
        'kind', 'library_book', 'book_id', v_book.id, 'source', v_book.source, 'source_id', v_book.source_id,
        'source_url', v_book.source_url, 'license', v_book.license, 'rights_basis', 'library_books.license',
        'derived_from', 'publish_book_word_sets'))
      ELSE '[]'::jsonb END;

    DROP TABLE IF EXISTS pg_temp._c7sel;
    CREATE TEMP TABLE _c7sel ON COMMIT DROP AS SELECT * FROM public.select_book_chapter_vocab(v_book.id);

    FOR r_old IN
      SELECT s.* FROM public.shared_word_sets s
       WHERE s.is_published AND s.category = 'library_book' AND s.source_run_id IS NULL
         AND coalesce(btrim(s.curation_query->'lineage'->>'run_ref'), '') = ''
         AND NOT (s.curation_query ? 'superseded_by') AND NOT (s.curation_query ? 'c7_republish_skip')
         AND s.curation_query->>'book_id' = v_book.id::text
       ORDER BY (s.curation_query->>'chapter_idx')::int
    LOOP
      v_chapter := (r_old.curation_query->>'chapter_idx')::int;
      v_cap := (r_old.curation_query->>'cap')::int;
      IF NOT EXISTS (SELECT 1 FROM pg_temp._c7sel x WHERE x.chapter_idx = v_chapter AND (v_cap IS NULL OR x.sort_order <= v_cap)) THEN
        UPDATE public.shared_word_sets
           SET curation_query = curation_query || jsonb_build_object('c7_republish_skip', jsonb_build_object('marker', c_marker, 'reason', 'empty_selection'))
         WHERE id = r_old.id;
        n_skip := n_skip + 1;
        CONTINUE;
      END IF;

      v_slug := 'book-' || v_book.id::text || '-ch-' || v_chapter;
      SELECT coalesce(max(version), 0) + 1 INTO v_ver FROM public.shared_word_sets WHERE slug = v_slug;

      INSERT INTO public.shared_word_sets (
        title, description, category, cefr_level, is_published, auto_curated,
        slug, cover_emoji, version, curation_query, source_attributions, parent_version_id
      ) VALUES (
        v_book.title || ' — Ch.' || v_chapter,
        v_book.title || ' 챕터 ' || v_chapter || ' 핵심 어휘 (V'
          || GREATEST(v_book.book_v_level - 1, 1) || '~V'
          || LEAST(v_book.book_v_level + 3, 11) || ')',
        'library_book', v_book.cefr_level, true, true,
        v_slug, '📖', v_ver,
        jsonb_build_object(
          'book_id', v_book.id,
          'chapter_idx', v_chapter,
          'filter', 'select_book_chapter_vocab',
          'book_v_level', v_book.book_v_level,
          'band_floor', GREATEST(v_book.book_v_level - 1, 1),
          'band_ceil', LEAST(v_book.book_v_level + 3, 11),
          'cap', v_cap,
          'selection', 'ADR 0004 D1+D2 relative band + D7 cap 제거(분량은 L2 deliver_chapter_vocab 이 결정)',
          'lineage', jsonb_build_object('run_ref', v_run_ref, 'producer', 'publish_book_word_sets', 'recorded_at', v_now),
          'republish_of', r_old.id,
          'republish_marker', c_marker
        ),
        v_attr, r_old.id
      ) RETURNING id INTO v_new;

      INSERT INTO public.shared_words (
        set_id, word, lemma, meaning_ko, cefr_level, v_level, sort_order,
        library_book_vocabulary_id, source_sentence, part_of_speech, example_en, ipa
      )
      SELECT v_new, x.word, x.lemma, x.meaning_ko, x.cefr_level, x.v_level, x.sort_order,
             x.library_book_vocabulary_id, x.first_sentence, x.pos, x.example_en, d.ipa
        FROM pg_temp._c7sel x
        LEFT JOIN public.shared_dictionary d ON d.word = x.lemma
       WHERE x.chapter_idx = v_chapter AND (v_cap IS NULL OR x.sort_order <= v_cap)
       ORDER BY x.sort_order;
      GET DIAGNOSTICS v_count = ROW_COUNT;
      UPDATE public.shared_word_sets SET word_count = v_count WHERE id = v_new;

      n_moved := n_moved + pg_temp.c7_supersede(r_old.id, v_new);
      n_new := n_new + 1;
    END LOOP;
    DROP TABLE IF EXISTS pg_temp._c7sel;
  END LOOP;

  SELECT count(DISTINCT s.curation_query->>'book_id') INTO v_remaining
    FROM public.shared_word_sets s
   WHERE s.is_published AND s.category = 'library_book' AND s.source_run_id IS NULL
     AND coalesce(btrim(s.curation_query->'lineage'->>'run_ref'), '') = ''
     AND NOT (s.curation_query ? 'superseded_by') AND NOT (s.curation_query ? 'c7_republish_skip');
  RAISE NOTICE 'c7 book batch: new=% skipped=% subs_moved=% remaining_books=%', n_new, n_skip, n_moved, v_remaining;
END
$c7b$;
-- @@END book_batch

-- ── 2. 지문 세트 재생산 (H 와 한 호출로, remaining 이 0 이 될 때까지, 40건/회 · 기대 new 119 · unpublished 54) ──
-- @@BEGIN article_batch
DO $c7a$
DECLARE
  c_marker constant text := 'c7_republish_20261112';
  r_old record; v_art record; v_reason text; v_cap int; v_slug text; v_ver int; v_new uuid; v_count int;
  v_attr jsonb; v_now text; n_new int := 0; n_skip int := 0; n_moved int := 0; v_remaining int;
BEGIN
  FOR r_old IN
    SELECT s.* FROM public.shared_word_sets s
     WHERE s.is_published AND s.category = 'library_article' AND s.source_run_id IS NULL
       AND coalesce(btrim(s.curation_query->'lineage'->>'run_ref'), '') = ''
       AND NOT (s.curation_query ? 'superseded_by') AND NOT (s.curation_query ? 'c7_republish_skip')
     ORDER BY s.id LIMIT 40
  LOOP
    v_cap := coalesce((r_old.curation_query->>'cap')::int, 40);  -- 생산자 기본값
    SELECT id, title, cefr_level, source, source_id, source_url, license, license_class, content_hash INTO v_art
      FROM public.library_articles WHERE id::text = r_old.curation_query->>'article_id';
    v_reason := CASE
      WHEN v_art.id IS NULL THEN 'article_not_found'
      WHEN v_cap < 1 THEN 'invalid_cap'
      WHEN NOT public.content_gate_publishable('article', v_art.id) THEN 'content_gate_fail'
      WHEN NOT EXISTS (SELECT 1 FROM public.library_article_vocabularies WHERE library_article_id = v_art.id) THEN 'no_article_vocab'
      WHEN NOT EXISTS (SELECT 1 FROM public.select_article_vocab(v_art.id) x WHERE x.sort_order <= v_cap) THEN 'empty_selection'
    END;
    IF v_reason IS NOT NULL THEN
      -- 사용자 결정(2026-11-12): 재생산 불가 지문 세트는 비공개(표식 c7_unpublish_20261112). 구독 행은 그대로 둔다.
      UPDATE public.shared_word_sets
         SET is_published = false,
             curation_query = curation_query || jsonb_build_object('c7_unpublish', jsonb_build_object('marker', 'c7_unpublish_20261112', 'reason', v_reason))
       WHERE id = r_old.id;
      n_skip := n_skip + 1;
      CONTINUE;
    END IF;

    v_now := to_char(clock_timestamp() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
    v_attr := CASE WHEN coalesce(v_art.source, '') <> '' AND coalesce(v_art.license, '') <> '' THEN
      jsonb_build_array(jsonb_build_object(
        'kind', 'library_article', 'article_id', v_art.id, 'source', v_art.source, 'source_id', v_art.source_id,
        'source_url', v_art.source_url, 'license', v_art.license, 'license_class', v_art.license_class,
        'content_hash', v_art.content_hash, 'rights_basis', 'library_articles.license',
        'derived_from', 'publish_article_word_set'))
      ELSE '[]'::jsonb END;
    v_slug := 'article-' || v_art.id::text;
    SELECT coalesce(max(version), 0) + 1 INTO v_ver FROM public.shared_word_sets WHERE slug = v_slug;

    INSERT INTO public.shared_word_sets (
      title, description, category, cefr_level, is_published, auto_curated,
      slug, cover_emoji, version, curation_query, source_attributions, parent_version_id
    ) VALUES (
      v_art.title,
      '스크립트 핵심 어휘 — ' || COALESCE(v_art.source, 'article'),
      'library_article', v_art.cefr_level, true, true,
      v_slug, '📄', v_ver,
      jsonb_build_object(
        'article_id', v_art.id,
        'filter', 'select_article_vocab',
        'cap', v_cap,
        'selection', 'v06.79 learning-optimal (P1+P2+P3: floor=V6, composite=4-axis, cap)',
        'lineage', jsonb_build_object(
          'run_ref', 'publish_article_word_set:' || v_art.id::text || ':tx' || txid_current()::text || ':' || v_now,
          'producer', 'publish_article_word_set',
          'recorded_at', v_now),
        'republish_of', r_old.id,
        'republish_marker', c_marker
      ),
      v_attr, r_old.id
    ) RETURNING id INTO v_new;

    INSERT INTO public.shared_words (
      set_id, word, lemma, meaning_ko, cefr_level, sort_order, source_sentence, part_of_speech, example_en
    )
    SELECT v_new, x.word, x.lemma, x.meaning_ko, x.cefr_level, x.sort_order, x.first_sentence, x.pos, x.example_en
      FROM public.select_article_vocab(v_art.id) x
     WHERE x.sort_order <= v_cap
     ORDER BY x.sort_order;
    GET DIAGNOSTICS v_count = ROW_COUNT;
    UPDATE public.shared_word_sets SET word_count = v_count WHERE id = v_new;

    n_moved := n_moved + pg_temp.c7_supersede(r_old.id, v_new);
    n_new := n_new + 1;
  END LOOP;

  SELECT count(*) INTO v_remaining FROM public.shared_word_sets s
   WHERE s.is_published AND s.category = 'library_article' AND s.source_run_id IS NULL
     AND coalesce(btrim(s.curation_query->'lineage'->>'run_ref'), '') = ''
     AND NOT (s.curation_query ? 'superseded_by') AND NOT (s.curation_query ? 'c7_republish_skip');
  RAISE NOTICE 'c7 article batch: new=% unpublished=% subs_moved=% remaining=%', n_new, n_skip, n_moved, v_remaining;
END
$c7a$;
-- @@END article_batch

-- ── 3. 검증 (read-only) ──
-- 3-a 결과 분류(기대: new_published = superseded · new+skip(도서)+unpublished(지문 54) = 4,180 · 미처리 0)
SELECT
  (SELECT count(*) FROM public.shared_word_sets WHERE curation_query->>'republish_marker' = 'c7_republish_20261112' AND is_published) AS new_published,
  (SELECT count(*) FROM public.shared_word_sets WHERE curation_query->>'superseded_marker' = 'c7_republish_20261112' AND NOT is_published) AS superseded,
  (SELECT count(*) FROM public.shared_word_sets WHERE curation_query->'c7_republish_skip'->>'marker' = 'c7_republish_20261112' AND is_published) AS skipped_kept_published,
  (SELECT count(*) FROM public.shared_word_sets WHERE curation_query->'c7_unpublish'->>'marker' = 'c7_unpublish_20261112' AND NOT is_published) AS article_unpublished,
  (SELECT count(*) FROM public.user_word_set_subscriptions u JOIN public.shared_word_sets s ON s.id = u.set_id
     WHERE s.curation_query->'c7_unpublish'->>'marker' = 'c7_unpublish_20261112') AS subs_on_unpublished_articles,  -- 기대 1
  (SELECT coalesce(sum(jsonb_array_length(curation_query->'republish_moved_subs')), 0) FROM public.shared_word_sets
     WHERE curation_query->>'republish_marker' = 'c7_republish_20261112') AS subs_moved,                               -- 기대 88(도서 83 + 지문 5)
  (SELECT coalesce(sum(jsonb_array_length(curation_query->'republish_sub_conflicts')), 0) FROM public.shared_word_sets
     WHERE curation_query->>'republish_marker' = 'c7_republish_20261112') AS sub_conflicts,                           -- 기대 0
  (SELECT count(*) FROM public.user_word_set_subscriptions u JOIN public.shared_word_sets s ON s.id = u.set_id
     WHERE s.curation_query->>'superseded_marker' = 'c7_republish_20261112') AS subs_left_on_superseded,             -- 기대 = sub_conflicts
  (SELECT count(*) FROM public.shared_word_sets WHERE is_published AND source_run_id IS NULL AND category IN ('library_book', 'library_article')
      AND coalesce(btrim(curation_query->'lineage'->>'run_ref'), '') = ''
      AND NOT (curation_query ? 'c7_republish_skip')) AS unprocessed;
-- 3-b 새 행 무결성(기대 0 행): run_ref 없음 · 빈 세트 · word_count 불일치 · 옛 행과 짝 불일치
SELECT n.id, n.slug FROM public.shared_word_sets n
 WHERE n.curation_query->>'republish_marker' = 'c7_republish_20261112'
   AND ( coalesce(btrim(n.curation_query->'lineage'->>'run_ref'), '') = ''
      OR coalesce(n.word_count, 0) = 0
      OR n.word_count <> (SELECT count(*) FROM public.shared_words w WHERE w.set_id = n.id)
      OR NOT EXISTS (SELECT 1 FROM public.shared_word_sets o WHERE o.id = n.parent_version_id
                       AND o.curation_query->>'superseded_by' = n.id::text AND NOT o.is_published));
-- 3-c skip 사유 분포
SELECT category, curation_query->'c7_republish_skip'->>'reason' AS reason, count(*)
  FROM public.shared_word_sets WHERE curation_query->'c7_republish_skip'->>'marker' = 'c7_republish_20261112'
 GROUP BY 1, 2 ORDER BY 1, 2;
-- 3-d 챕터·지문당 공개 세트 1개(기대 0 행)
SELECT curation_query->>'book_id', curation_query->>'chapter_idx', count(*) FROM public.shared_word_sets
 WHERE is_published AND category = 'library_book' GROUP BY 1, 2 HAVING count(*) > 1;
SELECT curation_query->>'article_id', count(*) FROM public.shared_word_sets
 WHERE is_published AND category = 'library_article' GROUP BY 1 HAVING count(*) > 1;

-- ── 4. 롤백 (삭제 없음 — 구독 원위치 + 새 버전 비공개 + 옛 세트 재공개 + 지문 재공개 + 표식 제거) ──
-- 옛 세트 재공개는 OLD 의 underivable_marked='20261112' 표식으로 트리거를 통과한다(0-b 에서 0 확인).
-- 구독: 새 버전의 republish_moved_subs 에 적힌 사용자만 옛 세트로 되돌린다(그 사이 옛 세트에 같은 사용자 구독이
--   생겼다면 PK 충돌을 피해 새 버전에 그대로 두고 NOTICE). subscriber_count 는 UPDATE 트리거가 없어 직접 맞춘다.
-- @@BEGIN rollback
DO $c7r$
DECLARE n_new int; n_old int; n_skip int; n_unpub int; n_back int := 0; n_tmp int; r record;
BEGIN
  FOR r IN
    SELECT n.id AS new_id, n.parent_version_id AS old_id, n.curation_query->'republish_moved_subs' AS moved
      FROM public.shared_word_sets n
     WHERE n.curation_query->>'republish_marker' = 'c7_republish_20261112'
       AND jsonb_array_length(coalesce(n.curation_query->'republish_moved_subs', '[]'::jsonb)) > 0
  LOOP
    UPDATE public.user_word_set_subscriptions s SET set_id = r.old_id
     WHERE s.set_id = r.new_id
       AND s.user_id IN (SELECT x::uuid FROM jsonb_array_elements_text(r.moved) x)
       AND NOT EXISTS (SELECT 1 FROM public.user_word_set_subscriptions o WHERE o.set_id = r.old_id AND o.user_id = s.user_id);
    GET DIAGNOSTICS n_tmp = ROW_COUNT;
    IF n_tmp < jsonb_array_length(r.moved) THEN
      RAISE NOTICE 'c7 rollback: set % moved back %/% (나머지는 새 버전에 남김)', r.new_id, n_tmp, jsonb_array_length(r.moved);
    END IF;
    UPDATE public.shared_word_sets SET subscriber_count = GREATEST(0, subscriber_count - n_tmp),
           curation_query = curation_query - 'republish_moved_subs'
     WHERE id = r.new_id;
    UPDATE public.shared_word_sets SET subscriber_count = subscriber_count + n_tmp WHERE id = r.old_id;
    n_back := n_back + n_tmp;
  END LOOP;

  UPDATE public.shared_word_sets SET is_published = false
   WHERE curation_query->>'republish_marker' = 'c7_republish_20261112' AND is_published;
  GET DIAGNOSTICS n_new = ROW_COUNT;
  UPDATE public.shared_word_sets
     SET is_published = true, curation_query = curation_query - 'superseded_by' - 'superseded_marker'
   WHERE curation_query->>'superseded_marker' = 'c7_republish_20261112';
  GET DIAGNOSTICS n_old = ROW_COUNT;
  UPDATE public.shared_word_sets SET curation_query = curation_query - 'c7_republish_skip'
   WHERE curation_query->'c7_republish_skip'->>'marker' = 'c7_republish_20261112';
  GET DIAGNOSTICS n_skip = ROW_COUNT;
  UPDATE public.shared_word_sets SET is_published = true, curation_query = curation_query - 'c7_unpublish'
   WHERE curation_query->'c7_unpublish'->>'marker' = 'c7_unpublish_20261112';
  GET DIAGNOSTICS n_unpub = ROW_COUNT;
  RAISE NOTICE 'c7 rollback: subs_back=% new_unpublished=% old_republished=% skip_cleared=% articles_republished=%',
    n_back, n_new, n_old, n_skip, n_unpub;
END
$c7r$;
-- @@END rollback
