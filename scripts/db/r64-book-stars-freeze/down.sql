-- scripts/db/r64-book-stars-freeze/down.sql
-- R64 되돌리기 — 두 구매 함수의 helper 호출을 적용 전 옛 집계식(책×KST 날짜 쌍, 얼림 없음)으로 되돌린다.
-- helper public.play_book_stars 는 남겨 둔다(호출하는 곳이 없어지면 영향 없음 · DROP 0). 데이터 변경 0.
BEGIN;
DO $do$
DECLARE
  old_expr text := '(SELECT count(*) FROM (SELECT DISTINCT book_id,(completed_at AT TIME ZONE ''Asia/Seoul'')::date FROM public.kids_book_reads WHERE child_id=p_child AND guardian_id=p_guardian AND completed_at IS NOT NULL) books)';
  new_expr text := 'public.play_book_stars(p_child,p_guardian)';
  f record; def text; hits int;
BEGIN
  FOR f IN SELECT p.oid, p.proname FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
           WHERE n.nspname='public' AND p.proname IN ('kids_rewards_write','play_rewards_write') LOOP
    def := pg_get_functiondef(f.oid);
    hits := (length(def) - length(replace(def, new_expr, ''))) / length(new_expr);
    IF hits <> 1 THEN RAISE EXCEPTION 'r64 down: % has % helper calls (expected 1)', f.proname, hits; END IF;
    EXECUTE replace(def, new_expr, old_expr);
  END LOOP;
END
$do$;
COMMIT;
