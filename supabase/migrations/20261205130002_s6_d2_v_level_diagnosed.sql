-- supabase/migrations/20261205130002_s6_d2_v_level_diagnosed.sql
-- S6 D2 — V0(진단 결과 V0)와 미진단 분리
--
-- 판단: diagnostic_completed_at 만으로는 부족하다(실측).
--   · diagnostic_completed_at 을 쓰는 곳은 analyze_and_apply_comprehensive_diagnostic_result 하나뿐이다.
--     update_user_v_level(자가선언·학습데이터 승급·수동·일반 진단) 경로는 이 컬럼을 채우지 않는다.
--   · 실측: 근거 있는 레벨 기록이 있는 계정 6 = diagnostic_completed_at 있는 4(전부 V>0) + 「V0 로 진단된」 2.
--     이 2명은 diagnostic_completed_at IS NULL 이라 현재 코드에서 미진단(=0)과 구분되지 않는다.
--   → 새 컬럼 v_level_diagnosed_at 을 두고 update_user_v_level 과 종합진단 함수가 함께 채운다.
--     「진단됨」 = v_level_diagnosed_at IS NOT NULL OR current_v_level > 0 (헬퍼 함수 한 곳).
--   diagnostic_completed_at 은 그대로 둔다(종합진단 완료 표지로 계속 의미 있음).
--
-- 영향(실측 2026-12-05): user_profiles 858행(조회 시점) · 소급 채움 대상 6행 · 나머지 852행 NULL 유지.
-- 함수 교체: pg_get_functiondef 원문에서 정확히 1회 일치하는 문장만 replace — 일치 횟수가 1 이 아니면 예외로 중단(전체 롤백).
--   원본 정의는 public._s6_fn_backup 에 저장(복구 SQL 은 파일 끝). 백업 테이블은 안정화 뒤 별도 마이그레이션으로 DROP.

BEGIN;

-- 1) 컬럼 + 인덱스 불필요(조회는 user_id PK)
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS v_level_diagnosed_at timestamptz;
COMMENT ON COLUMN public.user_profiles.v_level_diagnosed_at IS
  '현재 레벨이 근거(진단·자가선언·학습데이터·수동)로 처음 정해진 시각. NULL=미진단. current_v_level=0 이어도 값이 있으면 「V0 로 진단됨」. system_default 기록은 채우지 않는다.';

-- 2) 소급 채움 — 근거 있는 가장 이른 시각(최초 진단 시각).
--    근거: diagnostic_completed_at · user_diagnostic_results.taken_at · user_level_snapshots(taken_reason <> 'initial').
--    대상 수 사전 확인(읽기 전용): 6 (그중 current_v_level=0 인 계정 2)
WITH ev AS (
  SELECT user_id, diagnostic_completed_at AS t FROM public.user_profiles WHERE diagnostic_completed_at IS NOT NULL
  UNION ALL SELECT user_id, taken_at FROM public.user_diagnostic_results
  UNION ALL SELECT user_id, taken_at FROM public.user_level_snapshots
            WHERE taken_reason IN ('diagnostic','self_declared','mastery_calc','manual_override')
), first_ev AS (
  SELECT user_id, min(t) AS t FROM ev WHERE t IS NOT NULL GROUP BY user_id
)
UPDATE public.user_profiles p
   SET v_level_diagnosed_at = f.t
  FROM first_ev f
 WHERE p.user_id = f.user_id
   AND p.v_level_diagnosed_at IS NULL;
-- ※ user_profiles 의 BEFORE UPDATE 트리거(updated_at 갱신 · cefr 동기화(current_v_level 변경 시만) · guard)가 돈다.
--   updated_at 이 6행 갱신되는 것 외 부작용 없음. current_v_level 은 건드리지 않는다.

-- 3) 헬퍼 — 「진단됨」 판정을 한 곳에서.
CREATE OR REPLACE FUNCTION public.user_v_level_is_diagnosed(p_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
  SELECT COALESCE((SELECT up.v_level_diagnosed_at IS NOT NULL OR COALESCE(up.current_v_level, 0) > 0
                     FROM public.user_profiles up WHERE up.user_id = p_user_id), false)
$$;
-- 본인 것만 묻게: 호출자가 authenticated 이면 자기 user_id 에 한해 의미 있다(함수는 boolean 하나만 돌려줘 정보 노출이 작다).
REVOKE ALL ON FUNCTION public.user_v_level_is_diagnosed(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.user_v_level_is_diagnosed(uuid) TO authenticated, service_role;

-- 4) 함수 교체(원본 보존)
CREATE TABLE IF NOT EXISTS public._s6_fn_backup (
  fn        text PRIMARY KEY,   -- regprocedure 문자열
  def       text NOT NULL,      -- pg_get_functiondef 원문
  saved_at  timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public._s6_fn_backup ENABLE ROW LEVEL SECURITY;      -- 정책 없음 = 클라이언트 접근 불가
REVOKE ALL ON public._s6_fn_backup FROM PUBLIC, anon, authenticated;

CREATE FUNCTION pg_temp.s6_patch(p_fn text, p_from text, p_to text) RETURNS void
LANGUAGE plpgsql AS $p$
DECLARE
  v_oid oid := p_fn::regprocedure::oid;
  v_def text := pg_get_functiondef(v_oid);
  v_cnt int  := (length(v_def) - length(replace(v_def, p_from, ''))) / length(p_from);
BEGIN
  IF v_cnt <> 1 THEN
    RAISE EXCEPTION 's6_patch: % — 앵커 일치 % 회(1회여야 함): %', p_fn, v_cnt, p_from;
  END IF;
  INSERT INTO public._s6_fn_backup (fn, def) VALUES (p_fn, v_def) ON CONFLICT (fn) DO NOTHING;
  EXECUTE replace(v_def, p_from, p_to);
END
$p$;

-- 4-1) update_user_v_level — system_default 가 아닌 모든 레벨 기록은 「근거 있음」.
SELECT pg_temp.s6_patch(
  'public.update_user_v_level(uuid,smallint,text,numeric,text,uuid,text,jsonb)',
  $a$SET current_v_level = p_new_level,$a$,
  $b$SET current_v_level = p_new_level,
      v_level_diagnosed_at = CASE WHEN p_source <> 'system_default'
                                  THEN COALESCE(v_level_diagnosed_at, now())
                                  ELSE v_level_diagnosed_at END,$b$);

-- 4-2) 종합진단 — 진단 완료와 같은 시각에.
SELECT pg_temp.s6_patch(
  'public.analyze_and_apply_comprehensive_diagnostic_result(uuid)',
  $a$SET current_v_level = v_v_est,$a$,
  $b$SET current_v_level = v_v_est,
      v_level_diagnosed_at = COALESCE(v_level_diagnosed_at, now()),$b$);

-- 4-3) auto_promote_v_level_for_user — V0 로 진단된 학습자는 자동 상향 대상(행동 변경: 이전엔 막혔다).
SELECT pg_temp.s6_patch(
  'public.auto_promote_v_level_for_user(uuid)',
  $a$IF v_current_level IS NULL OR v_current_level = 0 THEN$a$,
  $b$IF v_current_level IS NULL
     OR (v_current_level = 0 AND NOT public.user_v_level_is_diagnosed(p_user_id)) THEN$b$);

-- 4-4) cron_auto_promote_all_users — 순회 대상에 「V0 로 진단됨」 포함.
SELECT pg_temp.s6_patch(
  'public.cron_auto_promote_all_users()',
  $a$WHERE current_v_level IS NOT NULL AND current_v_level > 0$a$,
  $b$WHERE current_v_level IS NOT NULL AND (current_v_level > 0 OR v_level_diagnosed_at IS NOT NULL)$b$);

-- 4-5) extract_vocabulary_for_user (v1) — 'user' 전략 거부 조건 · 'auto' 분기.
SELECT pg_temp.s6_patch(
  'public.extract_vocabulary_for_user(uuid,text[],text)',
  $a$IF v_user_v IS NULL OR v_user_v = 0 THEN$a$,
  $b$IF v_user_v IS NULL OR (v_user_v = 0 AND NOT public.user_v_level_is_diagnosed(p_user_id)) THEN$b$);
SELECT pg_temp.s6_patch(
  'public.extract_vocabulary_for_user(uuid,text[],text)',
  $a$IF v_user_v IS NOT NULL AND v_user_v > 0 THEN$a$,
  $b$IF v_user_v IS NOT NULL AND (v_user_v > 0 OR public.user_v_level_is_diagnosed(p_user_id)) THEN$b$);

-- 4-6) extract_vocabulary_for_user_v2
SELECT pg_temp.s6_patch(
  'public.extract_vocabulary_for_user_v2(uuid,text[],text,integer)',
  $a$IF v_user_v IS NULL OR v_user_v = 0 THEN RAISE EXCEPTION$a$,
  $b$IF v_user_v IS NULL OR (v_user_v = 0 AND NOT public.user_v_level_is_diagnosed(p_user_id)) THEN RAISE EXCEPTION$b$);
SELECT pg_temp.s6_patch(
  'public.extract_vocabulary_for_user_v2(uuid,text[],text,integer)',
  $a$IF v_user_v IS NOT NULL AND v_user_v > 0 THEN v_eff_v := v_user_v;$a$,
  $b$IF v_user_v IS NOT NULL AND (v_user_v > 0 OR public.user_v_level_is_diagnosed(p_user_id)) THEN v_eff_v := v_user_v;$b$);

-- 의도적으로 바꾸지 않는 DB 함수(이유는 보고서 표 참조):
--   recommend_word_sets_for_user  — 'auto-vlevel-v0' 세트가 없어(실측 slug_v0=0) 「V0 진단됨」의 추천 정책을 먼저 정해야 한다.
--   _enroll_book_subscribe_word_sets · deliver_chapter_vocab — NULLIF(current_v_level,0) = 책 레벨 폴백. V0 진단 학습자도 폴백이 안전.
--   admin_vrl_v_level_distribution — 반환 시그니처 고정, V0 칸이 두 부류를 합친다(화면은 meta.source 로 이미 분리).
--   derive_learner_stage — 0 을 가장 낮은 수준으로 읽을 뿐 미진단 분기 없음.

COMMIT;

-- ─── 복구 SQL ───
-- (a) 함수 원복(백업 테이블에서):
-- DO $r$ DECLARE r record; BEGIN
--   FOR r IN SELECT def FROM public._s6_fn_backup LOOP EXECUTE r.def; END LOOP;
-- END $r$;
-- (b) 헬퍼·컬럼·백업 제거(함수 원복 뒤에):
-- DROP FUNCTION IF EXISTS public.user_v_level_is_diagnosed(uuid);
-- ALTER TABLE public.user_profiles DROP COLUMN IF EXISTS v_level_diagnosed_at;
-- DROP TABLE IF EXISTS public._s6_fn_backup;
-- ※ 순서 주의: (a) 전에 (b)의 헬퍼/컬럼을 지우면 교체된 함수가 실행 시 실패한다.
