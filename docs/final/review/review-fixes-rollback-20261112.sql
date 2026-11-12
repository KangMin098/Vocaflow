-- docs/final/review/review-fixes-rollback-20261112.sql
-- 롤백: supabase/migrations/20261112160000_review_fixes.sql → 적용 직전(2026-11-12 dev 실측) 상태로.
-- 행 데이터 변경 없음. 권한 목록 = 2026-11-12 read-only 실측(aclexplode, authenticated 140 · anon 137).
-- 함수·트리거 본문 = 20261112150000_lineage_forward_required.sql · 20261112120000_funnel_events_client_event_id.sql 원문.
-- 테스트: apps/web/src/lib/library/__tests__/review-fixes-20261112.pglite.test.ts 가 적용→롤백 왕복을 검증한다.
BEGIN;
SET LOCAL lock_timeout = '5s';

-- F1 권한 원복
DO $rb$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
  'archaic_candidates','archaic_dictionary','article_compose_batches','article_compose_candidates','article_compose_feeds','article_compose_gates','article_compose_jobs','article_compose_sources',
  'article_fact_attestation','article_fact_ledger','book_curation_jobs','book_extraction_audit','class_assignment_progress','class_assignments','class_members','classes',
  'comic_books','comic_gen_models','comic_gen_runs','comic_gen_tests','comic_pages','comic_panel_events','comic_read_progress','comic_styles',
  'content_chunks','csat_analysis_reviews','csat_dcp_items','csat_drain_runs','csat_dx_answer_key','csat_dx_habit_feedback','csat_dx_item_attribute','csat_dx_option_trap',
  'csat_dx_pool','csat_dx_profile_hist','csat_dx_settings','csat_dx_trap_family','csat_dx_type_attribute','csat_exams','csat_item_analyses','csat_item_attempts',
  'csat_item_reviews','csat_item_state','csat_items','csat_items_stem_fix_20261023_bk','csat_items_stem_fix_20261023b_bk','csat_pipeline_approvals','csat_review_queue','csat_session_attempts',
  'csat_source_eligibility','csat_source_eligibility_history','csat_source_registry','csat_source_snapshots','csat_source_targets','csat_trap_attempts','csat_type_reports','csat_types',
  'daily_activity','db_health_action_log','db_health_checkpoints','db_health_exceptions','db_health_findings','db_health_metrics','dictation_attempts','dictation_sessions',
  'dictionary_categories','dictionary_word_categories','echo_match_attempts','echo_match_sessions','english_irregular_forms','extraction_judgments','frequency_data_sources','funnel_events',
  'learning_records','lexicon_frequencies','lexicon_source_tags','library_article_seed_catalog','library_article_vocabularies','library_articles','library_book_vocabularies','library_books',
  'library_chapter_quiz','library_chapters_master','library_seed_catalog','library_source_catalogs','noise_blacklist','pd_comic_issues','pd_comic_kinds','pd_comic_panels',
  'pd_comic_series','pending_words','proper_noun_forms','quality_metrics','quiz_questions','reading_fluency_log','reading_sessions','scores',
  'shared_dictionary','shared_word_sets','shared_words','study_plan_items','textbook_volume_renders','texts','topic_corpus_docs','topic_corpus_queue',
  'topic_corpus_sources','topic_word_stats','user_diagnostic_results','user_level_snapshots','user_profiles','user_stats','user_textbook_selections','user_word_set_subscriptions',
  'video_domains','video_jobs','video_request_evaluations','video_request_reviews','video_request_revisions','video_requests','video_retirements','vocab_collections',
  'vocab_curation_decisions','vocab_dict_hits','vocab_enrichment_queue','vocab_raw_texts','vocab_runs','vocab_seed_candidates','vocab_sources','vocabularies',
  'vocaflow_domains','vocaflow_levels','vocaflow_skills','vocaflow_tracks','vrl_data_integrity_concerns','vrl_diagnostic_questions','vrl_diagnostic_tests','weekly_reports',
  'word_familiarity','word_frequency_stats','word_root_links','word_roots'
]
  LOOP
    IF to_regclass(format('public.%I', t)) IS NOT NULL THEN
      EXECUTE format('GRANT TRUNCATE ON TABLE public.%I TO authenticated', t);
    END IF;
  END LOOP;
  FOREACH t IN ARRAY ARRAY[
  'archaic_candidates','archaic_dictionary','article_compose_batches','article_compose_candidates','article_compose_feeds','article_compose_gates','article_compose_jobs','article_compose_sources',
  'article_fact_attestation','article_fact_ledger','book_curation_jobs','book_extraction_audit','class_assignment_progress','class_assignments','class_members','classes',
  'comic_books','comic_gen_models','comic_gen_runs','comic_gen_tests','comic_pages','comic_panel_events','comic_read_progress','comic_styles',
  'content_chunks','csat_analysis_reviews','csat_dcp_items','csat_drain_runs','csat_dx_answer_key','csat_dx_habit_feedback','csat_dx_item_attribute','csat_dx_option_trap',
  'csat_dx_pool','csat_dx_profile_hist','csat_dx_settings','csat_dx_trap_family','csat_dx_type_attribute','csat_exams','csat_item_analyses','csat_item_attempts',
  'csat_item_reviews','csat_item_state','csat_items','csat_items_stem_fix_20261023_bk','csat_items_stem_fix_20261023b_bk','csat_pipeline_approvals','csat_source_eligibility_history','csat_source_registry',
  'csat_source_snapshots','csat_source_targets','csat_trap_attempts','csat_type_reports','csat_types','daily_activity','db_health_action_log','db_health_checkpoints',
  'db_health_exceptions','db_health_findings','db_health_metrics','dictation_attempts','dictation_sessions','dictionary_categories','dictionary_word_categories','echo_match_attempts',
  'echo_match_sessions','english_irregular_forms','extraction_judgments','frequency_data_sources','funnel_events','learning_records','lexicon_frequencies','lexicon_source_tags',
  'library_article_seed_catalog','library_article_vocabularies','library_articles','library_book_vocabularies','library_books','library_chapter_quiz','library_chapters_master','library_seed_catalog',
  'library_source_catalogs','noise_blacklist','pd_comic_issues','pd_comic_kinds','pd_comic_panels','pd_comic_series','pending_words','proper_noun_forms',
  'quality_metrics','quiz_questions','reading_fluency_log','reading_sessions','scores','shared_dictionary','shared_word_sets','shared_words',
  'study_plan_items','textbook_volume_renders','texts','topic_corpus_docs','topic_corpus_queue','topic_corpus_sources','topic_word_stats','user_diagnostic_results',
  'user_level_snapshots','user_profiles','user_stats','user_textbook_selections','user_word_set_subscriptions','video_domains','video_jobs','video_request_evaluations',
  'video_request_reviews','video_request_revisions','video_requests','video_retirements','vocab_collections','vocab_curation_decisions','vocab_dict_hits','vocab_enrichment_queue',
  'vocab_raw_texts','vocab_runs','vocab_seed_candidates','vocab_sources','vocabularies','vocaflow_domains','vocaflow_levels','vocaflow_skills',
  'vocaflow_tracks','vrl_data_integrity_concerns','vrl_diagnostic_questions','vrl_diagnostic_tests','weekly_reports','word_familiarity','word_frequency_stats','word_root_links',
  'word_roots'
]
  LOOP
    IF to_regclass(format('public.%I', t)) IS NOT NULL THEN
      EXECUTE format('GRANT TRUNCATE ON TABLE public.%I TO anon', t);
    END IF;
  END LOOP;
END
$rb$;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT TRUNCATE ON TABLES TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.funnel_events TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.csat_source_eligibility TO authenticated;

-- F3 · F5 · F8 원복(20261112150000 본문 그대로)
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

-- F6 · F7 원복(20261112120000 본문 그대로)
CREATE OR REPLACE FUNCTION public.record_funnel_event(
  p_event           text,
  p_surface         text  DEFAULT NULL,
  p_meta            jsonb DEFAULT '{}'::jsonb,
  p_client_event_id uuid  DEFAULT NULL
) RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_id  bigint;
BEGIN
  -- 비로그인 호출은 조용히 버린다. 예외를 던지면 계측이 화면을 깨뜨린다.
  IF v_uid IS NULL THEN
    RETURN NULL;
  END IF;

  INSERT INTO funnel_events (user_id, event, surface, meta, client_event_id)
  VALUES (v_uid, p_event, p_surface, COALESCE(p_meta, '{}'::jsonb), p_client_event_id)
  ON CONFLICT (client_event_id) DO NOTHING
  RETURNING id INTO v_id;
  -- 중복(같은 client_event_id)이면 v_id 는 NULL — 이미 기록됐다는 뜻이다.
  RETURN v_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.funnel_summary(p_days integer DEFAULT 30)
RETURNS TABLE(event text, subjects bigint, events bigint)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT e.event, count(DISTINCT e.user_id) AS subjects, count(*) AS events
  FROM funnel_events_dedup e
  WHERE e.occurred_at > now() - make_interval(days => GREATEST(p_days, 1))
  GROUP BY e.event
$function$;

-- 뷰 정의가 UNION 에서 단일 SELECT 로 바뀌므로 DROP 후 재생성(의존: funnel_summary 는 SQL 함수라 본문 참조만 — DROP 가능).
DROP VIEW public.funnel_events_dedup;
CREATE VIEW public.funnel_events_dedup
WITH (security_invoker = true) AS
SELECT DISTINCT ON (e.occurred_at, e.user_id, e.event, e.surface, e.meta) e.*
FROM public.funnel_events e
ORDER BY e.occurred_at, e.user_id, e.event, e.surface, e.meta, e.id;
COMMENT ON VIEW public.funnel_events_dedup IS
  'funnel_events 집계 정본 — 정확 중복(occurred_at·user_id·event·surface·meta)을 가장 작은 id 한 행으로 접는다. 원본 중복행은 삭제하지 않는다(R0-EVENT-INTEGRITY-20261112).';
REVOKE ALL ON public.funnel_events_dedup FROM PUBLIC, anon;
GRANT SELECT ON public.funnel_events_dedup TO authenticated, service_role;

COMMIT;
