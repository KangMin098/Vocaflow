-- supabase/migrations/20261112160000_review_fixes.sql
-- 2026-11-12 마이그레이션 Codex 독립 검토(docs/final/review/migration-review-codex-20261112.{md,json}) 조치.
-- NOT APPLIED — SQL 전문·SHA-256 을 사용자가 대화에서 승인한 뒤에만 적용한다.
--
-- 라이브 사실 확인(2026-11-12 read-only, vocaflow-dev):
--   F1 public 일반 테이블 271 중 authenticated TRUNCATE 140 · anon 137 — 테이블 ACL 직접 부여(PUBLIC 0).
--      원인은 pg_default_acl(postgres·supabase_admin 의 public 기본 권한 arwdDxtm)이며 오늘 마이그레이션과 무관한
--      Supabase 기본 grant 드리프트. TRUNCATE 를 쓰는 public 함수 0 · PostgREST 는 TRUNCATE 경로 없음.
--      funnel_events 쓰기 = service_role(api/analytics/event) + SECURITY DEFINER record_funnel_event,
--      csat_source_eligibility 쓰기 = createAdminClient(service_role)·스크립트 — 두 표의 INSERT/UPDATE/DELETE 를
--      하는 SECURITY INVOKER 함수 0, 두 표에 쓰기 RLS 정책 0(이미 RLS 로 거부되던 권한).
--   F3 shared_word_sets 표식 11,311 · library_books 표식 363(모두 underivable_marked='20261112').
--   F6 client_event_id 보유 행 8. F8 public._sel · extensions._sel 없음(잠재 위험).
--
-- 기대 효과:
--   F1 anon/authenticated 의 TRUNCATE 회수(위 140/137 표) + 이후 postgres 가 만드는 표의 기본 TRUNCATE 회수.
--      funnel_events: anon/authenticated INSERT·UPDATE·DELETE 회수 · csat_source_eligibility: authenticated
--      INSERT·UPDATE·DELETE 회수(SELECT 와 RLS 읽기 정책은 그대로). library_books·shared_word_sets 쓰기 권한은
--      ALL 정책이 있어 손대지 않는다. supabase_admin 의 기본 권한은 postgres 로 바꿀 수 없어 범위 밖.
--   F3 「도출 불가」 예외는 UPDATE 이고 OLD 에 2026-11-12 표식이 있을 때만 · 신규 INSERT 는 표식이 있어도 차단 ·
--      표식 키를 새로 붙이는 INSERT/UPDATE 자체를 차단(표식 집합 동결, 제거는 허용).
--   F5 publish_article_word_set: p_cap NULL/<1 → 예외 · 선택 0행 → 예외(세트 INSERT 까지 롤백).
--      publish_book_word_sets: p_cap <1 → 예외(NULL = 무제한 유지).
--   F6 funnel_events_dedup: client_event_id 가 있는 행은 그대로, NULL 행만 5필드 정확 중복 접기.
--   F7 record_funnel_event · funnel_summary: public. 한정 + search_path public, pg_temp.
--   F8 publish_book_word_sets: 임시 테이블을 pg_temp._sel 로 한정(생성·조회·정리).
--   행 데이터 변경 0.
--
-- 롤백: docs/final/review/review-fixes-rollback-20261112.sql(권한 원복 목록 + 이전 함수·뷰 본문).

SET LOCAL lock_timeout = '5s';

-- ── F1. TRUNCATE · 불필요 쓰기 권한 회수 ──
DO $f1$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT c.oid::regclass AS rel, g.rolname
      FROM pg_class c
      CROSS JOIN (VALUES ('anon'), ('authenticated')) g(rolname)
     WHERE c.relnamespace = 'public'::regnamespace
       AND c.relkind IN ('r', 'p')
       AND EXISTS (SELECT 1 FROM aclexplode(coalesce(c.relacl, '{}'::aclitem[])) a
                    WHERE a.grantee = g.rolname::regrole AND a.privilege_type = 'TRUNCATE')
  LOOP
    EXECUTE format('REVOKE TRUNCATE ON TABLE %s FROM %I', r.rel, r.rolname);
  END LOOP;
END
$f1$;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE TRUNCATE ON TABLES FROM anon, authenticated;

REVOKE INSERT, UPDATE, DELETE ON TABLE public.funnel_events FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON TABLE public.csat_source_eligibility FROM anon, authenticated;

-- ── F3. 도출 불가 예외를 2026-11-12 표식 기존 행에 결속 ──
CREATE OR REPLACE FUNCTION public.shared_word_sets_lineage_forward_required()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_old_marked boolean := TG_OP = 'UPDATE'
    AND coalesce(OLD.curation_query->'lineage'->>'underivable_marked', '') = '20261112'
    AND coalesce(OLD.curation_query->'lineage'->>'source_run_id_status', '') = 'underivable';
BEGIN
  -- 표식 동결: 2026-11-12 일괄 표식 밖에서 표식을 새로 붙일 수 없다(제거는 허용).
  IF coalesce(NEW.curation_query->'lineage'->>'underivable_marked', '') <> ''
     AND (TG_OP = 'INSERT'
          OR coalesce(OLD.curation_query->'lineage'->>'underivable_marked', '') IS DISTINCT FROM
             coalesce(NEW.curation_query->'lineage'->>'underivable_marked', ''))
  THEN
    RAISE EXCEPTION 'shared_word_sets % — lineage.underivable_marked 는 2026-11-12 일괄 표식 행에만 있다(새로 붙일 수 없음)', coalesce(NEW.slug, NEW.id::text)
      USING ERRCODE = 'check_violation';
  END IF;

  IF NEW.is_published IS TRUE
     AND (TG_OP = 'INSERT' OR OLD.is_published IS DISTINCT FROM TRUE)
     AND NEW.source_run_id IS NULL
     AND coalesce(btrim(NEW.curation_query->'lineage'->>'run_ref'), '') = ''
     AND NOT (v_old_marked
              AND coalesce(NEW.curation_query->'lineage'->>'source_run_id_status', '') = 'underivable')
  THEN
    RAISE EXCEPTION 'shared_word_sets % 공개 차단 — 계보 run 참조 없음(source_run_id 또는 curation_query.lineage.run_ref 필요)', coalesce(NEW.slug, NEW.id::text)
      USING ERRCODE = 'check_violation',
            HINT = 'packages/library-pipeline/src/lineage/forward.ts 의 wordSetRunLineage/withRunLineage 로 기록할 것(도출 불가 예외는 2026-11-12 표식 기존 행의 재공개만)';
  END IF;
  RETURN NEW;
END $function$;

DROP TRIGGER IF EXISTS trg_sws_lineage_forward_required ON public.shared_word_sets;
CREATE TRIGGER trg_sws_lineage_forward_required
  BEFORE INSERT OR UPDATE OF is_published, curation_query ON public.shared_word_sets
  FOR EACH ROW EXECUTE FUNCTION public.shared_word_sets_lineage_forward_required();

CREATE OR REPLACE FUNCTION public.library_books_lineage_forward_required()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_old_marked boolean := TG_OP = 'UPDATE'
    AND coalesce(OLD.curation_metadata->'lineage'->>'underivable_marked', '') = '20261112'
    AND coalesce(OLD.curation_metadata->'lineage'->>'source_fetched_at_status', '') = 'underivable';
BEGIN
  IF coalesce(NEW.curation_metadata->'lineage'->>'underivable_marked', '') <> ''
     AND (TG_OP = 'INSERT'
          OR coalesce(OLD.curation_metadata->'lineage'->>'underivable_marked', '') IS DISTINCT FROM
             coalesce(NEW.curation_metadata->'lineage'->>'underivable_marked', ''))
  THEN
    RAISE EXCEPTION 'library_books % — lineage.underivable_marked 는 2026-11-12 일괄 표식 행에만 있다(새로 붙일 수 없음)', NEW.id
      USING ERRCODE = 'check_violation';
  END IF;

  IF NEW.status = 'published'
     AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'published')
     AND NEW.source_fetched_at IS NULL
     AND NOT (v_old_marked
              AND coalesce(NEW.curation_metadata->'lineage'->>'source_fetched_at_status', '') = 'underivable')
  THEN
    RAISE EXCEPTION 'library_books % 공개 차단 — source_fetched_at(원문 수집 시각) 없음', NEW.id
      USING ERRCODE = 'check_violation',
            HINT = '수집 단계에서 RawBook.fetched_at 을 source_fetched_at 으로 기록할 것(bookSourceFetchedAt). 도출 불가 예외는 2026-11-12 표식 기존 행의 재공개만';
  END IF;
  RETURN NEW;
END $function$;

DROP TRIGGER IF EXISTS trg_lb_lineage_forward_required ON public.library_books;
CREATE TRIGGER trg_lb_lineage_forward_required
  BEFORE INSERT OR UPDATE OF status, curation_metadata ON public.library_books
  FOR EACH ROW EXECUTE FUNCTION public.library_books_lineage_forward_required();

REVOKE ALL ON FUNCTION public.shared_word_sets_lineage_forward_required() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.library_books_lineage_forward_required() FROM PUBLIC;

-- ── F5 · F8. 도서 챕터 세트 생산자: cap 검증 + pg_temp._sel 한정 ──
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
  -- 2026-11-12 검토 F5: NULL = 무제한, 그 외는 1 이상만.
  IF p_cap IS NOT NULL AND p_cap < 1 THEN
    RAISE EXCEPTION 'publish_book_word_sets cap % 은 1 이상이거나 NULL(무제한)이어야 한다', p_cap
      USING ERRCODE = 'invalid_parameter_value';
  END IF;

  SELECT id, title, book_v_level, cefr_level, source, source_id, source_url, license INTO v_book
  FROM public.library_books WHERE id = p_book_id;
  IF v_book IS NULL THEN RAISE EXCEPTION 'Book % not found', p_book_id; END IF;
  IF v_book.book_v_level IS NULL THEN
    RAISE EXCEPTION 'Book % has no book_v_level', p_book_id;
  END IF;

  IF NOT public.content_gate_publishable('book', p_book_id) THEN
    RAISE EXCEPTION 'Book % 콘텐츠 품질 게이트 FAIL — 게시 차단(run_content_quality_gates(book) critical 확인)', p_book_id;
  END IF;

  v_run_ref := 'publish_book_word_sets:' || p_book_id::text || ':tx' || txid_current()::text || ':' || to_char(clock_timestamp() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
  v_attr := CASE WHEN coalesce(v_book.source, '') <> '' AND coalesce(v_book.license, '') <> '' THEN
    jsonb_build_array(jsonb_build_object(
      'kind', 'library_book', 'book_id', v_book.id, 'source', v_book.source, 'source_id', v_book.source_id,
      'source_url', v_book.source_url, 'license', v_book.license, 'rights_basis', 'library_books.license',
      'derived_from', 'publish_book_word_sets'))
    ELSE '[]'::jsonb END;

  -- 2026-11-12 검토 F8: 임시 스키마로 한정 — 같은 이름의 영구 테이블을 지우지 않는다.
  DROP TABLE IF EXISTS pg_temp._sel;
  CREATE TEMP TABLE _sel ON COMMIT DROP AS
    SELECT * FROM public.select_book_chapter_vocab(p_book_id);

  FOR v_chapter IN
    SELECT DISTINCT s.chapter_idx FROM pg_temp._sel s ORDER BY s.chapter_idx
  LOOP
    SELECT id INTO v_set_id FROM public.shared_word_sets
    WHERE (curation_query->>'book_id') = p_book_id::text
      AND (curation_query->>'chapter_idx')::int = v_chapter.chapter_idx;
    IF v_set_id IS NOT NULL THEN CONTINUE; END IF;

    INSERT INTO public.shared_word_sets (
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

    INSERT INTO public.shared_words (
      set_id, word, lemma, meaning_ko, cefr_level, v_level, sort_order,
      library_book_vocabulary_id, source_sentence,
      part_of_speech, example_en, ipa
    )
    SELECT v_set_id, s.word, s.lemma, s.meaning_ko, s.cefr_level, s.v_level, s.sort_order,
           s.library_book_vocabulary_id, s.first_sentence,
           s.pos, s.example_en, d.ipa
    FROM pg_temp._sel s
    LEFT JOIN public.shared_dictionary d ON d.word = s.lemma
    WHERE s.chapter_idx = v_chapter.chapter_idx
      AND (p_cap IS NULL OR s.sort_order <= p_cap)   -- ★ NULL = 무제한
    ORDER BY s.sort_order;

    GET DIAGNOSTICS v_count = ROW_COUNT;
    UPDATE public.shared_word_sets SET word_count = v_count WHERE id = v_set_id;

    chapter_idx := v_chapter.chapter_idx;
    set_id := v_set_id;
    word_count := v_count;
    RETURN NEXT;
  END LOOP;

  DROP TABLE IF EXISTS pg_temp._sel;
END;
$function$;

-- ── F5. 지문 세트 생산자: cap 검증 + 빈 선택 차단 ──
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

  -- 2026-11-12 검토 F5: cap 은 1 이상 필수(NULL·0·음수는 빈 단어장이 된다).
  IF p_cap IS NULL OR p_cap < 1 THEN
    RAISE EXCEPTION 'publish_article_word_set cap % 은 1 이상이어야 한다', coalesce(p_cap::text, 'NULL')
      USING ERRCODE = 'invalid_parameter_value';
  END IF;

  SELECT id, title, cefr_level, source, source_id, source_url, license, license_class, content_hash INTO v_art
  FROM public.library_articles WHERE id = p_article_id;
  IF v_art IS NULL THEN RAISE EXCEPTION 'Article % not found', p_article_id; END IF;

  IF NOT public.content_gate_publishable('article', p_article_id) THEN
    RAISE EXCEPTION 'Article % 콘텐츠 품질 게이트 FAIL — 게시 차단', p_article_id;
  END IF;

  SELECT id INTO v_set_id FROM public.shared_word_sets
   WHERE category = 'library_article'
     AND (curation_query->>'article_id') = p_article_id::text;
  IF v_set_id IS NOT NULL THEN RETURN v_set_id; END IF;

  IF NOT EXISTS (SELECT 1 FROM public.library_article_vocabularies WHERE library_article_id = p_article_id) THEN
    RAISE EXCEPTION 'Article % 어휘 행이 없다 — 빈 단어장 공개 차단', p_article_id
      USING ERRCODE = 'check_violation',
            HINT = '글을 다시 분석(analyzeArticle → compute_article_vrl)한 뒤 발행할 것';
  END IF;

  v_attr := CASE WHEN coalesce(v_art.source, '') <> '' AND coalesce(v_art.license, '') <> '' THEN
    jsonb_build_array(jsonb_build_object(
      'kind', 'library_article', 'article_id', v_art.id, 'source', v_art.source, 'source_id', v_art.source_id,
      'source_url', v_art.source_url, 'license', v_art.license, 'license_class', v_art.license_class,
      'content_hash', v_art.content_hash, 'rights_basis', 'library_articles.license',
      'derived_from', 'publish_article_word_set'))
    ELSE '[]'::jsonb END;

  INSERT INTO public.shared_word_sets (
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

  INSERT INTO public.shared_words (
    set_id, word, lemma, meaning_ko, cefr_level, sort_order,
    source_sentence, part_of_speech, example_en
  )
  SELECT v_set_id, s.word, s.lemma, s.meaning_ko, s.cefr_level, s.sort_order,
         s.first_sentence, s.pos, s.example_en
  FROM public.select_article_vocab(p_article_id) s
  WHERE s.sort_order <= p_cap
  ORDER BY s.sort_order;

  GET DIAGNOSTICS v_count = ROW_COUNT;
  -- 2026-11-12 검토 F5: 선택 0행이면 공개 세트를 남기지 않는다(예외 → 위 INSERT 까지 롤백).
  IF v_count = 0 THEN
    RAISE EXCEPTION 'Article % cap % 에서 선택 어휘 0 — 빈 단어장 공개 차단', p_article_id, p_cap
      USING ERRCODE = 'check_violation';
  END IF;
  UPDATE public.shared_word_sets SET word_count = v_count WHERE id = v_set_id;

  RETURN v_set_id;
END;
$function$;

-- ── F6. dedup 뷰: 키 없는(키 도입 전) 행만 접는다 ──
CREATE OR REPLACE VIEW public.funnel_events_dedup
WITH (security_invoker = true) AS
SELECT e.*
FROM public.funnel_events e
WHERE e.client_event_id IS NOT NULL
UNION ALL
SELECT d.*
FROM (
  SELECT DISTINCT ON (e.occurred_at, e.user_id, e.event, e.surface, e.meta) e.*
  FROM public.funnel_events e
  WHERE e.client_event_id IS NULL
  ORDER BY e.occurred_at, e.user_id, e.event, e.surface, e.meta, e.id
) d;

COMMENT ON VIEW public.funnel_events_dedup IS
  'funnel_events 집계 정본 — client_event_id 가 있는 행은 그대로, NULL(키 도입 전) 행만 정확 중복(occurred_at·user_id·event·surface·meta)을 가장 작은 id 한 행으로 접는다. 원본 행은 삭제하지 않는다(R0-EVENT-INTEGRITY-20261112 · 검토 F6).';

REVOKE ALL ON public.funnel_events_dedup FROM PUBLIC, anon;
GRANT SELECT ON public.funnel_events_dedup TO authenticated, service_role;

-- ── F7. SECURITY DEFINER 한정 + pg_temp 명시 ──
CREATE OR REPLACE FUNCTION public.record_funnel_event(
  p_event           text,
  p_surface         text  DEFAULT NULL,
  p_meta            jsonb DEFAULT '{}'::jsonb,
  p_client_event_id uuid  DEFAULT NULL
) RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_id  bigint;
BEGIN
  IF v_uid IS NULL THEN
    RETURN NULL;
  END IF;

  INSERT INTO public.funnel_events (user_id, event, surface, meta, client_event_id)
  VALUES (v_uid, p_event, p_surface, COALESCE(p_meta, '{}'::jsonb), p_client_event_id)
  ON CONFLICT (client_event_id) DO NOTHING
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.funnel_summary(p_days integer DEFAULT 30)
RETURNS TABLE(event text, subjects bigint, events bigint)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT e.event, count(DISTINCT e.user_id) AS subjects, count(*) AS events
  FROM public.funnel_events_dedup e
  WHERE e.occurred_at > now() - make_interval(days => GREATEST(p_days, 1))
  GROUP BY e.event
$function$;
-- 두 함수의 ACL·COMMENT 는 CREATE OR REPLACE 로 보존된다.
