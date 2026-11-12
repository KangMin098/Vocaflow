-- supabase/migrations/20261112130000_csat_source_eligibility_content_hash.sql
--
-- 원문 적격 캐시의 신선도를 `updated_at` 대신 **판정 입력 지문**으로 결속한다(2026-11-12 사용자 승인).
--
-- 증상: 비내용 컬럼 UPDATE(예: 2026-11-11 category_tags 일괄)가 trg_la_set_updated_at 으로 updated_at 을
--   올려 `e.source_updated_at = a.updated_at` 조건이 조용히 깨졌다(근거: docs/final/review/article-eligibility-refresh-20261112.md).
--
-- 왜 library_articles.content_hash 가 아닌가:
--   ① evaluateSource 입력은 본문만이 아니다 — SOURCE_POLICY_SELECT(packages/library-pipeline/src/textbook/source-eligibility-row.ts)
--      = title · article_v_level · word_count · register · cefr_level · syntax_score · display_only · license_class ·
--      copyright_safe_in_kr · csat_fit->gate · csat_fit->make->windows (+ status · hasItems). quality_flags 는 content 에서 나온다.
--   ② content_hash 는 생성 컬럼도 트리거 유지도 아니다 — ready/published 84,965행 중 sha256(content) 와 같은 행은 19,364행뿐(2026-11-12 실측).
--   그래서 지문 = md5(위 입력 jsonb) || md5(content) 를 SQL 에서 직접 계산한다.
--   status 는 지문에서 뺀다: 함수가 a.status IN ('ready','published') 를 실시간으로 확인하고, ready→published 는 판정 결과를 바꾸지 않는다.
--   hasItems(csat_dcp_items 존재)는 예전 timestamp 결속도 잡지 못했다 — 동작 변화 없음(eligible 의 excerpt 경로는 실시간 EXISTS 유지).
--
-- 쓰기 경로: 기존 BEFORE INSERT/UPDATE 트리거(enforce_source_eligibility_freshness)가 이미 source_updated_at = 현재 updated_at 을
--   강제하므로, 같은 트리거가 그 순간의 원문으로 source_input_hash 를 계산해 넣는다. 작성자(source-policy-refresh.mjs 등)는
--   값을 보낼 필요가 없고, 보내도 서버 계산값으로 덮인다(위조 불가).
--
-- 적격 조건: policy 4 · 차단 없음(cefr_above_band 제외) · 그리고
--   (e.source_input_hash = 지문(a))  OR  (e.source_input_hash IS NULL AND e.source_updated_at = a.updated_at)
--   → 아직 지문이 없는 행은 예전과 똑같이 판정된다(오늘 적격인 행이 부적격으로 바뀌지 않는다).
--
-- 백필: 지금 신선한 행(source_updated_at = updated_at)만. 기대 48,077행(2026-11-12 읽기 전용 실측, 전부 policy 4).
--   낡은 15,987행(ready/published · 차단 없음 1,394행)은 건드리지 않는다 — 도구 재판정 대상.
--   백필 UPDATE 는 input/result 를 바꾸지 않아 history 트리거가 행을 남기지 않는다.
--
-- 되돌리기(데이터 손실 없음):
--   CREATE OR REPLACE 두 함수를 20260924170000_eligibility_policy_v4_only.sql 본문으로,
--   enforce_source_eligibility_freshness 를 아래 본문에서 source_input_hash 대입 줄을 뺀 원래 본문으로 되돌린 뒤
--   ALTER TABLE public.csat_source_eligibility DROP COLUMN source_input_hash;
--   DROP FUNCTION public.csat_source_input_fingerprint(public.library_articles);

ALTER TABLE public.csat_source_eligibility ADD COLUMN IF NOT EXISTS source_input_hash text;

COMMENT ON COLUMN public.csat_source_eligibility.source_input_hash IS
  '판정 당시 원문 지문(csat_source_input_fingerprint). 트리거가 계산한다. NULL = 지문 전 행 → source_updated_at 결속으로 판정.';

CREATE OR REPLACE FUNCTION public.csat_source_input_fingerprint(a public.library_articles)
 RETURNS text
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  SELECT md5(jsonb_build_object(
      'title', a.title, 'article_v_level', a.article_v_level, 'word_count', a.word_count,
      'register', a.register, 'cefr_level', a.cefr_level, 'syntax_score', a.syntax_score,
      'display_only', a.display_only, 'license_class', a.license_class,
      'copyright_safe_in_kr', a.copyright_safe_in_kr,
      'gate', a.csat_fit->'gate', 'windows', a.csat_fit->'make'->'windows')::text)
    || md5(coalesce(a.content, ''));
$function$;

REVOKE ALL ON FUNCTION public.csat_source_input_fingerprint(public.library_articles) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.csat_source_input_fingerprint(public.library_articles) TO service_role;

CREATE OR REPLACE FUNCTION public.enforce_source_eligibility_freshness()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE current_row public.library_articles;
BEGIN
  -- FOR SHARE also conflicts with non-key source updates; KEY SHARE does not.
  SELECT * INTO current_row FROM public.library_articles
    WHERE id = NEW.article_id FOR SHARE;
  IF NOT FOUND OR NEW.source_updated_at IS DISTINCT FROM current_row.updated_at THEN
    RAISE EXCEPTION 'Source revision changed; regenerate eligibility projection'
      USING ERRCODE = '23514';
  END IF;
  IF TG_OP = 'UPDATE' AND (
    NEW.policy_version < OLD.policy_version OR
    (NEW.source_updated_at = OLD.source_updated_at AND NEW.policy_version = OLD.policy_version
      AND NEW.measured_at < OLD.measured_at)
  ) THEN
    RAISE EXCEPTION 'Newer eligibility projection already exists'
      USING ERRCODE = '23514';
  END IF;
  -- 판정 입력 지문은 서버가 계산한다(작성자 값은 덮는다).
  NEW.source_input_hash := public.csat_source_input_fingerprint(current_row);
  RETURN NEW;
END $function$;

-- 백필: 지금 신선한 행만(트리거가 같은 값을 다시 계산한다). 기대 48,077행.
DO $backfill$
DECLARE n bigint;
BEGIN
  UPDATE public.csat_source_eligibility e
     SET source_input_hash = public.csat_source_input_fingerprint(a)
    FROM public.library_articles a
   WHERE a.id = e.article_id
     AND e.source_updated_at = a.updated_at
     AND e.source_input_hash IS NULL;
  GET DIAGNOSTICS n = ROW_COUNT;
  RAISE NOTICE 'source_input_hash backfilled: % rows (expected 48077 on 2026-11-12)', n;
END $backfill$;

CREATE OR REPLACE FUNCTION public.csat_source_is_eligible(p_article_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.csat_source_eligibility e
    JOIN public.library_articles a ON a.id = e.article_id
    WHERE e.article_id = p_article_id
      AND e.policy_version = 4
      AND (e.source_input_hash = public.csat_source_input_fingerprint(a)
           OR (e.source_input_hash IS NULL AND e.source_updated_at = a.updated_at))
      AND e.result->>'grade' IN ('usable','excerpt')
      AND e.result->'blockers' = '[]'::jsonb
      AND a.status IN ('ready','published')
      AND (e.result->>'grade' <> 'excerpt' OR EXISTS (
        SELECT 1 FROM public.csat_dcp_items i WHERE i.kind='article' AND i.ref_id=a.id
      ))
  );
$function$;

CREATE OR REPLACE FUNCTION public.csat_source_is_gradeable(p_article_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.csat_source_eligibility e
    JOIN public.library_articles a ON a.id = e.article_id
    WHERE e.article_id = p_article_id
      AND e.policy_version = 4
      AND (e.source_input_hash = public.csat_source_input_fingerprint(a)
           OR (e.source_input_hash IS NULL AND e.source_updated_at = a.updated_at))
      AND a.status IN ('ready', 'published')
      AND NOT EXISTS (
        SELECT 1
        FROM jsonb_array_elements_text(e.result->'blockers') AS b(code)
        WHERE b.code <> 'cefr_above_band'
      )
  );
$function$;

-- CREATE OR REPLACE 는 소유자·ACL 을 보존한다(현행: postgres·service_role EXECUTE). 명시적으로 다시 고정한다.
REVOKE ALL ON FUNCTION public.csat_source_is_eligible(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.csat_source_is_gradeable(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.csat_source_is_eligible(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.csat_source_is_gradeable(uuid) TO service_role;
