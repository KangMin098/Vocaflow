-- supabase/migrations/20261213120000_play_open_video_lesson_publish.sql
-- everyEn Play 열린 영상 수업 — 발행을 한 트랜잭션으로(앞 제공 개정 자동 중지 + 이 개정 제공).
--   서버(lesson-server.ts publishLesson)가 후보 승인·권리 지문·낱말·저장소 파일을 먼저 다시 확인한 뒤 이 함수를 부른다.
--   함수는 상태 전이만 원자적으로 한다: 낙관적 잠금(updated_at) · 검수 통과 · 검수 지문 = 수업 지문 확인,
--   같은 slug 직렬화(advisory xact lock) → 다른 제공 중 개정 철회(자동 사유) → 이 개정 제공. 하나라도 실패하면 전부 되돌아간다.
-- 오류 코드: P0002 없음 · 40001 다른 작업자가 먼저 고침 · 22023 검수 통과 아님 · 23505/23514 표 제약.
-- 실행은 service_role 만(관리자 API·파일럿 스크립트의 서버 함수).

CREATE OR REPLACE FUNCTION public.play_open_video_lesson_publish(
  p_id uuid,
  p_actor uuid,
  p_expected_updated_at timestamptz,
  p_auto_reason text
) RETURNS public.play_open_video_lessons
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  cur public.play_open_video_lessons;
  result public.play_open_video_lessons;
  stamp timestamptz := clock_timestamp();
BEGIN
  IF p_actor IS NULL THEN RAISE EXCEPTION 'actor required' USING ERRCODE = '22023'; END IF;
  SELECT * INTO cur FROM public.play_open_video_lessons WHERE id = p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'lesson not found' USING ERRCODE = 'P0002'; END IF;
  -- 같은 slug 의 발행을 줄 세운다(동시에 두 개정을 제공으로 바꾸는 경쟁 차단).
  PERFORM pg_advisory_xact_lock(hashtextextended('play_open_video_lessons:' || cur.slug, 0));
  SELECT * INTO cur FROM public.play_open_video_lessons WHERE id = p_id FOR UPDATE;
  IF cur.updated_at IS DISTINCT FROM p_expected_updated_at THEN RAISE EXCEPTION 'stale lesson' USING ERRCODE = '40001'; END IF;
  IF cur.status <> 'approved' OR cur.reviewed_lesson_sha256 IS DISTINCT FROM cur.lesson_sha256 THEN
    RAISE EXCEPTION 'lesson is not approved' USING ERRCODE = '22023';
  END IF;

  UPDATE public.play_open_video_lessons
     SET status = 'withdrawn', withdrawn_by = p_actor, withdrawn_at = stamp, withdraw_reason = p_auto_reason, updated_at = stamp
   WHERE slug = cur.slug AND status = 'published' AND id <> cur.id;

  UPDATE public.play_open_video_lessons
     SET status = 'published', published_by = p_actor, published_at = stamp, updated_at = stamp
   WHERE id = cur.id
  RETURNING * INTO result;
  RETURN result;
END;
$$;

REVOKE ALL ON FUNCTION public.play_open_video_lesson_publish(uuid, uuid, timestamptz, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.play_open_video_lesson_publish(uuid, uuid, timestamptz, text) TO service_role;

COMMENT ON FUNCTION public.play_open_video_lesson_publish(uuid, uuid, timestamptz, text) IS
  'everyEn Play 열린 영상 수업 발행 — 앞 제공 개정 자동 중지와 이 개정 제공을 한 트랜잭션으로(service_role 전용).';
