-- supabase/migrations/20261229200000_r64_book_stars_freeze.sql (= scripts/db/r64-book-stars-freeze/up.sql · 개발 DB 적용 2026-12-29)
-- R64 — 읽은 양은 보상하지 않는다(검수 03). 책 완독 별을 2026-12-29T00:00:00+09:00 에 얼린다.
-- 그 시각 전 완독만 센다(그 전 규칙 그대로: 2026-12-26 KST 전 = 같은 책 하루 한 번, 그 뒤 = 책별 처음 완독 한 번).
-- 그 시각부터의 완독은 별 0 — 기록(kids_book_reads)은 보고용으로 그대로 남는다. 이미 받은 별은 줄지 않는다.
-- 앱 rewards.ts bookStars(BOOK_STARS_FROZEN_AT) 와 같은 규칙.
-- 두 구매 함수(kids_rewards_write · play_rewards_write)의 옛 집계식 한 줄을 helper 호출로 바꾼다(본문 나머지는 그대로).
-- 적용 직전 md5(prosrc): kids_rewards_write ed6cc7bf168e88d66033ccc2cd5654e4 · play_rewards_write a9eb675ba7c60da7b90ef03e9dff5066.
-- 데이터 지우기 0 · DROP 0. 되돌리기: down.sql.
BEGIN;
CREATE OR REPLACE FUNCTION public.play_book_stars(p_child uuid,p_guardian uuid) RETURNS bigint LANGUAGE sql STABLE SECURITY INVOKER SET search_path=pg_catalog,public AS $function$
WITH done AS (SELECT book_id,(completed_at AT TIME ZONE 'Asia/Seoul')::date AS day FROM public.kids_book_reads
  WHERE child_id=p_child AND guardian_id=p_guardian AND completed_at IS NOT NULL AND completed_at < TIMESTAMPTZ '2026-12-29T00:00:00+09:00'),
cutoff AS (SELECT DATE '2026-12-26' AS day)
SELECT (SELECT count(*) FROM (SELECT DISTINCT d.book_id,d.day FROM done d,cutoff c WHERE d.day<c.day) legacy)
  +(SELECT count(*) FROM (SELECT d.book_id FROM done d GROUP BY d.book_id HAVING min(d.day)>=(SELECT c.day FROM cutoff c)) first_reads)
$function$;
REVOKE ALL ON FUNCTION public.play_book_stars(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.play_book_stars(uuid,uuid) TO service_role;

DO $do$
DECLARE
  old_expr text := '(SELECT count(*) FROM (SELECT DISTINCT book_id,(completed_at AT TIME ZONE ''Asia/Seoul'')::date FROM public.kids_book_reads WHERE child_id=p_child AND guardian_id=p_guardian AND completed_at IS NOT NULL) books)';
  new_expr text := 'public.play_book_stars(p_child,p_guardian)';
  f record; def text; hits int;
BEGIN
  FOR f IN SELECT p.oid, p.proname FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
           WHERE n.nspname='public' AND p.proname IN ('kids_rewards_write','play_rewards_write') LOOP
    def := pg_get_functiondef(f.oid);
    hits := (length(def) - length(replace(def, old_expr, ''))) / length(old_expr);
    IF hits <> 1 THEN RAISE EXCEPTION 'r64: % has % old book-star expressions (expected 1)', f.proname, hits; END IF;
    EXECUTE replace(def, old_expr, new_expr);
  END LOOP;
END
$do$;
COMMIT;
